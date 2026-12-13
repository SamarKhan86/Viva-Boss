'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Maximize2, Minimize2, Power } from 'lucide-react';
import type { VivaDifficulty, VivaMode } from '@/types/exam';

export interface ExamHeaderProps {
  subject: string;
  topic: string;
  mode: VivaMode;
  onModeChange?: (mode: VivaMode) => void;
  currentQuestionNumber: number;
  totalQuestions: number;
  difficulty: VivaDifficulty;
  remainingSeconds: number;
  isSimulatedMode: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onRequestEndExam: () => void;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const DIFFICULTY_STYLES: Record<VivaDifficulty, string> = {
  easy: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  medium: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  hard: 'border-red-500/40 bg-red-500/10 text-red-300',
};

export function ExamHeader({
  subject,
  topic,
  mode,
  onModeChange,
  currentQuestionNumber,
  totalQuestions,
  difficulty,
  remainingSeconds,
  isSimulatedMode,
  isFullscreen,
  onToggleFullscreen,
  onRequestEndExam,
}: ExamHeaderProps) {
  const prefersReducedMotion = useReducedMotion();
  const progressScale =
    totalQuestions > 0 ? Math.min(1, Math.max(0, currentQuestionNumber / totalQuestions)) : 0;

  const timerColorClass =
    remainingSeconds <= 30
      ? 'text-red-400 border-red-500/40 bg-red-500/10'
      : remainingSeconds <= 90
        ? 'text-amber-300 border-amber-500/40 bg-amber-500/10'
        : 'text-zinc-100 border-zinc-800 bg-zinc-900';

  return (
    <header className="space-y-3 rounded-lg border border-zinc-800 bg-[#18181b] px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-400">
              VIVA BOSS
            </span>
            {onModeChange ? (
              <div
                className="inline-flex rounded border border-zinc-700 bg-zinc-900 p-0.5"
                role="group"
                aria-label="Examination mode"
              >
                {(['exam', 'practice'] as const).map((option) => {
                  const active = mode === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => onModeChange(option)}
                      aria-pressed={active}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize transition focus-visible:outline-2 focus-visible:outline-amber-500 ${
                        active
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium uppercase text-zinc-300">
                {mode === 'practice' ? 'Practice Mode' : 'Exam Mode'}
              </span>
            )}
            {isSimulatedMode && (
              <span
                className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-300"
                data-testid="simulated-badge"
              >
                Simulated API
              </span>
            )}
          </div>
          <h1 className="mt-1 truncate text-sm font-medium text-zinc-200">
            {subject} — {topic}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-xs text-zinc-200 tabular-nums"
            aria-label="Question progress"
          >
            Q {currentQuestionNumber} / {totalQuestions}
          </span>

          <span
            className={`rounded border px-2.5 py-1 text-xs font-medium capitalize ${DIFFICULTY_STYLES[difficulty]}`}
            aria-label={`Difficulty: ${difficulty}`}
          >
            {difficulty}
          </span>

          <span
            className={`rounded border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${timerColorClass}`}
            aria-label="Examination timer"
            data-testid="exam-timer"
          >
            {formatTimer(remainingSeconds)}
          </span>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit full-screen mode' : 'Enter full-screen mode'}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-amber-500"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
          </button>

          <button
            type="button"
            onClick={onRequestEndExam}
            className="inline-flex items-center gap-1.5 rounded-md border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300 transition hover:bg-red-500/20 focus-visible:outline-2 focus-visible:outline-amber-500"
          >
            <Power className="h-3.5 w-3.5" />
            <span>End Exam</span>
          </button>
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
        <motion.div
          className="h-full w-full origin-left bg-amber-500 will-change-transform"
          initial={false}
          animate={{ scaleX: progressScale }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.3, ease: 'easeOut' }}
        />
      </div>
    </header>
  );
}
