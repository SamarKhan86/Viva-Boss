'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSpeechRecognitionConstructor,
  isMediaDevicesSupported,
  isSpeechRecognitionSupported,
} from '@/lib/voice/speechSupport';
import type {
  BrowserSpeechRecognition,
  BrowserSpeechRecognitionErrorEvent,
  BrowserSpeechRecognitionEvent,
  MicPermissionState,
  SpeechRecognitionErrorCode,
} from '@/lib/voice/types';
import type { VivaLanguage } from '@/types/exam';

export interface UseSpeechRecognitionOptions {
  language: VivaLanguage;
  onTranscriptChange?: (combinedTranscript: string) => void;
  disabled?: boolean;
}

export interface UseSpeechRecognitionResult {
  isSupported: boolean;
  permissionState: MicPermissionState;
  isListening: boolean;
  interimTranscript: string;
  finalTranscript: string;
  error: SpeechRecognitionErrorCode | null;
  errorMessage: string | null;
  requestPermission: () => Promise<boolean>;
  startListening: (seedText?: string) => Promise<void>;
  stopListening: () => void;
  resetTranscript: (seedText?: string) => void;
  syncManualEdit: (text: string) => void;
}

function mapRecognitionError(code: string): {
  errorCode: SpeechRecognitionErrorCode;
  message: string;
} {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return {
        errorCode: code,
        message: 'Microphone permission was denied. Enable mic access in your browser or type your answer below.',
      };
    case 'no-speech':
      return {
        errorCode: 'no-speech',
        message: 'No speech detected. Check your microphone and try again, or type your answer.',
      };
    case 'audio-capture':
      return {
        errorCode: 'audio-capture',
        message: 'No microphone hardware was detected on this device.',
      };
    case 'network':
      return {
        errorCode: 'network',
        message: 'Speech recognition network error. You can continue typing your answer.',
      };
    case 'aborted':
      return {
        errorCode: 'aborted',
        message: 'Voice capture stopped.',
      };
    default:
      return {
        errorCode: 'unknown',
        message: 'Speech recognition encountered an issue. Please type your answer or retry.',
      };
  }
}

