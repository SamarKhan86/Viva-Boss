'use client';

import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Loader2,
  Mic,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { VoiceWaveform } from '@/components/voice/VoiceWaveform';
import type { ExamState } from '@/types/exam';

export interface ExaminerAvatarProps {
  state: ExamState;
}

const STATE_META: Record<
  ExamState,
  {
    label: string;
    ringClass: string;
    badgeClass: string;
    waveformMode: 'speaking' | 'listening' | 'idle';
  }
> = {
  waiting: {
    label: 'Waiting for your answer',
    ringClass: 'border-zinc-700 bg-zinc-900 text-zinc-200',
    badgeClass: 'border-zinc-700 bg-zinc-900 text-zinc-300',
    waveformMode: 'idle',
  },
  speaking: {
    label: 'Examiner speaking',
    ringClass: 'border-amber-500/60 bg-amber-500/10 text-amber-300',
    badgeClass: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    waveformMode: 'speaking',
  },
  listening: {
    label: 'Listening to you',
    ringClass: 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    waveformMode: 'listening',
  },
  processing: {
    label: 'Processing',
    ringClass: 'border-amber-500/40 bg-zinc-900 text-amber-300',
    badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    waveformMode: 'idle',
  },
  evaluating: {
    label: 'Evaluating response',
    ringClass: 'border-amber-500/50 bg-amber-500/10 text-amber-300',
    badgeClass: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    waveformMode: 'idle',
  },
  completed: {
    label: 'Examination completed',
    ringClass: 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    waveformMode: 'idle',
  },
  error: {
    label: 'Connection error',
    ringClass: 'border-red-500/60 bg-red-500/10 text-red-300',
    badgeClass: 'border-red-500/40 bg-red-500/10 text-red-300',
    waveformMode: 'idle',
  },
};

function renderStateIcon(state: ExamState) {
  switch (state) {
    case 'speaking':
      return <Volume2 className="h-5 w-5" />;
    case 'listening':
      return <Mic className="h-5 w-5" />;
    case 'processing':
      return <Loader2 className="h-5 w-5 animate-spin" />;
    case 'evaluating':
      return <Sparkles className="h-5 w-5" />;
    case 'completed':
      return <CheckCircle2 className="h-5 w-5" />;
    case 'error':
      return <AlertTriangle className="h-5 w-5" />;
    default:
      return <Bot className="h-5 w-5" />;
  }
}

export function ExaminerAvatar({ state }: ExaminerAvatarProps) {
  const prefersReducedMotion = useReducedMotion();
  const meta = STATE_META[state];
  const shouldPulse = (state === 'speaking' || state === 'listening') && !prefersReducedMotion;

  return (
    <div
      className="flex items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-[#18181b] px-4 py-3"
      data-testid="examiner-avatar"
      data-state={state}
    >
      <div className="flex items-center gap-3">
        <motion.div
          animate={shouldPulse ? { scale: [1, 1.05, 1] } : { scale: 1 }}
          transition={
            shouldPulse
              ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.2 }
          }
          className={`flex h-11 w-11 items-center justify-center rounded-full border ${meta.ringClass}`}
        >
          {renderStateIcon(state)}
        </motion.div>
        <div>
          <p className="text-sm font-semibold text-zinc-100">AI Examiner</p>
          <span
            className={`mt-0.5 inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
          >
            {meta.label}
          </span>
        </div>
      </div>

      <VoiceWaveform mode={meta.waveformMode} />
    </div>
  );
}
