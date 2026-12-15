'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';

export interface ConnectionErrorBannerProps {
  message: string;
  onRetry: () => void;
  onUseSimulated: () => void;
}

export function ConnectionErrorBanner({
  message,
  onRetry,
  onUseSimulated,
}: ConnectionErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200"
    >
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
        <span>{message}</span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-md border border-red-400/40 bg-zinc-900 px-3 py-1.5 font-medium text-zinc-100 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-amber-500"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Retry</span>
        </button>
        <button
          type="button"
          onClick={onUseSimulated}
          className="rounded-md bg-amber-500 px-3 py-1.5 font-semibold text-zinc-950 hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-amber-500"
        >
          Start new simulated viva
        </button>
      </div>
    </div>
  );
}