export function useSpeechRecognition({
  language,
  onTranscriptChange,
  disabled = false,
}: UseSpeechRecognitionOptions): UseSpeechRecognitionResult {
  const [isSupported, setIsSupported] = useState(false);
  const [permissionState, setPermissionState] = useState<MicPermissionState>('prompt');
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [error, setError] = useState<SpeechRecognitionErrorCode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const seedTextRef = useRef('');
  const committedTextRef = useRef('');
  const shouldKeepListeningRef = useRef(false);
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const languageRef = useRef(language);
  languageRef.current = language;
  const restartTimerRef = useRef<number | null>(null);
  const restartAttemptsRef = useRef(0);
  const onTranscriptChangeRef = useRef(onTranscriptChange);
  onTranscriptChangeRef.current = onTranscriptChange;

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const supported = isSpeechRecognitionSupported();
    setIsSupported(supported);
    if (!supported) {
      setPermissionState('unsupported');
      return () => {
        active = false;
      };
    }

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      try {
        void navigator.permissions
          .query({ name: 'microphone' as PermissionName })
          .then((status) => {
            if (!active) return;
            if (status.state === 'granted') {
              setPermissionState('granted');
            } else if (status.state === 'denied') {
              setPermissionState('denied');
            }
          })
          .catch(() => {
            // Ignore unsupported PermissionName rejections (e.g., Firefox/Safari)
          });
      } catch {
        // Ignore synchronous permissions.query errors
      }
    }

    return () => {
      active = false;
    };
  }, []);

  const launchRecognition = useCallback(() => {
    const Constructor = getSpeechRecognitionConstructor();
    if (!Constructor) {
      shouldKeepListeningRef.current = false;
      setIsSupported(false);
      setPermissionState('unsupported');
      setError('unsupported');
      setErrorMessage('Voice input is unavailable in this browser. Please type your answer.');
      setIsListening(false);
      return;
    }

    const recognition = new Constructor();
    recognitionRef.current = recognition;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang = languageRef.current;

    recognition.onstart = () => {
      if (recognitionRef.current !== recognition) return;
      setIsListening(true);
      setError(null);
      setErrorMessage(null);
    };

    recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
      if (recognitionRef.current !== recognition) return;
      restartAttemptsRef.current = 0;

      let newFinal = '';
      let newInterim = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) {
          newFinal += `${transcript} `;
        } else {
          newInterim += transcript;
        }
      }

      if (newFinal) {
        committedTextRef.current = [committedTextRef.current, newFinal.trim()]
          .filter(Boolean)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
      }

      const combinedFinal = [seedTextRef.current, committedTextRef.current]
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      const trimmedInterim = newInterim.replace(/\s+/g, ' ').trim();
      const combinedLive = [combinedFinal, trimmedInterim].filter(Boolean).join(' ').trim();

      setFinalTranscript(combinedFinal);
      setInterimTranscript(trimmedInterim);
      onTranscriptChangeRef.current?.(combinedLive);
    };

    recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
      if (recognitionRef.current !== recognition) return;

      if (event.error === 'aborted') {
        if (!shouldKeepListeningRef.current) {
          setIsListening(false);
        }
        return;
      }

      if (event.error === 'no-speech' && shouldKeepListeningRef.current && !disabledRef.current) {
        // Non-fatal silence: let onend transparently restart recognition
        return;
      }

      shouldKeepListeningRef.current = false;
      clearRestartTimer();
      const mapped = mapRecognitionError(event.error);
      if (mapped.errorCode === 'not-allowed' || mapped.errorCode === 'service-not-allowed') {
        setPermissionState('denied');
      }
      setError(mapped.errorCode);
      setErrorMessage(mapped.message);
      setIsListening(false);
      setInterimTranscript('');
    };

    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;

      seedTextRef.current = [seedTextRef.current, committedTextRef.current]
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      committedTextRef.current = '';

      if (shouldKeepListeningRef.current && !disabledRef.current) {
        restartAttemptsRef.current += 1;
        if (restartAttemptsRef.current <= 5) {
          clearRestartTimer();
          restartTimerRef.current = window.setTimeout(() => {
            restartTimerRef.current = null;
            if (shouldKeepListeningRef.current && !disabledRef.current) {
              launchRecognition();
            }
          }, 150);
          return;
        }

        shouldKeepListeningRef.current = false;
        setIsListening(false);
        setInterimTranscript('');
        setError('no-speech');
        setErrorMessage('Microphone paused after extended silence. Click Start Mic to resume.');
        return;
      }

      setIsListening(false);
      setInterimTranscript('');
    };

    try {
      recognition.start();
    } catch {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
      shouldKeepListeningRef.current = false;
      clearRestartTimer();
      setError('unknown');
      setErrorMessage('Could not start microphone recognition. Please retry or type your answer.');
      setIsListening(false);
    }
  }, [clearRestartTimer]);

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;
    clearRestartTimer();
    const instance = recognitionRef.current;
    if (instance) {
      try {
        instance.stop();
      } catch {
        try {
          instance.abort();
        } catch {
          // Ignore stop/abort errors if already stopped
        }
      }
    }
    setIsListening(false);
    setInterimTranscript('');
  }, [clearRestartTimer]);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!isSpeechRecognitionSupported()) {
      setPermissionState('unsupported');
      setError('unsupported');
      setErrorMessage('Speech recognition is not supported in this browser. Use text input below.');
      return false;
    }

    if (!isMediaDevicesSupported()) {
      setPermissionState('granted');
      return true;
    }

    try {
      // Request explicit permission, then immediately release audio tracks so raw audio is never stored.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setPermissionState('granted');
      setError(null);
      setErrorMessage(null);
      return true;
    } catch {
      setPermissionState('denied');
      setError('not-allowed');
      setErrorMessage(
        'Microphone access was denied. Grant permission in browser settings or type your answer.'
      );
      return false;
    }
  }, []);

  const startListening = useCallback(
    async (seedText = '') => {
      if (disabledRef.current) {
        return;
      }

      const Constructor = getSpeechRecognitionConstructor();
      if (!Constructor) {
        setIsSupported(false);
        setPermissionState('unsupported');
        setError('unsupported');
        setErrorMessage('Voice input is unavailable in this browser. Please type your answer.');
        return;
      }

      if (permissionState !== 'granted') {
        const granted = await requestPermission();
        if (!granted || disabledRef.current) {
          return;
        }
      }

      clearRestartTimer();
      if (recognitionRef.current) {
        const prev = recognitionRef.current;
        recognitionRef.current = null;
        try {
          prev.abort();
        } catch {
          // Ignore abort error
        }
      }

      seedTextRef.current = seedText.trim();
      committedTextRef.current = '';
      restartAttemptsRef.current = 0;
      shouldKeepListeningRef.current = true;
      setFinalTranscript(seedTextRef.current);
      setInterimTranscript('');
      setError(null);
      setErrorMessage(null);

      launchRecognition();
    },
    [clearRestartTimer, launchRecognition, permissionState, requestPermission]
  );

  const resetTranscript = useCallback((seedText = '') => {
    seedTextRef.current = seedText.trim();
    committedTextRef.current = '';
    setFinalTranscript(seedTextRef.current);
    setInterimTranscript('');
  }, []);

  const syncManualEdit = useCallback((text: string) => {
    seedTextRef.current = text.trim();
    committedTextRef.current = '';
    setFinalTranscript(seedTextRef.current);
    setInterimTranscript('');
  }, []);

  useEffect(() => {
    if (disabled && isListening) {
      stopListening();
    }
  }, [disabled, isListening, stopListening]);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      clearRestartTimer();
      if (recognitionRef.current) {
        const prev = recognitionRef.current;
        recognitionRef.current = null;
        try {
          prev.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [clearRestartTimer]);

  return {
    isSupported,
    permissionState,
    isListening,
    interimTranscript,
    finalTranscript,
    error,
    errorMessage,
    requestPermission,
    startListening,
    stopListening,
    resetTranscript,
    syncManualEdit,
  };
}
