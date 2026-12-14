'use client';

import { Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { LiveExamWorkspace } from '@/components/exam/LiveExamWorkspace';
import { loadHandoffConfigRaw } from '@/lib/voice/sessionStorage';
import type { VivaConfig, VivaDifficulty, VivaLanguage, VivaMode } from '@/types/exam';

const DEFAULT_CONFIG: VivaConfig = {
  subject: 'Operating Systems',
  topic: 'Deadlocks & CPU Scheduling',
  mode: 'exam',
  difficulty: 'medium',
  totalQuestions: 5,
  timeLimitSeconds: 600,
  language: 'en-IN',
  useMockApi: false,
  useServerSpeech: true,
};

function parseMode(val: string | null): VivaMode {
  return val === 'practice' ? 'practice' : 'exam';
}

function parseDifficulty(val: string | null): VivaDifficulty {
  if (val === 'easy' || val === 'hard') {
    return val;
  }
  return 'medium';
}

function parseLanguage(val: string | null): VivaLanguage {
  if (val === 'en-US' || val === 'hi-IN') {
    return val;
  }
  return 'en-IN';
}

function sanitizeLabel(value: string | null | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, 120) : fallback;
}

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

function VivaPageContent() {
  const searchParams = useSearchParams();

  const initialConfig = useMemo<VivaConfig>(() => {
    let handoff: Partial<VivaConfig> = {};
    const raw = loadHandoffConfigRaw();
    if (raw) {
      try {
        handoff = JSON.parse(raw) as Partial<VivaConfig>;
      } catch {
        handoff = {};
      }
    }

    const mockParam = searchParams.get('mock');
    const useMockApi =
      mockParam === '0'
        ? false
        : mockParam === '1'
          ? true
          : (handoff.useMockApi ?? DEFAULT_CONFIG.useMockApi);

    const serverSpeechParam = searchParams.get('serverSpeech');
    const useServerSpeech =
      serverSpeechParam === '0'
        ? false
        : serverSpeechParam === '1'
          ? true
          : (handoff.useServerSpeech ?? DEFAULT_CONFIG.useServerSpeech);

    return {
      subject: sanitizeLabel(searchParams.get('subject') ?? handoff.subject, DEFAULT_CONFIG.subject),
      topic: sanitizeLabel(searchParams.get('topic') ?? handoff.topic, DEFAULT_CONFIG.topic),
      mode: searchParams.get('mode')
        ? parseMode(searchParams.get('mode'))
        : (handoff.mode ?? DEFAULT_CONFIG.mode),
      difficulty: searchParams.get('difficulty')
        ? parseDifficulty(searchParams.get('difficulty'))
        : (handoff.difficulty ?? DEFAULT_CONFIG.difficulty),
      totalQuestions: clampNumber(
        Number(searchParams.get('questions')) || Number(handoff.totalQuestions),
        1,
        20,
        DEFAULT_CONFIG.totalQuestions
      ),
      timeLimitSeconds: clampNumber(
        Number(searchParams.get('time')) || Number(handoff.timeLimitSeconds),
        60,
        3600,
        DEFAULT_CONFIG.timeLimitSeconds
      ),
      language: searchParams.get('lang')
        ? parseLanguage(searchParams.get('lang'))
        : (handoff.language ?? DEFAULT_CONFIG.language),
      useMockApi,
      useServerSpeech,
    };
  }, [searchParams]);

  return <LiveExamWorkspace initialConfig={initialConfig} />;
}

export default function VivaPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0f0f11] text-sm text-zinc-400">
          Loading Viva Boss examination room...
        </div>
      }
    >
      <VivaPageContent />
    </Suspense>
  );
}
