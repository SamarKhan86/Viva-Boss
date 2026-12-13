import type { ExamState, VivaConfig, VivaHistoryItem, VivaLanguage, VivaQuestion } from '@/types/exam';

export type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';

export type SpeechRecognitionErrorCode =
  | 'not-allowed'
  | 'no-speech'
  | 'audio-capture'
  | 'network'
  | 'service-not-allowed'
  | 'aborted'
  | 'unsupported'
  | 'unknown';

export interface SpeechLanguageOption {
  code: VivaLanguage;
  label: string;
  nativeLabel: string;
}

export interface BrowserSpeechSupport {
  speechRecognition: boolean;
  speechSynthesis: boolean;
  mediaDevices: boolean;
}

export interface VivaSessionSnapshot {
  sessionId: string;
  config: VivaConfig;
  examState: ExamState;
  currentQuestion: VivaQuestion | null;
  history: VivaHistoryItem[];
  remainingSeconds: number;
  elapsedSeconds: number;
  isSimulatedMode: boolean;
  savedAt: string;
}

export interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

export interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

export interface BrowserSpeechRecognitionResultList {
  length: number;
  [index: number]: BrowserSpeechRecognitionResult;
}

export interface BrowserSpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: BrowserSpeechRecognitionResultList;
}

export interface BrowserSpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

export interface BrowserSpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: ((this: BrowserSpeechRecognition, ev: Event) => void) | null;
  onend: ((this: BrowserSpeechRecognition, ev: Event) => void) | null;
  onerror: ((this: BrowserSpeechRecognition, ev: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onresult: ((this: BrowserSpeechRecognition, ev: BrowserSpeechRecognitionEvent) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;
export type { VivaLanguage } from "@/types/exam";
