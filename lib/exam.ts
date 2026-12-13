import { randomUUID } from "node:crypto";
import { evaluateLive, firstLiveQuestion } from "@/lib/ai/adapter";
import type { AnswerEvaluation, Question, VivaSession } from "@/types/viva";

const dbmsQuestions = {
  compare: {
    topic: "Join semantics",
    prompt: "How does a LEFT JOIN differ from an INNER JOIN?",
    concepts: [/\b(all|every|keeps?)\b.*\bleft\b/i, /\b(inner|only)\b.*\bmatch/i],
    model: "A LEFT JOIN keeps all left-table rows, using NULL in right-table columns when no row matches. An INNER JOIN returns only matching rows.",
  },
  nulls: {
    topic: "Unmatched rows",
    prompt: "What appears in the right table’s columns when a left row has no match?",
    concepts: [/\bnulls?\b/i],
    model: "The left row remains in the result and its right-table columns contain NULL.",
  },
  count: {
    topic: "Aggregation",
    prompt: "How would you count each customer's orders, including customers with zero orders?",
    concepts: [/\bleft\s+(outer\s+)?join\b/i, /\bcount\b.*\b(order|right)/i, /\bgroup\b/i],
    model: "LEFT JOIN customers to orders, GROUP BY customer ID, and COUNT(orders.id). COUNT ignores NULL, so customers without orders get zero.",
  },
  filter: {
    topic: "Filtering",
    prompt: "Why can filtering a right-table column in WHERE remove the unmatched left rows?",
    concepts: [/\bnull\b/i, /\b(where|filter|predicate)\b/i],
    model: "The right-table value is NULL on unmatched rows, so the WHERE comparison evaluates to unknown and drops them. Put the right-side condition in ON to preserve those left rows.",
  },
  example: {
    topic: "Join examples",
    prompt: "Give a concrete example in which a LEFT JOIN returns more rows than an INNER JOIN.",
    concepts: [/\b(unmatched|without|no|missing)\b/i, /\b(left|customer|student|employee)\b/i],
    model: "A customer with no orders appears once in a customers LEFT JOIN orders query and disappears in the matching INNER JOIN query.",
  },
};
type BankItem = (typeof dbmsQuestions)[keyof typeof dbmsQuestions];

const commonWords = new Set(["about", "after", "before", "could", "should", "their", "there", "these", "those", "which", "while", "would"]);
function keywords(text: string) {
  return [...new Set((text.toLowerCase().match(/[a-z][a-z0-9-]{4,}/g) ?? [])
    .filter((word) => !commonWords.has(word)))].slice(0, 5);
}

function genericQuestions(session: VivaSession, material: string): BankItem[] {
  const topic = session.config.topic;
  const excerpt = material.replace(/\s+/g, " ").trim().slice(0, 320);
  const terms = keywords(excerpt || topic);
  const concepts = terms.map((term) => new RegExp("\\b" + term + "\\b", "i"));
  return [
    {
      topic: "Core concept",
      prompt: excerpt
        ? `In your own words, explain the main idea in this passage: “${excerpt}”`
        : `Explain ${topic} in your own words and say why it matters.`,
      concepts,
      model: excerpt || `Define ${topic}, identify its purpose, and state one condition under which it applies.`,
    },
    {
      topic: "Worked example",
      prompt: `Give one concrete example of ${topic} and explain the outcome step by step.`,
      concepts: [/\b(example|first|given|input)\b/i, /\b(result|output|because|therefore)\b/i],
      model: `Name the inputs, show how ${topic} applies, and explain the resulting output.`,
    },
    {
      topic: "Limitations",
      prompt: `When might ${topic} fail or produce an unexpected outcome? Explain why.`,
      concepts: [/\b(if|when|unless)\b/i, /\b(because|so|therefore)\b/i],
      model: "Name an assumption, explain what happens when it fails, and describe a way to check or mitigate the failure.",
    },
    {
      topic: "Validation",
      prompt: `How would you check whether your result for ${topic} is correct?`,
      concepts: [/\b(test|check|compare)\b/i, /\b(expected|known|edge)\b/i],
      model: "Choose a small input with a known outcome, compare expected and actual results, and test an edge case.",
    },
  ];
}

function demoBank(session: VivaSession, material: string) {
  return /\b(dbms|sql|join)s?\b/i.test(session.config.topic)
    ? Object.values(dbmsQuestions)
    : genericQuestions(session, material);
}

function asQuestion(item: { prompt: string; topic: string }): Question {
  return { id: randomUUID(), topic: item.topic, prompt: item.prompt };
}

export async function firstQuestion(session: VivaSession, material: string) {
  if (session.mode === "ai") {
    try {
      return await firstLiveQuestion(session, material);
    } catch {
      // AI unavailable (no credit, outage, timeout): run this session on the practice rubric.
      session.mode = "simulation";
    }
  }
  return asQuestion(demoBank(session, material)[0]);
}

export async function evaluate(session: VivaSession, question: Question, answer: string, material: string) {
  const needsNext = session.evaluations.length + 1 < session.config.questionCount;
  if (session.mode === "ai") {
    try {
      return await evaluateLive(session, question, answer, material, needsNext);
    } catch {
      session.mode = "simulation";
    }
  }

  const bank = demoBank(session, material);
  const item = bank.find(({ prompt }) => prompt === question.prompt) ?? bank[0];
  const matches = item.concepts.filter((concept) => concept.test(answer)).length;
  const score = item.concepts.length ? Math.round(100 * matches / item.concepts.length) : 0;
  const verdict = score === 100 ? "correct" : score > 0 ? "partial" : "incorrect";
  const evaluation: AnswerEvaluation = {
    questionId: question.id,
    answer,
    verdict,
    scores: { technicalAccuracy: score, conceptualUnderstanding: score, completeness: score, clarity: Math.min(score, 90) },
    feedback: verdict === "correct" ? "You included the expected concepts." : "The practice rubric found a gap. Use the next question to explain the missing concept.",
    modelAnswer: item.model,
    revision: verdict === "correct" ? "" : `Practise explaining ${question.topic.toLowerCase()} aloud using one worked example.`,
  };
  const candidates = item === dbmsQuestions.compare && verdict === "correct"
    ? [dbmsQuestions.count, ...bank]
    : bank;
  const next = candidates.find((candidate) => session.questions.every(({ prompt }) => candidate.prompt !== prompt));
  return { evaluation, next: needsNext && next ? asQuestion(next) : null };
}
