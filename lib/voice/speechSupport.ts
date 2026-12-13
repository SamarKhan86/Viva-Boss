import type { VivaLanguage } from '@/lib/voice/types';
import type {
  BrowserSpeechRecognitionConstructor,
  BrowserSpeechSupport,
  SpeechLanguageOption,
} from './types';

export const SUPPORTED_VIVA_LANGUAGES: SpeechLanguageOption[] = [
  { code: 'en-US', label: 'English (US)', nativeLabel: 'English (US)' },
  { code: 'en-IN', label: 'English (India)', nativeLabel: 'English (India)' },
  { code: 'hi-IN', label: 'Hindi', nativeLabel: 'हिन्दी' },
];

interface SpeechWindow extends Window {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
}

export function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as SpeechWindow;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function isMediaDevicesSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices) &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

export function getBrowserSpeechSupport(): BrowserSpeechSupport {
  return {
    speechRecognition: isSpeechRecognitionSupported(),
    speechSynthesis: isSpeechSynthesisSupported(),
    mediaDevices: isMediaDevicesSupported(),
  };
}

export function selectPreferredVoice(
  voices: SpeechSynthesisVoice[],
  language: VivaLanguage
): SpeechSynthesisVoice | null {
  if (voices.length === 0) {
    return null;
  }

  const normalizedTarget = language.toLowerCase();
  const baseLang = normalizedTarget.split('-')[0];

  const exactMatch = voices.find((voice) => voice.lang.toLowerCase() === normalizedTarget);
  if (exactMatch) {
    return exactMatch;
  }

  const baseMatch = voices.find((voice) => voice.lang.toLowerCase().startsWith(baseLang));
  if (baseMatch) {
    return baseMatch;
  }

  return voices.find((voice) => voice.default) ?? voices[0];
}
