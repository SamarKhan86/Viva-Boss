'use client';

import { AlertCircle, Globe, Mic, MicOff, ShieldAlert } from 'lucide-react';
import { SUPPORTED_VIVA_LANGUAGES } from '@/lib/voice/speechSupport';
import type { MicPermissionState } from '@/lib/voice/types';
import type { VivaLanguage } from '@/types/exam';
import { VoiceWaveform } from './VoiceWaveform';

export interface MicrophoneControlsProps {
  isSupported: boolean;
  permissionState: MicPermissionState;
  isListening: boolean;
  isDisabledBySpeaker: boolean;
  interimTranscript: string;
  errorMessage: string | null;
  language: VivaLanguage;
  onLanguageChange: (language: VivaLanguage) => void;
  onRequestPermission: () => Promise<boolean>;
  onToggleListening: () => void;
}

export function MicrophoneControls({
  isSupported,
  permissionState,
  isListening,
  isDisabledBySpeaker,
  interimTranscript,
  errorMessage,
  language,
  onLanguageChange,
  onRequestPermission,
  onToggleListening,
}: MicrophoneControlsProps) {
  const needsPermissionGrant = isSupported && permissionState === 'prompt';
  const isDenied = permissionState === 'denied';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {!isSupported ? (
            <div className="inline-flex items-center gap-2 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-400">
              <MicOff className="h-3.5 w-3.5 text-zinc-500" />
              <span>Voice input unavailable in this browser — type your answer below</span>
            </div>
          ) : needsPermissionGrant ? (
            <button
              type="button"
              onClick={() => void onRequestPermission()}
              className="inline-flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>Enable Microphone</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleListening}
              disabled={isDisabledBySpeaker || isDenied}
              aria-pressed={isListening}
              aria-label={isListening ? 'Stop voice recording' : 'Start voice recording'}
              className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 ${
                isListening
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800'
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {isListening ? (
                <>
                  <Mic className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Listening — Stop Mic</span>
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5 text-amber-400" />
                  <span>{isDisabledBySpeaker ? 'Mic Paused (AI Speaking)' : 'Start Mic'}</span>
                </>
              )}
            </button>
          )}

          {isListening && <VoiceWaveform mode="listening" />}
        </div>

        <label className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
          <Globe className="h-3.5 w-3.5 text-zinc-500" />
          <span className="sr-only">Speech recognition language</span>
          <select
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as VivaLanguage)}
            disabled={isListening}
            aria-label="Speech recognition language"
            className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 focus-visible:outline-2 focus-visible:outline-amber-500 disabled:opacity-60"
          >
            {SUPPORTED_VIVA_LANGUAGES.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {interimTranscript && (
        <p
          className="rounded-md border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5 text-xs text-emerald-200/90"
          aria-live="polite"
        >
          <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-400">
            Live transcript:{' '}
          </span>
          {interimTranscript}
        </p>
      )}

      {(isDenied || errorMessage) && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
        >
          {isDenied ? (
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
          ) : (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
          )}
          <span>{errorMessage ?? 'Microphone permission denied. Please type your answer below.'}</span>
        </div>
      )}
    </div>
  );
}
