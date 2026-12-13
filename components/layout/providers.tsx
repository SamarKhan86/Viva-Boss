"use client";

import { ThemeProvider, useTheme } from "next-themes";
import { MotionConfig, useReducedMotion } from "framer-motion";
import { ReactLenis } from "lenis/react";
import "lenis/dist/lenis.css";
import { Toaster } from "@/components/ui/sonner";
import ClickSpark from "@/components/react-bits/ClickSpark";

function Fluid({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const sparks = (
    <ClickSpark sparkColor={resolvedTheme === "light" ? "#5b4fe0" : "#a5a3ff"} sparkCount={9} sparkRadius={22} duration={450}>
      {children}
    </ClickSpark>
  );
  // Inertial smooth scroll, skipped entirely for reduced-motion users.
  return reduce ? sparks : <ReactLenis root options={{ lerp: 0.09, wheelMultiplier: 1 }}>{sparks}</ReactLenis>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      {/* reducedMotion="user" makes every Framer Motion animation respect prefers-reduced-motion */}
      <MotionConfig reducedMotion="user">
        <Fluid>{children}</Fluid>
        <Toaster richColors position="bottom-right" />
      </MotionConfig>
    </ThemeProvider>
  );
}
