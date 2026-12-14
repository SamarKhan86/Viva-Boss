'use client';

import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Send, SkipForward } from 'lucide-react';
import { MicrophoneControls } from '@/components/voice/MicrophoneControls';
import type { MicPermissionState } from '@/lib/voice/types';
import type { VivaLanguage } from '@/types/exam';

export interface AnswerComposerProps {
  answerDraft: string;
  onAnswerChange: (value: string) => void;
  onSubmit: () => void;
  onSkip: () => void;
  isSubmitting: boolean;
  isDisabled: boolean;
  speech: {
    isSupported: boolean;
    permissionState: MicPermissionState;
    isListening: boolean;
    isDisabledBySpeaker: boolean;
    interimTranscript: string;
    errorMessage: string | null;
    language: VivaLanguage;
    onLanguageChange: (lang: VivaLanguage) => void;
    onRequestPermission?: () => Promise<boolean>;
    onToggleListening: () => void;
  };
}

export function AnswerComposer({
  answerDraft,
  onAnswerChange,
  onSubmit,
  onSkip,
  isSubmitting,
  isDisabled,
  speech,
}: AnswerComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const canSubmit = answerDraft.trim().length > 0 && !isSubmitting && !isDisabled;

  useEffect(() => {
    if (speech.isListening && !isSubmitting && !isDisabled) {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        try {
          el.setSelectionRange(len, len);
        } catch {
          // Ignore selection errors in unsupported environments
        }
      }
    }
  }, [isDisabled, isSubmitting, speech.isListening]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && canSubmit) {
      event.preventDefault();
      onSubmit();
    }
  };

  return (
    <section
      className="space-y-3 rounded-lg border border-zinc-800 bg-[#18181b] p-4"
      aria-label="Answer input"
    >
      <MicrophoneControls
        isSupported={speech.isSupported}
        permissionState={speech.permissionState}
        isListening={speech.isListening}
        isDisabledBySpeaker={speech.isDisabledBySpeaker}
        interimTranscript={speech.interimTranscript}
        errorMessage={speech.errorMessage}
        language={speech.language}
        onLanguageChange={speech.onLanguageChange}
        onRequestPermission={speech.onRequestPermission}
        onToggleListening={speech.onToggleListening}
      />

      <div>
        <label htmlFor="viva-answer-input" className="sr-only">
          Your answer
        </label>
        {speech.isListening && (
          <p className="mb-1.5 text-[11px] font-medium text-emerald-400" role="status">
            Listening — speak now or edit directly in the box below
          </p>
        )}
        <textarea
          ref={textareaRef}
          id="viva-answer-input"
          value={answerDraft}
          onChange={(e) => onAnswerChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isSubmitting || isDisabled}
          rows={5}
          placeholder="Speak using the microphone or type your answer here. You can edit the transcript before submitting (Ctrl+Enter to submit)."
          className={`w-full resize-y rounded-md border bg-[#0f0f11] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none disabled:opacity-60 ${
            speech.isListening
              ? 'border-emerald-500/60 ring-1 ring-emerald-500/25 focus:border-emerald-400'
              : 'border-zinc-800 focus:border-amber-500/60'
          }`}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onSkip}
          disabled={isSubmitting || isDisabled}
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <SkipForward className="h-3.5 w-3.5" />
          <span>Skip Question</span>
        </button>

        <button
          type="button"
          onClick={onSubmit}
          disabled={!canSubmit}
          className="inline-flex items-center gap-2 rounded-md bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{isSubmitting ? 'Submitting...' : 'Submit Answer'}</span>
        </button>
      </div>
    </section>
  );
}
