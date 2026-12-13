'use client';

import { motion, useReducedMotion } from 'framer-motion';

export interface VoiceWaveformProps {
  mode: 'speaking' | 'listening' | 'idle';
  className?: string;
}

const BAR_HEIGHTS = [0.35, 0.75, 1, 0.65, 0.9, 0.45, 0.8];

export function VoiceWaveform({ mode, className = '' }: VoiceWaveformProps) {
  const prefersReducedMotion = useReducedMotion();
  const isActive = mode === 'speaking' || mode === 'listening';

  const barColor =
    mode === 'listening'
      ? 'bg-emerald-400'
      : mode === 'speaking'
        ? 'bg-amber-400'
        : 'bg-zinc-600';

  return (
    <div
      className={`flex h-6 items-center gap-1 ${className}`}
      aria-hidden="true"
      data-testid="voice-waveform"
      data-mode={mode}
    >
      {BAR_HEIGHTS.map((peak, index) => (
        <motion.span
          key={index}
          className={`w-1 rounded-full ${barColor}`}
          initial={false}
          animate={
            isActive && !prefersReducedMotion
              ? {
                  height: ['25%', `${Math.round(peak * 100)}%`, '30%'],
                }
              : {
                  height: isActive ? `${Math.round(peak * 70)}%` : '25%',
                }
          }
          transition={
            isActive && !prefersReducedMotion
              ? {
                  duration: 0.75 + (index % 3) * 0.15,
                  repeat: Infinity,
                  repeatType: 'reverse',
                  ease: 'easeInOut',
                  delay: index * 0.06,
                }
              : { duration: 0.2 }
          }
        />
      ))}
    </div>
  );
}
