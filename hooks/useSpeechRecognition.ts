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
import type { VivaLanguage } from '@/lib/voice/types';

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
  const onTranscriptChangeRef = useRef(onTranscriptChange);
  useEffect(() => { onTranscriptChangeRef.current = onTranscriptChange; }, [onTranscriptChange]);

  useEffect(() => {
    // Browser support is determined after hydration.
    const supported = isSpeechRecognitionSupported();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsSupported(supported);
    if (!supported) {
      setPermissionState('unsupported');
    }
  }, []);

  const stopListening = useCallback(() => {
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
  }, []);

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
      if (disabled) {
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
        if (!granted) {
          return;
        }
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore abort error
        }
      }

      seedTextRef.current = seedText.trim();
      committedTextRef.current = '';
      setFinalTranscript(seedTextRef.current);
      setInterimTranscript('');
      setError(null);
      setErrorMessage(null);

      const recognition = new Constructor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = language;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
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
          committedTextRef.current = `${committedTextRef.current} ${newFinal}`.trim();
        }

        const combinedFinal = [seedTextRef.current, committedTextRef.current]
          .filter(Boolean)
          .join(' ')
          .trim();
        const combinedLive = [combinedFinal, newInterim.trim()].filter(Boolean).join(' ').trim();

        setFinalTranscript(combinedFinal);
        setInterimTranscript(newInterim.trim());
        onTranscriptChangeRef.current?.(combinedLive);
      };

      recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
        if (event.error === 'aborted') {
          setIsListening(false);
          return;
        }
        const mapped = mapRecognitionError(event.error);
        if (mapped.errorCode === 'not-allowed' || mapped.errorCode === 'service-not-allowed') {
          setPermissionState('denied');
        }
        setError(mapped.errorCode);
        setErrorMessage(mapped.message);
        setIsListening(false);
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
        setInterimTranscript('');
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        setError('unknown');
        setErrorMessage('Could not start microphone recognition. Please retry or type your answer.');
        setIsListening(false);
      }
    },
    [disabled, language, permissionState, requestPermission]
  );

  const resetTranscript = useCallback((seedText = '') => {
    seedTextRef.current = seedText.trim();
    committedTextRef.current = '';
    setFinalTranscript(seedTextRef.current);
    setInterimTranscript('');
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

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
  };
}
