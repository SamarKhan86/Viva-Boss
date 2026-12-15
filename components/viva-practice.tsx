"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, AudioLines, BookOpen, LoaderCircle, Mic, Square, Volume2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Upload } from "@/components/materials/upload";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { jsonPost, requestJson } from "@/lib/client-api";
import type { SessionProgress, VivaConfig } from "@/types/viva";

export function VivaPractice({ initialTopic }: { initialTopic: string }) {
  const router = useRouter();
  const [session, setSession] = useState<SessionProgress>();
  const [form, setForm] = useState<VivaConfig>({ topic: initialTopic || "DBMS joins", difficulty: "foundation", questionCount: 3 });
  const [simulation, setSimulation] = useState<boolean>();
  const [file, setFile] = useState<File>();
  const [material, setMaterial] = useState<{ file: File; materialId: string; characters: number }>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [answer, setAnswer] = useState("");
  const answerRef = useRef<HTMLTextAreaElement | null>(null);
  const voice = useSpeechRecognition({
    language: "en-IN",
    disabled: pending,
    onTranscriptChange: (transcript) => setAnswer(transcript.slice(0, 4000)),
  });
  const listening = voice.isListening;

  useEffect(() => {
    if (listening && !pending && answerRef.current) {
      answerRef.current.focus();
      const len = answerRef.current.value.length;
      try {
        answerRef.current.setSelectionRange(len, len);
      } catch {
        // Ignore selection errors in unsupported environments
      }
    }
  }, [listening, pending]);

  useEffect(() => () => {
    window.speechSynthesis?.cancel();
  }, []);

  useEffect(() => {
    let active = true;
    requestJson<{ simulation: boolean }>("/api/workspace")
      .then((data) => { if (active) setSimulation(data.simulation); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const workspace = await requestJson<{ simulation: boolean }>("/api/workspace");
      setSimulation(workspace.simulation);
      let materialId: string | undefined;
      if (file) {
        if (material?.file === file) {
          materialId = material.materialId;
        } else {
          const body = new FormData();
          body.append("file", file);
          const uploaded = await requestJson<{ materialId: string; characters: number }>("/api/materials", { method: "POST", body });
          setMaterial({ file, ...uploaded });
          materialId = uploaded.materialId;
        }
      }
      setSession(await requestJson<SessionProgress>("/api/sessions", jsonPost({ ...form, materialId })));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session?.question || !answer.trim() || listening) return;
    setPending(true);
    setError("");
    try {
      const next = await requestJson<SessionProgress>(
        "/api/sessions/" + session.sessionId + "/answers",
        jsonPost({ questionId: session.question.id, answer }),
      );
      setSession(next);
      voice.resetTranscript();
      setAnswer("");
      if (next.reportId) router.push("/report/" + next.reportId);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  function dictate() {
    setError("");
    if (listening) {
      voice.stopListening();
    } else {
      window.speechSynthesis?.cancel();
      void voice.startListening(answer);
    }
  }

  function speak() {
    if (!session?.question || !window.speechSynthesis) {
      setError("Question playback is unavailable in this browser.");
      return;
    }
    voice.stopListening();
    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(session.question.prompt);
    speech.lang = "en-IN";
    window.speechSynthesis.speak(speech);
  }

  if (session && !session.question) {
    return <section className="panel"><p role="status">Viva complete. Opening your practice report…</p></section>;
  }

  if (session?.question) {
    return (
      <section className="practice-layout">
        <div className="exam-aside">
          <span className="feature-icon"><AudioLines size={23} /></span>
          <h1>Your viva</h1>
          <p>{form.topic}</p>
          <progress max={session.questionCount} value={session.answered} aria-label="Viva progress" />
          <p>{session.answered} of {session.questionCount} answered</p>
          <span className="chip">{session.mode === "simulation" ? "Simulated practice" : "AI practice"}</span>
        </div>
        <form className="panel practice-card" onSubmit={submit}>
          {session.feedback && <p className="feedback-note" role="status">{session.feedback}</p>}
          <div className="question-header">
            <div><p className="eyebrow">{session.question.topic}</p><h2>{session.question.prompt}</h2></div>
            <button className="icon-button" type="button" aria-label="Read question aloud" onClick={speak}><Volume2 size={20} /></button>
          </div>
          <label htmlFor="answer">Your answer</label>
          <textarea
            ref={answerRef}
            id="answer"
            required
            maxLength={4000}
            rows={6}
            value={answer}
            onChange={(event) => {
              setAnswer(event.target.value);
              voice.syncManualEdit(event.target.value);
            }}
            placeholder="Explain it in your own words…"
          />
          {voice.interimTranscript && (
            <p className="hint" aria-live="polite">
              Live transcript: {voice.interimTranscript}
            </p>
          )}
          <p className="hint">Voice input uses your browser’s speech service. You can edit the transcript before submitting.</p>
          {(error || voice.errorMessage) && <p className="error-note" role="alert">{error || voice.errorMessage}</p>}
          {error && session.mode === "ai" && (
            <Button type="button" variant="outline" disabled={pending} onClick={() => {
              voice.stopListening();
              voice.resetTranscript();
              setAnswer("");
              setError("");
              setForm({ ...form, practiceOnly: true });
              setSession(undefined);
            }}>Set up a new simulated viva</Button>
          )}
          <div className="actions">
            <Button variant="secondary" type="button" onClick={dictate} disabled={pending}>{listening ? <Square size={16} /> : <Mic size={17} />}{listening ? "Stop recording" : "Dictate answer"}</Button>
            <Button type="submit" disabled={pending || listening || !answer.trim()}>{pending ? <LoaderCircle className="spin" size={17} /> : <ArrowRight size={17} />} {pending ? "Evaluating…" : "Submit answer"}</Button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section className="practice-layout">
      <div className="hero">
        <span className="feature-icon"><AudioLines size={26} /></span>
        <h1>Practise for<br />your <em>lab viva.</em></h1>
        <p>Answer aloud or type. Get a follow-up based on your answer and a revision plan for your next study session.</p>
        <a href="/dbms-joins.pdf" download className="sample-link"><BookOpen size={18} /> Download sample DBMS notes <ArrowRight size={15} /></a>
      </div>
      <form className="panel practice-card" onSubmit={start}>
        <div>
          <h2>Set up your viva</h2>
          {simulation === true && <p className="hint">Simulated practice is active. Feedback uses a local practice rubric.</p>}
        </div>
        <div className="field">
          <label htmlFor="topic">Lab topic</label>
          <input id="topic" required minLength={2} maxLength={120} value={form.topic} onChange={(event) => setForm({ ...form, topic: event.target.value })} />
        </div>
        <div className="fields">
          <div className="field">
            <label htmlFor="difficulty">Difficulty</label>
            <select id="difficulty" value={form.difficulty} onChange={(event) => setForm({ ...form, difficulty: event.target.value as VivaConfig["difficulty"] })}>
              <option value="foundation">Foundation</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="count">Questions</label>
            <select id="count" value={form.questionCount} onChange={(event) => setForm({ ...form, questionCount: Number(event.target.value) })}>
              {[2, 3, 4].map((count) => <option key={count}>{count}</option>)}
            </select>
          </div>
        </div>
        <Upload disabled={pending} onMaterial={setFile}
          extractedCharacters={file && material?.file === file ? material.characters : undefined} />
        {simulation === false && (
          <label className="check">
            <input type="checkbox" checked={form.practiceOnly ?? false} onChange={(event) => setForm({ ...form, practiceOnly: event.target.checked })} />
            Use simulated practice. AI practice can send answers and excerpts from your notes to Gemini and Groq.
          </label>
        )}
        {error && <p className="error-note" role="alert">{error}</p>}
        <Button type="submit" disabled={pending}>{pending ? "Preparing viva…" : "Start viva"}{pending ? <LoaderCircle className="spin" size={17} /> : <ArrowRight size={17} />}</Button>
      </form>
    </section>
  );
}
