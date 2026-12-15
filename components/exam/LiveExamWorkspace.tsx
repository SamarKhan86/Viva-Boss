'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useVivaSession } from '@/hooks/useVivaSession';
import type { VivaConfig } from '@/types/exam';
import { AnswerComposer } from './AnswerComposer';
import { ConnectionErrorBanner } from './ConnectionErrorBanner';
import { ConversationHistory } from './ConversationHistory';
import { EndExamModal } from './EndExamModal';
import { ExamHeader } from './ExamHeader';
import { ExaminerAvatar } from './ExaminerAvatar';
import { QuestionStage } from './QuestionStage';

export interface LiveExamWorkspaceProps {
  initialConfig: VivaConfig;
}

export function LiveExamWorkspace({ initialConfig }: LiveExamWorkspaceProps) {
  const viva = useVivaSession(initialConfig);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hasAutoStartedRef = useRef(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isEndModalOpen, setIsEndModalOpen] = useState(false);

  useEffect(() => {
    if (hasAutoStartedRef.current) {
      return;
    }
    hasAutoStartedRef.current = true;
    if (!viva.sessionId && !viva.recoveredFromRefresh) {
      void viva.startExam();
    }
  }, [viva]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        const target = containerRef.current ?? document.documentElement;
        await target.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen errors if blocked by browser policy
    }
  }, []);

  const handleToggleListening = useCallback(() => {
    if (viva.speechRecognition.isListening) {
      viva.speechRecognition.stopListening();
    } else {
      void viva.speechRecognition.startListening(viva.answerDraft);
    }
  }, [viva.answerDraft, viva.speechRecognition]);

  const currentQuestionNumber = viva.currentQuestion
    ? viva.currentQuestion.index + 1
    : Math.min(viva.history.length + 1, viva.config.totalQuestions);

  return (
    <div
      ref={containerRef}
      className="min-h-screen bg-[#0f0f11] px-4 py-5 text-[#f4f4f5] sm:px-6"
    >
      <div className="mx-auto max-w-5xl space-y-4">
        <ExamHeader
          subject={viva.config.subject}
          topic={viva.config.topic}
          mode={viva.config.mode}
          onModeChange={viva.setMode}
          currentQuestionNumber={currentQuestionNumber}
          totalQuestions={viva.config.totalQuestions}
          difficulty={viva.currentQuestion?.difficulty ?? viva.config.difficulty}
          remainingSeconds={viva.remainingSeconds}
          isSimulatedMode={viva.isSimulatedMode}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => void toggleFullscreen()}
          onRequestEndExam={() => setIsEndModalOpen(true)}
        />

        {viva.recoveredFromRefresh && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            Session recovered after page refresh. Your progress and timer have been restored.
          </div>
        )}

        {viva.networkError && (
          <ConnectionErrorBanner
            message={viva.networkError}
            onRetry={() => void viva.retryLastAction()}
            onUseSimulated={() => void viva.switchToSimulatedMode()}
          />
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <main className="space-y-4 lg:col-span-2">
            <ExaminerAvatar state={viva.examState} />

            {viva.currentQuestion ? (
              <QuestionStage
                question={viva.currentQuestion}
                mode={viva.config.mode}
                latestFeedback={viva.latestFeedback}
                narrator={{
                  isSupported: viva.speechSynthesis.isSupported,
                  hasServerSpeech: Boolean(viva.config.useServerSpeech),
                  isSpeaking: viva.speechSynthesis.isSpeaking,
                  isMuted: viva.speechSynthesis.isMuted,
                  rate: viva.speechSynthesis.rate,
                  voices: viva.speechSynthesis.voices,
                  selectedVoiceURI: viva.speechSynthesis.selectedVoiceURI,
                  onReplay: viva.repeatQuestion,
                  onToggleMute: viva.speechSynthesis.toggleMute,
                  onRateChange: viva.speechSynthesis.setRate,
                  onVoiceChange: viva.speechSynthesis.setSelectedVoiceURI,
                }}
              />
            ) : (
              <div className="rounded-lg border border-zinc-800 bg-[#18181b] p-6 text-sm text-zinc-400">
                {viva.networkError ? "Your viva hasn’t started yet." : "Preparing your examination session…"}
              </div>
            )}

            <AnswerComposer
              answerDraft={viva.answerDraft}
              onAnswerChange={viva.setAnswerDraft}
              onSubmit={() => void viva.submitAnswer()}
              onSkip={() => void viva.skipCurrentQuestion()}
              isSubmitting={viva.isSubmitting}
              isDisabled={!viva.currentQuestion || viva.examState === 'completed'}
              speech={{
                isSupported: viva.speechRecognition.isSupported,
                permissionState: viva.speechRecognition.permissionState,
                isListening: viva.speechRecognition.isListening,
                isDisabledBySpeaker: viva.speechSynthesis.isSpeaking,
                interimTranscript: viva.speechRecognition.interimTranscript,
                errorMessage: viva.speechRecognition.errorMessage,
                language: viva.language,
                onLanguageChange: viva.setLanguage,
                onRequestPermission: viva.speechRecognition.requestPermission,
                onToggleListening: handleToggleListening,
              }}
            />
          </main>

          <div className="lg:col-span-1">
            <ConversationHistory history={viva.history} mode={viva.config.mode} />
          </div>
        </div>
      </div>

      <EndExamModal
        isOpen={isEndModalOpen}
        onCancel={() => setIsEndModalOpen(false)}
        onConfirm={() => {
          setIsEndModalOpen(false);
          void viva.endExamEarly();
        }}
      />
    </div>
  );
}
