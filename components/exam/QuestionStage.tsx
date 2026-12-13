'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AudioNarratorControls } from '@/components/voice/AudioNarratorControls';
import type { VivaFeedback, VivaMode, VivaQuestion } from '@/types/exam';

export interface QuestionStageProps {
  question: VivaQuestion;
  mode: VivaMode;
  latestFeedback: VivaFeedback | null;
  narrator: {
    isSupported: boolean;
    hasServerSpeech?: boolean;
    isSpeaking: boolean;
    isMuted: boolean;
    rate: number;
    voices: SpeechSynthesisVoice[];
    selectedVoiceURI: string | null;
    onReplay: () => void;
    onToggleMute: () => void;
    onRateChange: (rate: number) => void;
    onVoiceChange: (voiceURI: string) => void;
  };
}

export function QuestionStage({
  question,
  mode,
  latestFeedback,
  narrator,
}: QuestionStageProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section className="space-y-3" aria-label="Current examination question">
      <div className="rounded-lg border border-zinc-800 bg-[#18181b] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-400">
              Question {question.index + 1}
            </span>
            {question.topicTag && (
              <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-300">
                {question.topicTag}
              </span>
            )}
            {question.isSimulated && (
              <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                [Simulated]
              </span>
            )}
          </div>
        </div>

        <div className="min-h-[64px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={question.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2 }}
            >
              <p className="text-lg font-medium leading-relaxed text-zinc-100">{question.text}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-4 border-t border-zinc-800 pt-3">
          <AudioNarratorControls
            isSupported={narrator.isSupported}
            hasServerSpeech={narrator.hasServerSpeech}
            isSpeaking={narrator.isSpeaking}
            isMuted={narrator.isMuted}
            rate={narrator.rate}
            voices={narrator.voices}
            selectedVoiceURI={narrator.selectedVoiceURI}
            onReplay={narrator.onReplay}
            onToggleMute={narrator.onToggleMute}
            onRateChange={narrator.onRateChange}
            onVoiceChange={narrator.onVoiceChange}
          />
        </div>
      </div>

      {/* Immediate feedback is strictly shown in practice mode only */}
      {mode === 'practice' && latestFeedback && (
        <div
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm"
          data-testid="practice-feedback"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Practice Feedback
            </span>
            {latestFeedback.score !== undefined && (
              <span className="font-mono text-xs font-semibold text-emerald-300 tabular-nums">
                Score: {latestFeedback.score} / 10
              </span>
            )}
          </div>
          <p className="mt-1.5 text-zinc-200">{latestFeedback.summary}</p>
          {latestFeedback.improvements && latestFeedback.improvements.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-zinc-300">
              {latestFeedback.improvements.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
