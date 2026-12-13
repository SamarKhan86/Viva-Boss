"use client";

import { useTheme } from "next-themes";
import SpotlightCard, { type SpotlightCardProps } from "@/components/react-bits/SpotlightCard";
import { cn } from "@/lib/utils";

/** React Bits SpotlightCard themed to the app's tokens. */
export function Spotlight({ className, style, ...props }: SpotlightCardProps) {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme !== "light";
  return (
    <SpotlightCard
      theme={dark ? "dark" : "light"}
      spotlightColor={dark ? "#a5a3ff" : "#5b4fe0"}
      className={cn("rounded-xl p-5", className)}
      style={{ "--spotlight-card-surface": "var(--card)", "--spotlight-card-border": "var(--border)", ...style } as React.CSSProperties}
      {...props}
    />
  );
}
