'use client';

import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { ELEVENLABS_VOICE_URI } from '@/hooks/useSpeechSynthesis';

export interface AudioNarratorControlsProps {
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
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];

export function AudioNarratorControls({
  isSupported,
  hasServerSpeech = false,
  isSpeaking,
  isMuted,
  rate,
  voices,
  selectedVoiceURI,
  onReplay,
  onToggleMute,
  onRateChange,
  onVoiceChange,
}: AudioNarratorControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <button
        type="button"
        onClick={onReplay}
        disabled={isMuted}
        aria-label="Repeat question"
        className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
        <span>{isSpeaking ? 'Speaking...' : 'Repeat Question'}</span>
      </button>

      <button
        type="button"
        onClick={onToggleMute}
        aria-pressed={isMuted}
        aria-label={isMuted ? 'Unmute examiner voice' : 'Mute examiner voice'}
        className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-amber-500"
      >
        {isMuted ? (
          <>
            <VolumeX className="h-3.5 w-3.5 text-red-400" />
            <span>Muted</span>
          </>
        ) : (
          <>
            <Volume2 className="h-3.5 w-3.5 text-zinc-300" />
            <span>Voice On</span>
          </>
        )}
      </button>

      <label className="inline-flex items-center gap-1 text-zinc-400">
        <span className="sr-only">Voice speed</span>
        <select
          value={rate}
          onChange={(e) => onRateChange(Number(e.target.value))}
          aria-label="Voice speed"
          className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 focus-visible:outline-2 focus-visible:outline-amber-500"
        >
          {SPEED_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}x
            </option>
          ))}
        </select>
      </label>

      {(hasServerSpeech || (isSupported && voices.length > 0)) && (
        <label className="inline-flex items-center gap-1 text-zinc-400">
          <span className="sr-only">Examiner voice</span>
          <select
            value={selectedVoiceURI ?? (hasServerSpeech ? ELEVENLABS_VOICE_URI : '')}
            onChange={(e) => onVoiceChange(e.target.value)}
            aria-label="Examiner voice"
            className="max-w-[180px] truncate rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 focus-visible:outline-2 focus-visible:outline-amber-500"
          >
            {hasServerSpeech && (
              <option value={ELEVENLABS_VOICE_URI}>ElevenLabs AI (Sarah)</option>
            )}
            {voices.map((voice) => (
              <option key={voice.voiceURI} value={voice.voiceURI}>
                {voice.name} ({voice.lang})
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
