'use client';

import { buildSimReport, saveSimReport, SIM_PREFIX } from '@/lib/voice/simReport';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  clearSessionSnapshot,
  loadSessionSnapshot,
  saveSessionSnapshot,
} from '@/lib/voice/sessionStorage';
import {
  finishVivaSession,
  sanitizeReportUrl,
  skipVivaQuestion,
  startVivaSession,
  submitVivaAnswer,
  VivaApiError,
} from '@/lib/voice/vivaApi';
import type {
  ExamState,
  FinishVivaRequest,
  VivaConfig,
  VivaFeedback,
  VivaHistoryItem,
  VivaLanguage,
  VivaMode,
  VivaQuestion,
} from '@/types/exam';
import { useSpeechRecognition } from './useSpeechRecognition';
import { useSpeechSynthesis } from './useSpeechSynthesis';

export interface UseVivaSessionResult {
  sessionId: string | null;
  config: VivaConfig;
  examState: ExamState;
  currentQuestion: VivaQuestion | null;
  history: VivaHistoryItem[];
  latestFeedback: VivaFeedback | null;
  answerDraft: string;
  setAnswerDraft: (text: string) => void;
  language: VivaLanguage;
  setLanguage: (lang: VivaLanguage) => void;
  setMode: (mode: VivaMode) => void;
  remainingSeconds: number;
  elapsedSeconds: number;
  isSimulatedMode: boolean;
  isSubmitting: boolean;
  isEnding: boolean;
  networkError: string | null;
  recoveredFromRefresh: boolean;
  speechRecognition: ReturnType<typeof useSpeechRecognition>;
  speechSynthesis: ReturnType<typeof useSpeechSynthesis>;
  startExam: (overrideMock?: boolean) => Promise<void>;
  submitAnswer: () => Promise<void>;
  skipCurrentQuestion: () => Promise<void>;
  endExamEarly: () => void;
  repeatQuestion: () => void;
  retryLastAction: () => Promise<void>;
  switchToSimulatedMode: () => Promise<void>;
}

