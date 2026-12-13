"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, BrainCircuit, FileUp, Gauge, Languages, Mic, UserRoundCog } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ProductPreview } from "@/components/layout/product-preview";
import { Spotlight } from "@/components/ui/spotlight";
import { useTheme } from "next-themes";
import Aurora from "@/components/react-bits/Aurora";
import BlurText from "@/components/react-bits/BlurText";
import ShinyText from "@/components/react-bits/ShinyText";
import Magnet from "@/components/react-bits/Magnet";
import { cn } from "@/lib/utils";

const FEATURES = [
  { icon: FileUp, title: "From your own lab", body: "Upload the lab manual, your code or pasted notes. Questions come from what you actually did." },
  { icon: Mic, title: "Speak, don't type", body: "Answer out loud like the real thing, or switch to text when you're in a quiet library." },
  { icon: UserRoundCog, title: "Four examiners", body: "Friendly, Strict, Technical or Adaptive. Rehearse against the one you dread most." },
  { icon: Gauge, title: "Adaptive difficulty", body: "Nail an answer and the next one goes deeper. Stumble and it rebuilds the basics." },
  { icon: BrainCircuit, title: "Knows your weak spots", body: "Every session feeds a map of shaky topics and a revision plan you can act on tonight." },
  { icon: Languages, title: "Your language", body: "Practise in English, Hindi and more, with the same rigour." },
];

const STEPS = [
  { n: "01", title: "Pick a topic", body: "Name the experiment or drop in your material." },
  { n: "02", title: "Choose your examiner", body: "Set difficulty, duration and personality." },
  { n: "03", title: "Face the viva", body: "Answer follow-ups that react to what you said." },
  { n: "04", title: "Review and revise", body: "See your score, gaps and what to study next." },
];

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" as const } },
};

export default function Landing() {
  const { resolvedTheme } = useTheme();
  const light = resolvedTheme === "light";
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] opacity-70 [mask-image:linear-gradient(to_bottom,black_40%,transparent)]" aria-hidden>
          <Aurora colorStops={["#5b4fe0", "#f4b740", "#7c6cff"]} amplitude={1.1} blend={0.55} speed={0.6} lightMode={light} />
        </div>
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-16 lg:grid-cols-[1.1fr_1fr] lg:pt-24">
          <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.08 } } }}>
            <motion.p variants={fadeUp} className="mb-4 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-chart-3" />
              <ShinyText text="Mock vivas for engineering labs" color={light ? "#6b6880" : "#a3a1b8"} shineColor={light ? "#1c1840" : "#ffffff"} speed={3} />
            </motion.p>
            <h1 className="font-heading text-5xl leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
              <BlurText text="Walk into your viva" trigger="load" delay={70} className="mr-[0.25em]" />
              <BlurText text="already" trigger="load" delay={70} className="mr-[0.25em] italic text-primary" />
              <BlurText text="having sat it." trigger="load" delay={70} />
            </h1>
            <motion.p variants={fadeUp} className="mt-5 max-w-xl text-lg text-muted-foreground">
              Viva Boss turns one lab topic into a full oral examination: an AI examiner that listens, follows up, and tells you exactly where you&apos;d lose marks.
            </motion.p>
            <motion.div variants={fadeUp} className="mt-8 flex flex-wrap gap-3">
              <Magnet padding={60} magnetStrength={3}>
                <Link href="/setup/" className={cn(buttonVariants({ size: "lg" }), "group h-11 px-5 text-base")}>
                  Start viva <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Magnet>
              <Link href="/dashboard/" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5 text-base")}>
                View dashboard
              </Link>
            </motion.div>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }}>
            <ProductPreview />
            <p className="mt-3 text-center text-xs text-muted-foreground">Try it: switch examiner personalities above.</p>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="font-heading text-4xl tracking-tight">An examiner that actually listens</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">Not a quiz bank. Every question depends on your last answer.</p>
        <motion.div
          className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          variants={{ show: { transition: { staggerChildren: 0.06 } } }}
        >
          {FEATURES.map((f) => (
            <motion.div key={f.title} variants={fadeUp} className="h-full">
              <Spotlight className="h-full">
                <f.icon className="size-5 text-primary" aria-hidden />
                <h3 className="mt-3 font-medium">{f.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
              </Spotlight>
            </motion.div>
          ))}
        </motion.div>
      </section>

      <section className="border-y bg-muted/50">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <h2 className="font-heading text-4xl tracking-tight">Four steps, about fifteen minutes</h2>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.n} className="border-t-2 border-primary pt-4">
                <span className="font-mono text-sm text-primary">{s.n}</span>
                <h3 className="mt-1 font-medium">{s.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-24 text-center">
        <h2 className="font-heading text-5xl tracking-tight">
          <BlurText text="Your viva is coming either way." delay={60} className="justify-center" />
        </h2>
        <p className="mt-3 text-muted-foreground">Make this the second time you&apos;ve answered those questions.</p>
        <div className="mt-8">
          <Magnet padding={70} magnetStrength={3}>
            <Link href="/setup/" className={cn(buttonVariants({ size: "lg" }), "h-11 px-6 text-base")}>
              Start a mock viva <ArrowRight />
            </Link>
          </Magnet>
        </div>
      </section>
    </>
  );
}
