import type {
  FinishVivaRequest,
  FinishVivaResponse,
  SkipQuestionRequest,
  SkipQuestionResponse,
  StartVivaRequest,
  StartVivaResponse,
  SubmitAnswerRequest,
  SubmitAnswerResponse,
  VivaConfig,
  VivaDifficulty,
  VivaFeedback,
  VivaQuestion,
} from '@/types/exam';

interface MockSessionRecord {
  sessionId: string;
  config: VivaConfig;
  questions: VivaQuestion[];
  currentIndex: number;
}

const mockSessions = new Map<string, MockSessionRecord>();

const DIFFICULTY_LADDER: VivaDifficulty[] = ['easy', 'medium', 'hard'];

function getAdaptiveDifficulty(
  baseDifficulty: VivaDifficulty,
  questionIndex: number,
  answerLength?: number
): VivaDifficulty {
  const baseRank = DIFFICULTY_LADDER.indexOf(baseDifficulty);
  if (answerLength !== undefined && answerLength > 120) {
    return DIFFICULTY_LADDER[Math.min(2, Math.max(baseRank, questionIndex > 1 ? 2 : 1))];
  }
  if (questionIndex === 0) {
    return baseDifficulty;
  }
  const steppedRank = Math.min(2, baseRank + (questionIndex >= 2 ? 1 : 0));
  return DIFFICULTY_LADDER[steppedRank];
}

function buildQuestionPool(config: VivaConfig): VivaQuestion[] {
  const subject = config.subject || 'Computer Science';
  const topic = config.topic || 'Core Lab Concepts';
  const isHindi = config.language === 'hi-IN';

  const templates: Array<{ text: string; tag: string }> = isHindi
    ? [
        {
          text: `${topic} (${subject}) का मूल सिद्धांत क्या है और इसे व्यावहारिक रूप से कैसे लागू किया जाता है?`,
          tag: 'Fundamentals',
        },
        {
          text: `${topic} में सबसे सामान्य प्रदर्शन या विश्वसनीयता की चुनौती क्या है, और आप इसे कैसे हल करेंगे?`,
          tag: 'Problem Solving',
        },
        {
          text: `${topic} के लिए वैकल्पिक दृष्टिकोणों की तुलना करें और मुख्य trade-offs स्पष्ट करें।`,
          tag: 'Trade-offs',
        },
        {
          text: `यदि सिस्टम पर उच्च लोड या edge-case इनपुट आए, तो ${topic} का व्यवहार कैसे बदलेगा?`,
          tag: 'Edge Cases',
        },
        {
          text: `${topic} से जुड़े अपने प्रयोग में आपने परिणामों का सत्यापन (verification) कैसे किया?`,
          tag: 'Verification',
        },
      ]
    : [
        {
          text: `Explain the core principle behind ${topic} in ${subject} and why it matters in practice.`,
          tag: 'Fundamentals',
        },
        {
          text: `Walk me through a concrete failure mode or bottleneck in ${topic}, and how you prevent or recover from it.`,
          tag: 'Failure Modes',
        },
        {
          text: `Compare two competing approaches or mechanisms within ${topic}. What trade-offs guide your choice?`,
          tag: 'Trade-offs',
        },
        {
          text: `How does ${topic} behave under scale, concurrency, or boundary conditions?`,
          tag: 'Edge Cases',
        },
        {
          text: `In a lab implementation of ${topic}, what metrics or invariants would you test to prove correctness?`,
          tag: 'Verification',
        },
      ];

  const count = Math.max(1, Math.min(10, config.totalQuestions || 5));
  return Array.from({ length: count }, (_, idx) => {
    const template = templates[idx % templates.length];
    return {
      id: `sim-q-${idx + 1}`,
      index: idx,
      text: template.text,
      difficulty: getAdaptiveDifficulty(config.difficulty, idx),
      topicTag: template.tag,
      isSimulated: true,
    };
  });
}

function buildSimulatedPracticeFeedback(answerText: string, skipped: boolean): VivaFeedback {
  if (skipped || !answerText.trim()) {
    return {
      score: 0,
      summary: '[Simulated] Question skipped. Review the core mechanism before the next attempt.',
      improvements: ['Attempt at least a high-level definition even when unsure of details.'],
      isSimulated: true,
    };
  }

  const wordCount = answerText.trim().split(/\s+/).length;
  const score = Math.min(9, Math.max(4, Math.round(4 + Math.min(5, wordCount / 8))));
  return {
    score,
    summary:
      wordCount >= 18
        ? '[Simulated] Clear explanation covering key reasoning steps.'
        : '[Simulated] Brief response—expand with concrete examples or trade-offs.',
    strengths: wordCount >= 12 ? ['Structured explanation'] : ['Concise framing'],
    improvements: wordCount < 20 ? ['Include concrete boundary conditions or complexity trade-offs.'] : [],
    isSimulated: true,
  };
}

export async function mockStartViva(request: StartVivaRequest): Promise<StartVivaResponse> {
  const sessionId = `sim-session-${Date.now().toString(36)}`;
  const questions = buildQuestionPool(request.config);
  mockSessions.set(sessionId, {
    sessionId,
    config: request.config,
    questions,
    currentIndex: 0,
  });

  return {
    sessionId,
    question: questions[0],
    totalQuestions: questions.length,
    timeLimitSeconds: request.config.timeLimitSeconds,
    isSimulated: true,
  };
}

export async function mockSubmitAnswer(request: SubmitAnswerRequest): Promise<SubmitAnswerResponse> {
  const session = mockSessions.get(request.sessionId);
  const nextIndex = (session?.currentIndex ?? 0) + 1;

  if (session) {
    session.currentIndex = nextIndex;
  }

  const total = session?.questions.length ?? 5;
  const completed = nextIndex >= total;
  let nextQuestion: VivaQuestion | null = null;

  if (!completed && session) {
    const base = session.questions[nextIndex];
    nextQuestion = {
      ...base,
      difficulty: getAdaptiveDifficulty(session.config.difficulty, nextIndex, request.answerText.length),
      isSimulated: true,
    };
  }

  // Strictly only return immediate feedback in practice mode; never reveal answers in exam mode.
  const feedback =
    request.mode === 'practice'
      ? buildSimulatedPracticeFeedback(request.answerText, false)
      : null;

  return {
    completed,
    nextQuestion,
    feedback,
    isSimulated: true,
  };
}

export async function mockSkipQuestion(request: SkipQuestionRequest): Promise<SkipQuestionResponse> {
  const session = mockSessions.get(request.sessionId);
  const nextIndex = (session?.currentIndex ?? 0) + 1;

  if (session) {
    session.currentIndex = nextIndex;
  }

  const total = session?.questions.length ?? 5;
  const completed = nextIndex >= total;
  const nextQuestion = !completed && session ? session.questions[nextIndex] : null;

  const feedback =
    request.mode === 'practice'
      ? buildSimulatedPracticeFeedback('', true)
      : null;

  return {
    completed,
    nextQuestion,
    feedback,
    isSimulated: true,
  };
}

export async function mockFinishViva(request: FinishVivaRequest): Promise<FinishVivaResponse> {
  mockSessions.delete(request.sessionId);
  return {
    sessionId: request.sessionId,
    completed: true,
    reportUrl: `/report/${encodeURIComponent(request.sessionId)}`,
    isSimulated: true,
  };
}
