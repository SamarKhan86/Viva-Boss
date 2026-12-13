export type VivaMode = 'exam' | 'practice';

export type VivaDifficulty = 'easy' | 'medium' | 'hard';

export type VivaLanguage = 'en-US' | 'en-IN' | 'hi-IN';

export type ExamState =
  | 'waiting'
  | 'speaking'
  | 'listening'
  | 'processing'
  | 'evaluating'
  | 'completed'
  | 'error';

export interface VivaConfig {
  topic: string;
  subject: string;
  mode: VivaMode;
  difficulty: VivaDifficulty;
  totalQuestions: number;
  timeLimitSeconds: number;
  language: VivaLanguage;
  useMockApi?: boolean;
  useServerSpeech?: boolean;
}

export interface VivaQuestion {
  id: string;
  index: number;
  text: string;
  difficulty: VivaDifficulty;
  topicTag?: string;
  isSimulated?: boolean;
}

export interface VivaFeedback {
  score?: number;
  summary: string;
  strengths?: string[];
  improvements?: string[];
  isSimulated?: boolean;
}

export interface VivaHistoryItem {
  questionId: string;
  questionIndex: number;
  questionText: string;
  difficulty: VivaDifficulty;
  answerText: string;
  skipped: boolean;
  timestamp: string;
  feedback?: VivaFeedback;
}

export interface StartVivaRequest {
  config: VivaConfig;
}

export interface StartVivaResponse {
  sessionId: string;
  question: VivaQuestion;
  totalQuestions: number;
  timeLimitSeconds: number;
  isSimulated?: boolean;
}

export interface SubmitAnswerRequest {
  sessionId: string;
  questionId: string;
  answerText: string;
  timeSpentSeconds: number;
  mode: VivaMode;
}

export interface SubmitAnswerResponse {
  completed: boolean;
  nextQuestion?: VivaQuestion | null;
  feedback?: VivaFeedback | null;
  isSimulated?: boolean;
}

export interface SkipQuestionRequest {
  sessionId: string;
  questionId: string;
  mode: VivaMode;
}

export interface SkipQuestionResponse {
  completed: boolean;
  nextQuestion?: VivaQuestion | null;
  feedback?: VivaFeedback | null;
  isSimulated?: boolean;
}

export interface FinishVivaRequest {
  sessionId: string;
  reason: 'completed' | 'ended_early' | 'time_expired';
  totalTimeSpentSeconds: number;
}

export interface FinishVivaResponse {
  sessionId: string;
  completed: boolean;
  reportUrl?: string;
  isSimulated?: boolean;
}
