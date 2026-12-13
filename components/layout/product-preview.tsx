"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Mic, Timer } from "lucide-react";
import type { Examiner } from "@/types/viva";
import { cn } from "@/lib/utils";

const SCRIPTS: Record<Examiner, { q: string; a: string; f: string }> = {
  friendly: {
    q: "Nice start! In your Banker's algorithm lab, what does a 'safe state' actually mean?",
    a: "There's some order where every process can finish with the available resources.",
    f: "Exactly right. Can you walk me through how you found that order for P1–P5?",
  },
  strict: {
    q: "Define a safe state. Precisely. No examples.",
    a: "A state where a sequence exists so all processes complete.",
    f: "Incomplete. Complete with respect to what? Restate using Need and Available.",
  },
  technical: {
    q: "What is the time complexity of the safety algorithm for n processes and m resource types?",
    a: "O(m · n²), since each pass scans all processes.",
    f: "Correct. Why can't you reduce the outer loop below n iterations in the worst case?",
  },
  adaptive: {
    q: "You answered the last two well, so let's go deeper: is an unsafe state always a deadlock?",
    a: "No, unsafe just means deadlock is possible, not guaranteed.",
    f: "Good. Raising difficulty: construct an unsafe state that never deadlocks.",
  },
};

const EXAMINERS = Object.keys(SCRIPTS) as Examiner[];

export function ProductPreview() {
  const [examiner, setExaminer] = useState<Examiner>("strict");
  const s = SCRIPTS[examiner];

  return (
    <div className="relative rounded-2xl border bg-card p-1 shadow-2xl shadow-primary/10">
      <div className="flex items-center justify-between border-b px-4 py-3 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Operating Systems · Banker&apos;s algorithm</span>
        <span className="flex items-center gap-1"><Timer className="size-3.5" aria-hidden /> 07:42</span>
      </div>

      <div role="tablist" aria-label="Examiner personality" className="flex gap-1 px-4 pt-3">
        {EXAMINERS.map((e) => (
          <button
            key={e}
            role="tab"
            aria-selected={e === examiner}
            onClick={() => setExaminer(e)}
            className={cn(
              "relative rounded-full px-3 py-1 text-xs capitalize transition-colors",
              e === examiner ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {e === examiner && <motion.span layoutId="examiner-pill" className="absolute inset-0 -z-0 rounded-full bg-primary" />}
            <span className="relative">{e}</span>
          </button>
        ))}
      </div>

      <div className="min-h-64 space-y-3 p-4" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.div
            key={examiner}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="space-y-3"
          >
            <Bubble who="Examiner">{s.q}</Bubble>
            <Bubble who="You" me>{s.a}</Bubble>
            <Bubble who="Examiner">{s.f}</Bubble>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex items-center gap-3 border-t px-4 py-3">
        <span className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground">
          <Mic className="size-4" aria-hidden />
        </span>
        <div className="flex h-6 flex-1 items-center gap-0.5" aria-hidden>
          {Array.from({ length: 36 }).map((_, i) => (
            <motion.span
              key={i}
              className="w-1 rounded-full bg-primary/40"
              animate={{ height: [4, 6 + ((i * 7) % 16), 4] }}
              transition={{ duration: 1.2, repeat: Infinity, delay: (i % 9) * 0.08 }}
            />
          ))}
        </div>
        <span className="text-xs text-muted-foreground">Listening…</span>
      </div>
    </div>
  );
}

function Bubble({ who, me, children }: { who: string; me?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1", me && "items-end")}>
      <span className="text-[11px] uppercase tracking-wider text-muted-foreground">{who}</span>
      <p className={cn("max-w-[85%] rounded-2xl px-3.5 py-2 text-sm", me ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground")}>
        {children}
      </p>
    </div>
  );
}
