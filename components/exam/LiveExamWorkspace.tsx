'use client';

import { Maximize2 } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useVivaSession } from '@/hooks/useVivaSession';
import type { VivaConfig } from '@/types/exam';
import { AnswerComposer } from './AnswerComposer';
import { ConnectionErrorBanner } from './ConnectionErrorBanner';
import { ConversationHistory } from './ConversationHistory';
import { EndExamModal } from './EndExamModal';
import { ExamHeader } from './ExamHeader';
import { ExaminerAvatar } from './ExaminerAvatar';
import { QuestionStage } from './QuestionStage';

export interface LiveExamWorkspaceProps {
  initialConfig: VivaConfig;
}

export function LiveExamWorkspace({ initialConfig }: LiveExamWorkspaceProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [screen, setScreen] = useState<'ready' | 'active' | 'confirm' | 'outside'>('ready');
  const [entering, setEntering] = useState(false);
  const [fullscreenError, setFullscreenError] = useState('');
  const [isEndModalOpen, setIsEndModalOpen] = useState(false);
  const exitPending = screen === 'confirm' || screen === 'outside';
  const viva = useVivaSession(initialConfig, { started: screen !== 'ready', exitPending });
  const { isEnding, endExamEarly } = viva;

  async function enterFullscreen() {
    const room = containerRef.current;
    if (room && document.fullscreenElement === room) {
      setScreen('active');
      return;
    }
    if (!room?.requestFullscreen || document.fullscreenEnabled === false) {
      setFullscreenError('Fullscreen is unavailable here. Open this page in a browser that supports fullscreen.');
      return;
    }
    setEntering(true);
    setFullscreenError('');
    try {
      await room.requestFullscreen();
    } catch {
      setFullscreenError('Fullscreen was blocked. Allow fullscreen in your browser and try again.');
      return;
    } finally {
      setEntering(false);
    }
    if (document.fullscreenElement !== room) {
      setFullscreenError('Fullscreen closed. Try again to continue.');
      return;
    }
    setScreen('active');
    if (screen === 'ready' && !viva.sessionId) void viva.startExam();
  }

  useEffect(() => {
    if (screen === 'ready') return;
    const room = containerRef.current;
    if (!room) return;
    if (isEnding) {
      if (document.fullscreenElement === room) {
        void document.exitFullscreen().catch(() => {
          // Navigation to the report also removes the fullscreen element.
        });
      }
      return;
    }
    // Browser controls cannot be intercepted. Warn on approach when pointer events reach us.
    const handlePointerMove = (event: PointerEvent) => {
      if (screen !== 'active' || isEndModalOpen || event.pointerType === 'touch') return;
      if (event.clientY <= 12 && Math.abs(event.clientX - window.innerWidth / 2) <= 80) {
        setScreen('confirm');
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat) return;
      if (isEndModalOpen || event.target instanceof HTMLSelectElement) return;
      if (screen === 'active') setScreen('confirm');
    };
    const handleFullscreenChange = () => {
      if (document.fullscreenElement === room) return;
      setIsEndModalOpen(false);
      setScreen('outside');
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('keydown', handleEscape);
    handleFullscreenChange();
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [screen, isEnding, isEndModalOpen]);

  // A new question or a retry prompt can appear above the answer box on short screens.
  useEffect(() => {
    if (containerRef.current && (viva.networkError || viva.currentQuestion)) {
      containerRef.current.scrollTop = 0;
    }
  }, [viva.currentQuestion, viva.networkError]);

  const handleToggleListening = useCallback(() => {
    if (viva.speechRecognition.isListening) {
      viva.speechRecognition.stopListening();
    } else {
      void viva.speechRecognition.startListening(viva.answerDraft);
    }
  }, [viva.answerDraft, viva.speechRecognition]);

  const currentQuestionNumber = viva.currentQuestion
    ? viva.currentQuestion.index + 1
    : Math.min(viva.history.length + 1, viva.config.totalQuestions);

  const roomClass = 'overflow-y-auto bg-[#0f0f11] px-4 py-5 text-[#f4f4f5] sm:px-6';
  const buttonClass = 'inline-flex items-center justify-center gap-2 rounded-md bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-amber-300 disabled:opacity-60';

  if (screen !== 'active' || isEnding) {
    return (
      <div ref={containerRef} className={`min-h-dvh ${roomClass}`}>
        <section className="mx-auto mt-[12vh] max-w-md space-y-5 rounded-xl border border-zinc-800 bg-[#18181b] p-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">Viva Boss</p>
          {isEnding ? (
            <>
              <h1 className="text-xl font-semibold" role="status">
                Viva ended
              </h1>
              {viva.networkError ? (
                <>
                  <p role="alert">We couldn’t save your report. Check your connection and try again.</p>
                  <button className={buttonClass} onClick={() => void viva.retryLastAction()}>Retry saving report</button>
                </>
              ) : viva.examState === 'completed' && !viva.sessionId ? (
                <Link className={buttonClass} href="/setup">Back to setup</Link>
              ) : (
                <p className="text-sm text-zinc-400">Preparing your report…</p>
              )}
            </>
          ) : exitPending ? (
            <div role="alertdialog" aria-labelledby="exit-title" aria-describedby="exit-warning" className="space-y-4">
              <h1 id="exit-title" className="text-xl font-semibold">Exit fullscreen and end your viva?</h1>
              <p id="exit-warning" className="text-sm text-amber-200">
                {screen === 'outside'
                  ? 'You left fullscreen. Return to fullscreen to continue, or end your viva now.'
                  : 'Quitting fullscreen will end your viva. Only submitted answers will count.'}
              </p>
              <p className="text-sm text-zinc-400">The timer keeps running while you decide.</p>
              {fullscreenError && <p role="alert" className="text-sm text-red-300">{fullscreenError}</p>}
              <div className="flex flex-wrap gap-3">
                <button autoFocus className={buttonClass} disabled={entering} onClick={enterFullscreen}>
                  {screen === 'outside' ? 'Return to fullscreen' : 'Stay in fullscreen'}
                </button>
                <button
                  className="rounded-md border border-red-500/50 px-4 py-2.5 text-sm font-medium text-red-300 hover:bg-red-500/10"
                  disabled={entering}
                  onClick={endExamEarly}
                >
                  End viva
                </button>
              </div>
            </div>
          ) : (
            <>
              <h1 className="break-words text-xl font-semibold">{viva.config.topic}</h1>
              <p role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                This viva requires fullscreen. You’ll be asked to confirm before ending it.
              </p>
              {fullscreenError && <p role="alert" className="text-sm text-red-300">{fullscreenError}</p>}
              <div className="flex flex-wrap items-center gap-4">
                <button className={buttonClass} disabled={entering} onClick={enterFullscreen}>
                  <Maximize2 aria-hidden="true" className="size-4" />
                  {viva.recoveredFromRefresh ? 'Resume in fullscreen' : 'Start in fullscreen'}
                </button>
                <Link href="/setup" className="text-sm text-zinc-300 hover:underline">Back to setup</Link>
              </div>
            </>
          )}
        </section>
      </div>
    );
  }

  return (
    // The fullscreen element scrolls independently of the page managed by Lenis.
    <div ref={containerRef} data-lenis-prevent="" className={`h-dvh overscroll-contain ${roomClass}`}>
      <div className="mx-auto max-w-5xl space-y-4">
        <ExamHeader
          subject={viva.config.subject}
          topic={viva.config.topic}
          mode={viva.config.mode}
          onModeChange={viva.setMode}
          currentQuestionNumber={currentQuestionNumber}
          totalQuestions={viva.config.totalQuestions}
          difficulty={viva.currentQuestion?.difficulty ?? viva.config.difficulty}
          remainingSeconds={viva.remainingSeconds}
          isSimulatedMode={viva.isSimulatedMode}
          onRequestEndExam={() => setIsEndModalOpen(true)}
        />

        {viva.recoveredFromRefresh && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            Session recovered after page refresh. Your progress and timer have been restored.
          </div>
        )}

        {viva.networkError && (
          <ConnectionErrorBanner
            message={viva.networkError}
            onRetry={() => void viva.retryLastAction()}
            onUseSimulated={() => void viva.switchToSimulatedMode()}
          />
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <main className="space-y-4 lg:col-span-2">
            <ExaminerAvatar state={viva.examState} />

            {viva.currentQuestion ? (
              <QuestionStage
                question={viva.currentQuestion}
                mode={viva.config.mode}
                latestFeedback={viva.latestFeedback}
                narrator={{
                  isSupported: viva.speechSynthesis.isSupported,
                  hasServerSpeech: Boolean(viva.config.useServerSpeech),
                  isSpeaking: viva.speechSynthesis.isSpeaking,
                  isMuted: viva.speechSynthesis.isMuted,
                  rate: viva.speechSynthesis.rate,
                  voices: viva.speechSynthesis.voices,
                  selectedVoiceURI: viva.speechSynthesis.selectedVoiceURI,
                  onReplay: viva.repeatQuestion,
                  onToggleMute: viva.speechSynthesis.toggleMute,
                  onRateChange: viva.speechSynthesis.setRate,
                  onVoiceChange: viva.speechSynthesis.setSelectedVoiceURI,
                }}
              />
            ) : (
              <div className="rounded-lg border border-zinc-800 bg-[#18181b] p-6 text-sm text-zinc-400">
                {viva.networkError ? "Your viva hasn’t started yet." : "Preparing your examination session…"}
              </div>
            )}

            <AnswerComposer
              answerDraft={viva.answerDraft}
              onAnswerChange={viva.setAnswerDraft}
              onSubmit={() => void viva.submitAnswer()}
              onSkip={() => void viva.skipCurrentQuestion()}
              isSubmitting={viva.isSubmitting}
              isDisabled={!viva.currentQuestion || viva.examState === 'completed'}
              speech={{
                isSupported: viva.speechRecognition.isSupported,
                permissionState: viva.speechRecognition.permissionState,
                isListening: viva.speechRecognition.isListening,
                isDisabledBySpeaker: viva.speechSynthesis.isSpeaking,
                interimTranscript: viva.speechRecognition.interimTranscript,
                errorMessage: viva.speechRecognition.errorMessage,
                language: viva.language,
                onLanguageChange: viva.setLanguage,
                onRequestPermission: viva.speechRecognition.requestPermission,
                onToggleListening: handleToggleListening,
              }}
            />
          </main>

          <div className="lg:col-span-1">
            <ConversationHistory history={viva.history} mode={viva.config.mode} />
          </div>
        </div>
      </div>

      <EndExamModal
        isOpen={isEndModalOpen}
        onCancel={() => setIsEndModalOpen(false)}
        onConfirm={() => {
          setIsEndModalOpen(false);
          endExamEarly();
        }}
      />
    </div>
  );
}
