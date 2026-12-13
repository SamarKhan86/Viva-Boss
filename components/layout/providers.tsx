"use client";

import { ThemeProvider } from "next-themes";
import { MotionConfig } from "framer-motion";
import { Toaster } from "@/components/ui/sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      {/* reducedMotion="user" makes every Framer Motion animation respect prefers-reduced-motion */}
      <MotionConfig reducedMotion="user">
        {children}
        <Toaster richColors position="bottom-right" />
      </MotionConfig>
    </ThemeProvider>
  );
}