export function useVivaSession(
  initialConfig: VivaConfig,
  { started = true, exitPending = false } = {}
): UseVivaSessionResult {
  const router = useRouter();
  const [config, setConfig] = useState<VivaConfig>(initialConfig);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [examState, setExamState] = useState<ExamState>('waiting');
  const [currentQuestion, setCurrentQuestion] = useState<VivaQuestion | null>(null);
  const [history, setHistory] = useState<VivaHistoryItem[]>([]);
  // Same entries as history but always with feedback, for the simulated report.
  const reportHistoryRef = useRef<VivaHistoryItem[]>([]);
  const [latestFeedback, setLatestFeedback] = useState<VivaFeedback | null>(null);
  const [answerDraft, setAnswerDraftState] = useState('');
  const [language, setLanguage] = useState<VivaLanguage>(initialConfig.language);
  const [remainingSeconds, setRemainingSeconds] = useState(initialConfig.timeLimitSeconds);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isSimulatedMode, setIsSimulatedMode] = useState(Boolean(initialConfig.useMockApi));
  // The server can grade with a simulated rubric and still owns that session's report.
  const useMockApi = sessionId ? sessionId.startsWith(SIM_PREFIX) : Boolean(config.useMockApi);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [recoveredFromRefresh, setRecoveredFromRefresh] = useState(false);
  const [finishReason, setFinishReason] = useState<FinishVivaRequest['reason'] | null>(null);
  const endingRef = useRef(false);
  const finishStartedRef = useRef(false);

  const submittingRef = useRef(false);
  const questionStartElapsedRef = useRef(0);
  const lastActionRef = useRef<(() => Promise<void>) | null>(null);
  const hasRestoredRef = useRef(false);

  const speechSynthesis = useSpeechSynthesis({
    language,
    useServerSpeech: config.useServerSpeech,
    onSpeakStart: () => {
      setExamState((prev) => (prev === 'completed' || prev === 'error' ? prev : 'speaking'));
    },
    onSpeakEnd: () => {
      setExamState((prev) => (prev === 'speaking' ? 'waiting' : prev));
    },
  });

  const speechRecognition = useSpeechRecognition({
    language,
    disabled: !started || exitPending || !!finishReason || speechSynthesis.isSpeaking || isSubmitting || examState === 'completed',
    onTranscriptChange: (combined) => {
      setAnswerDraftState(combined);
    },
  });

  const stopListening = speechRecognition.stopListening;
  const resetTranscript = speechRecognition.resetTranscript;
  const syncManualEdit = speechRecognition.syncManualEdit;
  const speakText = speechSynthesis.speak;
  const stopSpeaking = speechSynthesis.stop;
  const exitPendingRef = useRef(exitPending);

  useEffect(() => {
    exitPendingRef.current = exitPending;
    if (exitPending) {
      stopListening();
      stopSpeaking();
    }
  }, [exitPending, stopListening, stopSpeaking]);

  const setAnswerDraft = useCallback(
    (text: string) => {
      setAnswerDraftState(text);
      syncManualEdit(text);
    },
    [syncManualEdit]
  );

  // Sync listening state cleanly with examState when mic is active and AI is not speaking
  useEffect(() => {
    if (speechRecognition.isListening && !speechSynthesis.isSpeaking && !isSubmitting) {
      setExamState('listening');
    } else if (!speechRecognition.isListening && examState === 'listening') {
      setExamState('waiting');
    }
  }, [examState, isSubmitting, speechRecognition.isListening, speechSynthesis.isSpeaking]);

  const narrateQuestion = useCallback(
    (questionText: string) => {
      if (exitPendingRef.current) return;
      // Echo-prevention interlock: always stop microphone before narrating
      stopListening();
      void speakText(questionText);
    },
    [speakText, stopListening]
  );

  const setMode = useCallback((nextMode: VivaMode) => {
    setConfig((prev) => (prev.mode === nextMode ? prev : { ...prev, mode: nextMode }));
    if (nextMode === 'exam') {
      setLatestFeedback(null);
    }
  }, []);

  // Restore session after accidental refresh
  useEffect(() => {
    if (hasRestoredRef.current) {
      return;
    }
    hasRestoredRef.current = true;

    const snapshot = loadSessionSnapshot();
    if (
      snapshot &&
      snapshot.examState !== 'completed' &&
      snapshot.currentQuestion &&
      snapshot.remainingSeconds > 0
    ) {
      setSessionId(snapshot.sessionId);
      setConfig(snapshot.config);
      setCurrentQuestion(snapshot.currentQuestion);
      setHistory(snapshot.history);
      reportHistoryRef.current = snapshot.history;
      setRemainingSeconds(snapshot.remainingSeconds);
      setElapsedSeconds(snapshot.elapsedSeconds);
      setIsSimulatedMode(snapshot.isSimulatedMode);
      setLanguage(snapshot.config.language);
      setExamState('waiting');
      setRecoveredFromRefresh(true);
    }
  }, []);

  // Persist active session state (never raw audio)
  useEffect(() => {
    if (!sessionId || !currentQuestion || endingRef.current || examState === 'completed') {
      return;
    }
    saveSessionSnapshot({
      sessionId,
      config,
      examState,
      currentQuestion,
      history,
      remainingSeconds,
      elapsedSeconds,
      isSimulatedMode,
      savedAt: new Date().toISOString(),
    });
  }, [config, currentQuestion, elapsedSeconds, examState, history, isSimulatedMode, remainingSeconds, sessionId]);

  // Lock immediately. A pending start or answer must settle before we finalize its report.
  const requestFinish = useCallback((reason: FinishVivaRequest['reason']) => {
    if (endingRef.current) return;
    endingRef.current = true;
    clearSessionSnapshot();
    stopListening();
    stopSpeaking();
    setNetworkError(null);
    setExamState('processing');
    setFinishReason(reason);
  }, [stopListening, stopSpeaking]);

  useEffect(() => {
    if (!finishReason || isSubmitting || finishStartedRef.current) return;
    finishStartedRef.current = true;
    if (!sessionId) {
      setExamState('completed');
      return;
    }
    const finish = async () => {
      setNetworkError(null);
      setExamState('processing');
      try {
        const result = await finishVivaSession(
          { sessionId, reason: finishReason, totalTimeSpentSeconds: elapsedSeconds },
          useMockApi
        );
        setExamState('completed');
        if (useMockApi) saveSimReport(buildSimReport(sessionId, config, reportHistoryRef.current, elapsedSeconds));
        const reportPath = sanitizeReportUrl(result.reportUrl, sessionId);
        router.push(reportPath);
      } catch (err) {
        const message =
          err instanceof VivaApiError
            ? err.message
            : 'Failed to finalize examination session. Please retry.';
        setNetworkError(message);
        setExamState('error');
      }
    };
    lastActionRef.current = finish;
    void finish();
  }, [config, elapsedSeconds, finishReason, isSubmitting, router, sessionId, useMockApi]);

  const startExam = useCallback(
    async (overrideMock?: boolean) => {
      const useMock = overrideMock ?? useMockApi;
      const runStart = async () => {
        if (endingRef.current || submittingRef.current) return;
        setNetworkError(null);
        setExamState('processing');
        setIsSubmitting(true);
        submittingRef.current = true;

        try {
          const response = await startVivaSession({ config: { ...config, language } }, useMock);
          setSessionId(response.sessionId);
          if (endingRef.current) return;
          setCurrentQuestion(response.question);
          setHistory([]);
          reportHistoryRef.current = [];
          setLatestFeedback(null);
          setAnswerDraftState('');
          resetTranscript('');
          setRemainingSeconds(response.timeLimitSeconds || config.timeLimitSeconds);
          setElapsedSeconds(0);
          questionStartElapsedRef.current = 0;
          setIsSimulatedMode(Boolean(response.isSimulated) || useMock);
          setExamState('waiting');
          narrateQuestion(response.question.text);
        } catch (err) {
          if (endingRef.current) return;
          const message =
            err instanceof VivaApiError
              ? err.message
              : 'Could not start the viva session. Check your connection or switch to Simulated Mode.';
          setNetworkError(message);
          setExamState('error');
        } finally {
          submittingRef.current = false;
          setIsSubmitting(false);
        }
      };

      lastActionRef.current = runStart;
      await runStart();
    },
    [config, useMockApi, language, narrateQuestion, resetTranscript]
  );

  const submitAnswer = useCallback(async () => {
    if (submittingRef.current || !sessionId || !currentQuestion) {
      return;
    }
    const trimmed = answerDraft.trim();
    if (!trimmed) {
      return;
    }

    const runSubmit = async () => {
      if (endingRef.current || submittingRef.current) return;
      submittingRef.current = true;
      setIsSubmitting(true);
      setNetworkError(null);
      speechRecognition.stopListening();
      speechSynthesis.stop();
      setExamState('evaluating');

      const timeSpent = Math.max(1, elapsedSeconds - questionStartElapsedRef.current);

      try {
        const response = await submitVivaAnswer(
          {
            sessionId,
            questionId: currentQuestion.id,
            answerText: trimmed,
            timeSpentSeconds: timeSpent,
            mode: config.mode,
          },
          useMockApi
        );

        if (response.isSimulated) setIsSimulatedMode(true);
        const feedbackForMode = config.mode === 'practice' ? (response.feedback ?? undefined) : undefined;
        setLatestFeedback(feedbackForMode ?? null);

        const entry: VivaHistoryItem = {
            questionId: currentQuestion.id,
            questionIndex: currentQuestion.index,
            questionText: currentQuestion.text,
            difficulty: currentQuestion.difficulty,
            answerText: trimmed,
            skipped: false,
            timestamp: new Date().toISOString(),
            feedback: feedbackForMode,
          };
        reportHistoryRef.current = [...reportHistoryRef.current, { ...entry, feedback: response.feedback ?? undefined }];
        setHistory((prev) => [...prev, entry]);

        setAnswerDraftState('');
        speechRecognition.resetTranscript('');
        questionStartElapsedRef.current = elapsedSeconds;

        if (endingRef.current) return;
        if (response.completed || !response.nextQuestion) {
          requestFinish('completed');
        } else {
          setCurrentQuestion(response.nextQuestion);
          setExamState('waiting');
          narrateQuestion(response.nextQuestion.text);
        }
      } catch (err) {
        if (endingRef.current) return;
        const message =
          err instanceof VivaApiError
            ? err.message
            : 'Network error while submitting answer. Retry or switch to Simulated Mode.';
        setNetworkError(message);
        setExamState('error');
      } finally {
        submittingRef.current = false;
        setIsSubmitting(false);
      }
    };

    lastActionRef.current = runSubmit;
    await runSubmit();
  }, [
    answerDraft,
    requestFinish,
    config.mode,
    currentQuestion,
    elapsedSeconds,
    useMockApi,
    narrateQuestion,
    sessionId,
    speechRecognition,
    speechSynthesis,
  ]);

  const skipCurrentQuestion = useCallback(async () => {
    if (submittingRef.current || !sessionId || !currentQuestion) {
      return;
    }

    const runSkip = async () => {
      if (endingRef.current || submittingRef.current) return;
      submittingRef.current = true;
      setIsSubmitting(true);
      setNetworkError(null);
      speechRecognition.stopListening();
      speechSynthesis.stop();
      setExamState('processing');

      try {
        const response = await skipVivaQuestion(
          {
            sessionId,
            questionId: currentQuestion.id,
            mode: config.mode,
          },
          useMockApi
        );

        if (response.isSimulated) setIsSimulatedMode(true);
        const feedbackForMode = config.mode === 'practice' ? (response.feedback ?? undefined) : undefined;
        setLatestFeedback(feedbackForMode ?? null);

        const entry: VivaHistoryItem = {
            questionId: currentQuestion.id,
            questionIndex: currentQuestion.index,
            questionText: currentQuestion.text,
            difficulty: currentQuestion.difficulty,
            answerText: '',
            skipped: true,
            timestamp: new Date().toISOString(),
            feedback: feedbackForMode,
          };
        reportHistoryRef.current = [...reportHistoryRef.current, { ...entry, feedback: response.feedback ?? undefined }];
        setHistory((prev) => [...prev, entry]);

        setAnswerDraftState('');
        speechRecognition.resetTranscript('');
        questionStartElapsedRef.current = elapsedSeconds;

        if (endingRef.current) return;
        if (response.completed || !response.nextQuestion) {
          requestFinish('completed');
        } else {
          setCurrentQuestion(response.nextQuestion);
          setExamState('waiting');
          narrateQuestion(response.nextQuestion.text);
        }
      } catch (err) {
        if (endingRef.current) return;
        const message =
          err instanceof VivaApiError
            ? err.message
            : 'Network error while skipping question. Please retry.';
        setNetworkError(message);
        setExamState('error');
      } finally {
        submittingRef.current = false;
        setIsSubmitting(false);
      }
    };

    lastActionRef.current = runSkip;
    await runSkip();
  }, [
    requestFinish,
    config.mode,
    currentQuestion,
    elapsedSeconds,
    useMockApi,
    narrateQuestion,
    sessionId,
    speechRecognition,
    speechSynthesis,
  ]);

  const endExamEarly = useCallback(() => requestFinish('ended_early'), [requestFinish]);

  const repeatQuestion = useCallback(() => {
    if (currentQuestion) {
      narrateQuestion(currentQuestion.text);
    }
  }, [currentQuestion, narrateQuestion]);

  const retryLastAction = useCallback(async () => {
    if (lastActionRef.current) {
      await lastActionRef.current();
    }
  }, []);

  const switchToSimulatedMode = useCallback(async () => {
    setIsSimulatedMode(true);
    setNetworkError(null);
    await startExam(true);
  }, [startExam]);

  // Countdown examination timer
  useEffect(() => {
    if (!started || finishReason || !sessionId || !currentQuestion || examState === 'error') {
      return;
    }

    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => {
      window.clearInterval(interval);
    };
  }, [started, currentQuestion, examState, finishReason, sessionId]);

  useEffect(() => {
    if (remainingSeconds === 0 && sessionId) requestFinish('time_expired');
  }, [remainingSeconds, requestFinish, sessionId]);

  // Stop microphone and speech playback when leaving the page or unmounting
  useEffect(() => {
    const handleLeave = () => {
      stopListening();
      stopSpeaking();
    };

    window.addEventListener('pagehide', handleLeave);
    return () => {
      window.removeEventListener('pagehide', handleLeave);
      handleLeave();
    };
  }, [stopListening, stopSpeaking]);

  return {
    sessionId,
    config,
    examState,
    currentQuestion,
    history,
    latestFeedback,
    answerDraft,
    setAnswerDraft,
    language,
    setLanguage,
    setMode,
    remainingSeconds,
    elapsedSeconds,
    isSimulatedMode,
    isSubmitting,
    isEnding: !!finishReason,
    networkError,
    recoveredFromRefresh,
    speechRecognition,
    speechSynthesis,
    startExam,
    submitAnswer,
    skipCurrentQuestion,
    endExamEarly,
    repeatQuestion,
    retryLastAction,
    switchToSimulatedMode,
  };
}
