'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isSpeechSynthesisSupported,
  selectPreferredVoice,
} from '@/lib/voice/speechSupport';
import { requestServerSpeechAudio } from '@/lib/voice/vivaApi';
import type { VivaLanguage } from '@/types/viva';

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
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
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
        if (current && available.some((v) => v.voiceURI === current)) {
          return current;
        }
        return selectPreferredVoice(available, language)?.voiceURI ?? null;
      });
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [language]);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (isSpeechSynthesisSupported()) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    onSpeakEndRef.current?.();
  }, []);

  const speak = useCallback(
    async (text: string) => {
      if (!text.trim() || isMuted) {
        return;
      }

      stop();

      if (useServerSpeech) {
        try {
          onSpeakStartRef.current?.();
          setIsSpeaking(true);
          const blob = await requestServerSpeechAudio(text, rate);
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audioRef.current = audio;
          audio.onended = () => {
            URL.revokeObjectURL(url);
            setIsSpeaking(false);
            onSpeakEndRef.current?.();
          };
          audio.onerror = () => {
            URL.revokeObjectURL(url);
            setIsSpeaking(false);
            onSpeakEndRef.current?.();
          };
          await audio.play();
          return;
        } catch {
          // Fall back cleanly to browser Speech Synthesis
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
        setIsSpeaking(true);
        onSpeakStartRef.current?.();
      };
      utterance.onend = () => {
        setIsSpeaking(false);
        onSpeakEndRef.current?.();
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        onSpeakEndRef.current?.();
      };

      window.speechSynthesis.speak(utterance);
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
