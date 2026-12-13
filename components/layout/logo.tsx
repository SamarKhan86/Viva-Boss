import Link from "next/link";
import { cn } from "@/lib/utils";

/** Mark: a speech bubble whose tail is a crown point — the examiner who talks back. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8", className)}>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <path
        d="M8 11.5 11.5 15 16 9l4.5 6L24 11.5V20a2 2 0 0 1-2 2h-8l-4 3.5V22a2 2 0 0 1-2-2z"
        className="fill-primary-foreground"
      />
      <circle cx="16" cy="18" r="1.6" className="fill-primary" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2 rounded-md font-heading text-xl tracking-tight", className)}>
      <LogoMark />
      <span>
        Viva<span className="text-primary">Boss</span>
      </span>
    </Link>
  );
}
