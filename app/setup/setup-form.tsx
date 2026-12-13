"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { BookOpenCheck, Brain, Gauge, GraduationCap, Keyboard, Mic, Paperclip, Shield, Smile, Sparkles, Wrench, X } from "lucide-react";
import { toast } from "sonner";
import type { AssessmentMode, Difficulty, Examiner, InputMode, VivaConfig } from "@/types/frontend";
import { saveVivaConfig } from "@/lib/frontend-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { MaterialUpload, type MaterialSelection } from "@/components/materials/material-upload";
import { cn } from "@/lib/utils";

const SUBJECTS = ["Data Structures", "Operating Systems", "Computer Networks", "DBMS", "Digital Electronics", "Physics Lab", "Chemistry Lab", "Machine Learning"];
const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "hi", label: "Hindi" },
  { value: "mr", label: "Marathi" },
  { value: "ta", label: "Tamil" },
  { value: "es", label: "Spanish" },
];

const DIFFICULTIES: { value: Difficulty; label: string; hint: string; icon: typeof Gauge }[] = [
  { value: "beginner", label: "Beginner", hint: "Definitions and procedure", icon: GraduationCap },
  { value: "intermediate", label: "Intermediate", hint: "Why it works", icon: BookOpenCheck },
  { value: "advanced", label: "Advanced", hint: "Edge cases and proofs", icon: Brain },
  { value: "adaptive", label: "Adaptive", hint: "Adjusts to your answers", icon: Sparkles },
];

const EXAMINERS: { value: Examiner; label: string; hint: string; icon: typeof Gauge }[] = [
  { value: "friendly", label: "Friendly", hint: "Encouraging, gives hints", icon: Smile },
  { value: "strict", label: "Strict", hint: "Precise, no hand-holding", icon: Shield },
  { value: "technical", label: "Technical", hint: "Complexity and internals", icon: Wrench },
  { value: "adaptive", label: "Adaptive", hint: "Changes style as you go", icon: Sparkles },
];

