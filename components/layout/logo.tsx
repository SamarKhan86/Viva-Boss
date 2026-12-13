import Link from "next/link";
import { cn } from "@/lib/utils";

/** Mark: an outlined tile holding a speech bubble, the examiner's voice. Same tile language as our other sites. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-6 shrink-0", className)}>
      <rect x="0.5" y="0.5" width="23" height="23" rx="6" className="fill-none stroke-primary" />
      <path d="M6 7.5A1.5 1.5 0 0 1 7.5 6h9A1.5 1.5 0 0 1 18 7.5v6a1.5 1.5 0 0 1-1.5 1.5H10l-4 3z" className="fill-primary" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="Viva Boss home"
      className={cn(
        "inline-flex w-fit items-center gap-[9px] rounded-md font-heading text-[1.4rem] leading-none tracking-[-0.055em]",
        className,
      )}
    >
      <LogoMark />
      <span>
        <strong className="font-bold text-foreground">viva</strong>
        <span className="font-medium text-primary">boss</span>
      </span>
    </Link>
  );
}
