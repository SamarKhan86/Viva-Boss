'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isSpeechSynthesisSupported,
  selectPreferredVoice,
} from '@/lib/voice/speechSupport';
import { requestServerSpeechAudio } from '@/lib/voice/vivaApi';
import type { VivaLanguage } from '@/types/exam';

export const ELEVENLABS_VOICE_URI = 'elevenlabs:default';

export interface UseSpeechSynthesisOptions {
  language: VivaLanguage;
  useServerSpeech?: boolean;
  onSpeakStart?: () => void;
  onSpeakEnd?: () => void;
}

export interface UseSpeechSynthesisResult {
  isSupported: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
  rate: number;
  voices: SpeechSynthesisVoice[];
  selectedVoiceURI: string | null;
  setMuted: (muted: boolean) => void;
  toggleMute: () => void;
  setRate: (rate: number) => void;
  setSelectedVoiceURI: (voiceURI: string) => void;
  speak: (text: string) => Promise<void>;
  stop: () => void;
}

export function useSpeechSynthesis({
  language,
  useServerSpeech = false,
  onSpeakStart,
  onSpeakEnd,
}: UseSpeechSynthesisOptions): UseSpeechSynthesisResult {
  const [isSupported, setIsSupported] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string | null>(
    useServerSpeech ? ELEVENLABS_VOICE_URI : null
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, Blob>>(new Map());
  const ttsAbortRef = useRef<AbortController | null>(null);
  const speakIdRef = useRef(0);
  const speakingRef = useRef(false);
  const onSpeakStartRef = useRef(onSpeakStart);
  const onSpeakEndRef = useRef(onSpeakEnd);
  onSpeakStartRef.current = onSpeakStart;
  onSpeakEndRef.current = onSpeakEnd;

  useEffect(() => {
    const supported = isSpeechSynthesisSupported();
    setIsSupported(supported);
    if (!supported) {
      return;
    }

    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      setVoices(available);
      setSelectedVoiceURI((current) => {
        if (useServerSpeech && current === ELEVENLABS_VOICE_URI) {
          return current;
        }
        if (current && available.some((v) => v.voiceURI === current)) {
          return current;
        }
        if (useServerSpeech) {
          return ELEVENLABS_VOICE_URI;
        }
        return selectPreferredVoice(available, language)?.voiceURI ?? null;
      });
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [language, useServerSpeech]);

  const stop = useCallback(() => {
    speakIdRef.current += 1;
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;

    const wasSpeaking = speakingRef.current;
    speakingRef.current = false;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (isSpeechSynthesisSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser synthesis cancel errors
      }
    }
    setIsSpeaking(false);
    if (wasSpeaking) {
      onSpeakEndRef.current?.();
    }
  }, []);

  const speak = useCallback(
    async (text: string) => {
      if (!text.trim() || isMuted) {
        return;
      }

      stop();
      const currentSpeakId = ++speakIdRef.current;
      const cacheKey = text.trim();

      if (useServerSpeech && (selectedVoiceURI === null || selectedVoiceURI === ELEVENLABS_VOICE_URI)) {
        try {
          speakingRef.current = true;
          onSpeakStartRef.current?.();
          setIsSpeaking(true);

          let blob = audioCacheRef.current.get(cacheKey);
          if (!blob) {
            const abortController = new AbortController();
            ttsAbortRef.current = abortController;
            blob = await requestServerSpeechAudio(cacheKey, rate, abortController.signal);
            ttsAbortRef.current = null;
            if (currentSpeakId !== speakIdRef.current) {
              return;
            }
            if (audioCacheRef.current.size >= 10) {
              const oldestKey = audioCacheRef.current.keys().next().value;
              if (oldestKey !== undefined) {
                audioCacheRef.current.delete(oldestKey);
              }
            }
            audioCacheRef.current.set(cacheKey, blob);
          }

          if (currentSpeakId !== speakIdRef.current) {
            return;
          }

          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audio.playbackRate = rate;
          audioRef.current = audio;
          audio.onended = () => {
            URL.revokeObjectURL(url);
            speakingRef.current = false;
            setIsSpeaking(false);
            onSpeakEndRef.current?.();
          };
          audio.onerror = () => {
            URL.revokeObjectURL(url);
            speakingRef.current = false;
            setIsSpeaking(false);
            onSpeakEndRef.current?.();
          };
          await audio.play();
          return;
        } catch {
          if (currentSpeakId !== speakIdRef.current) {
            return;
          }
          // Fall back cleanly to browser Speech Synthesis
          speakingRef.current = false;
          setIsSpeaking(false);
        }
      }

      if (!isSpeechSynthesisSupported()) {
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language;
      utterance.rate = rate;

      const chosenVoice =
        voices.find((v) => v.voiceURI === selectedVoiceURI) ??
        selectPreferredVoice(voices, language);
      if (chosenVoice) {
        utterance.voice = chosenVoice;
      }

      utterance.onstart = () => {
        speakingRef.current = true;
        setIsSpeaking(true);
        onSpeakStartRef.current?.();
      };
      utterance.onend = () => {
        speakingRef.current = false;
        setIsSpeaking(false);
        onSpeakEndRef.current?.();
      };
      utterance.onerror = () => {
        speakingRef.current = false;
        setIsSpeaking(false);
        onSpeakEndRef.current?.();
      };

      // Engage interlock synchronously before speak() so mic cannot capture TTS onset
      speakingRef.current = true;
      setIsSpeaking(true);
      onSpeakStartRef.current?.();
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        speakingRef.current = false;
        setIsSpeaking(false);
        onSpeakEndRef.current?.();
      }
    },
    [isMuted, language, rate, selectedVoiceURI, stop, useServerSpeech, voices]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) {
        stop();
      }
      return next;
    });
  }, [stop]);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    isSupported,
    isSpeaking,
    isMuted,
    rate,
    voices,
    selectedVoiceURI,
    setMuted: (muted: boolean) => {
      setIsMuted(muted);
      if (muted) {
        stop();
      }
    },
    toggleMute,
    setRate,
    setSelectedVoiceURI,
    speak,
    stop,
  };
}
