import type { VivaLanguage } from '@/types/exam';
import type {
  BrowserSpeechRecognitionConstructor,
  BrowserSpeechSupport,
  SpeechLanguageOption,
} from './types';

export const SUPPORTED_VIVA_LANGUAGES: SpeechLanguageOption[] = [
  { code: 'en-IN', label: 'English (India)', nativeLabel: 'English (India)' },
  { code: 'en-US', label: 'English (US)', nativeLabel: 'English (US)' },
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

function scoreVoice(voice: SpeechSynthesisVoice, language: VivaLanguage): number {
  const normalizedTarget = language.toLowerCase();
  const baseLang = normalizedTarget.split('-')[0];
  const voiceLang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();

  let score = 0;

  if (voiceLang === normalizedTarget) {
    score += 100;
  } else if (voiceLang.startsWith(baseLang)) {
    score += 50;
  }

  if (name.includes('natural')) score += 40;
  if (name.includes('online')) score += 30;
  if (name.includes('google')) score += 25;
  if (/(neural|wavenet|studio|enhanced|premium|siri)/i.test(name)) score += 20;
  if (!voice.localService) score += 10;
  if (/microsoft (david|zira|mark|hazel|george)/i.test(name)) score -= 20;
  if (voice.default) score += 5;

  return score;
}

export function selectPreferredVoice(
  voices: SpeechSynthesisVoice[],
  language: VivaLanguage
): SpeechSynthesisVoice | null {
  if (voices.length === 0) {
    return null;
  }

  let bestVoice = voices[0];
  let bestScore = scoreVoice(bestVoice, language);

  for (let i = 1; i < voices.length; i += 1) {
    const candidateScore = scoreVoice(voices[i], language);
    if (candidateScore > bestScore) {
      bestVoice = voices[i];
      bestScore = candidateScore;
    }
  }

  return bestVoice;
}
