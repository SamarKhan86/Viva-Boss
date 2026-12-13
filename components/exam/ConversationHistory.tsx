'use client';

import { MessageSquare } from 'lucide-react';
import type { VivaHistoryItem, VivaMode } from '@/types/viva';

export interface ConversationHistoryProps {
  history: VivaHistoryItem[];
  mode: VivaMode;
}

export function ConversationHistory({ history, mode }: ConversationHistoryProps) {
  return (
    <aside
      className="rounded-lg border border-zinc-800 bg-[#18181b] p-4"
      aria-label="Conversation history"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-amber-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Conversation History
          </h2>
        </div>
        <span className="font-mono text-xs text-zinc-500 tabular-nums">{history.length}</span>
      </div>

      {history.length === 0 ? (
        <p className="text-xs text-zinc-500">
          Your answered and skipped questions will appear here as the viva progresses.
        </p>
      ) : (
        <ul className="max-h-80 space-y-3 overflow-y-auto pr-1">
          {history.map((item) => (
            <li
              key={`${item.questionId}-${item.questionIndex}`}
              className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-amber-400">
                  Q{item.questionIndex + 1}
                </span>
                <span className="capitalize text-zinc-400">{item.difficulty}</span>
              </div>
              <p className="mt-1 font-medium text-zinc-200">{item.questionText}</p>
              <p className="mt-2 rounded border border-zinc-800 bg-[#0f0f11] px-2.5 py-1.5 text-zinc-300">
                {item.skipped ? (
                  <span className="italic text-zinc-500">Question skipped</span>
                ) : (
                  item.answerText
                )}
              </p>
              {mode === 'practice' && item.feedback && (
                <p className="mt-1.5 text-[11px] text-emerald-300">{item.feedback.summary}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
