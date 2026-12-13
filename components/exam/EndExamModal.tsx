'use client';

import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

export interface EndExamModalProps {
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function EndExamModal({ isOpen, onCancel, onConfirm }: EndExamModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="end-exam-title"
    >
      <div className="w-full max-w-md rounded-lg border border-zinc-800 bg-[#18181b] p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-md border border-red-500/30 bg-red-500/10 p-2 text-red-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 id="end-exam-title" className="text-base font-semibold text-zinc-100">
              End Examination Early?
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Your examination is still in progress. Ending now will stop the microphone and submit
              your completed responses to the performance report.
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-amber-500"
          >
            Continue Exam
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-md bg-red-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-400 focus-visible:outline-2 focus-visible:outline-amber-500"
          >
            End &amp; View Report
          </button>
        </div>
      </div>
    </div>
  );
}