export function SetupForm() {
  const router = useRouter();
  const [subject, setSubject] = useState(SUBJECTS[1]);
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("adaptive");
  const [questionCount, setQuestionCount] = useState(8);
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [examiner, setExaminer] = useState<Examiner>("strict");
  const [inputMode, setInputMode] = useState<InputMode>("voice");
  const [language, setLanguage] = useState("en");
  const [assessmentMode, setAssessmentMode] = useState<AssessmentMode>("practice");
  const [material, setMaterial] = useState<MaterialSelection | null>(null);
  const [pending, setPending] = useState<MaterialSelection | null>(null);
  const [touched, setTouched] = useState(false);

  const topicError = touched && !topic.trim() ? "Enter a topic, or pick topics from your study material." : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!topic.trim()) return;
    const config: VivaConfig = {
      subject,
      topic: topic.trim(),
      difficulty,
      questionCount,
      durationMinutes,
      examiner,
      inputMode,
      language,
      assessmentMode,
      ...(material && { materialId: material.materialId }),
    };
    saveVivaConfig(config);
    toast.success("Viva configured", { description: `${config.questionCount} questions · ${config.durationMinutes} min` });
    router.push("/viva/");
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>What are you being examined on?</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              <Select items={SUBJECTS.map((s) => ({ value: s, label: s }))} value={subject} onValueChange={(v) => v && setSubject(v)}>
                <SelectTrigger id="subject" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUBJECTS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="topic">Topic or experiment</Label>
              <Input
                id="topic"
                placeholder="e.g. Banker's algorithm"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onBlur={() => setTouched(true)}
                aria-invalid={!!topicError}
                aria-describedby={topicError ? "topic-error" : undefined}
              />
              {topicError && <p id="topic-error" className="text-xs text-destructive">{topicError}</p>}
            </div>
            <div className="sm:col-span-2">
              <Dialog>
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTrigger render={<Button type="button" variant="outline" />}>
                    <Paperclip /> {material ? "Change study material" : "Add study material (optional)"}
                  </DialogTrigger>
                  {material && (
                    <Badge variant="secondary" className="gap-1">
                      {material.topics.length} topics attached
                      <button type="button" aria-label="Remove study material" onClick={() => setMaterial(null)}><X className="size-3" /></button>
                    </Badge>
                  )}
                </div>
                <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Add study material</DialogTitle>
                    <DialogDescription>Upload or paste material, then tick the topics you want questions on.</DialogDescription>
                  </DialogHeader>
                  <MaterialUpload compact onTopicsSelected={setPending} />
                  <DialogFooter>
                    <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
                    <DialogClose
                      render={<Button type="button" disabled={!pending} />}
                      onClick={() => {
                        if (!pending) return;
                        setMaterial(pending);
                        setTopic(pending.topics.join(", "));
                      }}
                    >
                      Use selected topics
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Difficulty</CardTitle>
          </CardHeader>
          <CardContent>
            <ChoiceGrid name="Difficulty" options={DIFFICULTIES} value={difficulty} onChange={setDifficulty} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Examiner personality</CardTitle>
            <CardDescription>Who sits across the table.</CardDescription>
          </CardHeader>
          <CardContent>
            <ChoiceGrid name="Examiner personality" options={EXAMINERS} value={examiner} onChange={setExaminer} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Format</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-3">
              <Label id="qc-label">Number of questions: <span className="tabular-nums">{questionCount}</span></Label>
              <Slider aria-labelledby="qc-label" min={3} max={20} step={1} value={[questionCount]} onValueChange={(v) => setQuestionCount(Array.isArray(v) ? v[0] : v)} />
            </div>
            <div className="space-y-3">
              <Label id="dur-label">Duration: <span className="tabular-nums">{durationMinutes}</span> minutes</Label>
              <Slider aria-labelledby="dur-label" min={5} max={60} step={5} value={[durationMinutes]} onValueChange={(v) => setDurationMinutes(Array.isArray(v) ? v[0] : v)} />
            </div>
            <Segmented
              label="Answer by"
              value={inputMode}
              onChange={setInputMode}
              options={[
                { value: "voice", label: "Voice", icon: Mic },
                { value: "text", label: "Text", icon: Keyboard },
              ]}
            />
            <Segmented
              label="Mode"
              value={assessmentMode}
              onChange={setAssessmentMode}
              options={[
                { value: "practice", label: "Practice" },
                { value: "examination", label: "Examination" },
              ]}
            />
            <div className="space-y-2">
              <Label htmlFor="language">Language</Label>
              <Select items={LANGUAGES} value={language} onValueChange={(v) => v && setLanguage(v)}>
                <SelectTrigger id="language" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((l) => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <p className="self-end text-xs text-muted-foreground">
              {assessmentMode === "practice" ? "Practice gives hints and feedback after each answer." : "Examination withholds feedback until the end, like the real viva."}
            </p>
          </CardContent>
        </Card>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row k="Subject" v={subject} />
            <Row k="Topic" v={topic || "—"} />
            <Row k="Difficulty" v={difficulty} cap />
            <Row k="Examiner" v={examiner} cap />
            <Row k="Questions" v={`${questionCount}`} />
            <Row k="Duration" v={`${durationMinutes} min`} />
            <Row k="Input" v={inputMode} cap />
            <Row k="Language" v={LANGUAGES.find((l) => l.value === language)?.label ?? language} />
            <Row k="Mode" v={assessmentMode} cap />
            <Row k="Material" v={material ? "Attached" : "None"} />
            <Button type="submit" size="lg" className="mt-4 h-11 w-full text-base">
              Begin viva
            </Button>
          </CardContent>
        </Card>
      </aside>
    </form>
  );
}

function Row({ k, v, cap }: { k: string; v: string; cap?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="kicker self-center text-muted-foreground">{k}</span>
      <span className={cn("truncate text-right", cap && "capitalize")}>{v}</span>
    </div>
  );
}

function ChoiceGrid<T extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: { value: T; label: string; hint: string; icon: typeof Gauge }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={name} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <motion.button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            whileTap={{ scale: 0.98 }}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-xl border p-4 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              on ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:border-primary/40 hover:bg-muted/50",
            )}
          >
            <o.icon className={cn("size-5", on ? "text-primary" : "text-muted-foreground")} aria-hidden />
            <p className="mt-2 font-medium">{o.label}</p>
            <p className="text-xs text-muted-foreground">{o.hint}</p>
          </motion.button>
        );
      })}
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: typeof Gauge }[];
}) {
  return (
    <div className="space-y-2">
      <p className="kicker text-muted-foreground">{label}</p>
      <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border p-0.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              o.value === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.icon && <o.icon className="size-4" aria-hidden />}
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
