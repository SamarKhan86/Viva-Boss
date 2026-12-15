"use client";

import { ThemeProvider, useTheme } from "next-themes";
import { usePathname } from "next/navigation";
import { MotionConfig, useReducedMotion } from "framer-motion";
import { ReactLenis } from "lenis/react";
import "lenis/dist/lenis.css";
import { Toaster } from "@/components/ui/sonner";
import ClickSpark from "@/components/react-bits/ClickSpark";
import { DirectionalCursor } from "@/components/ui/directional-cursor";

function Fluid({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  // The custom cursor canvas sits outside the fullscreen exam room.
  const inViva = usePathname().replace(/\/$/, "") === "/viva";
  const { resolvedTheme } = useTheme();
  const accent = resolvedTheme === "dark" ? "#a5a3ff" : "#5b4fe0";
  const sparks = (
    <ClickSpark sparkColor={accent} sparkCount={9} sparkRadius={22} duration={450}>
      {children}
      {!reduce && !inViva && <DirectionalCursor color={accent} />}
    </ClickSpark>
  );
  // Inertial smooth scroll, skipped entirely for reduced-motion users.
  return reduce ? sparks : <ReactLenis root options={{ lerp: 0.09, wheelMultiplier: 1 }}>{sparks}</ReactLenis>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute={["class", "data-theme"]} defaultTheme="light" enableSystem>
      {/* reducedMotion="user" makes every Framer Motion animation respect prefers-reduced-motion */}
      <MotionConfig reducedMotion="user">
        <Fluid>{children}</Fluid>
        <Toaster richColors position="bottom-right" />
      </MotionConfig>
    </ThemeProvider>
  );
}
