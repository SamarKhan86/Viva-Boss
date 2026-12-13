"use client";

// PLACEHOLDER: owned by Person 3 (live examination module). Replace this file entirely.
// It only proves the handoff: the setup page stores a VivaConfig in sessionStorage under VIVA_CONFIG_KEY.
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Construction } from "lucide-react";
import { loadVivaConfig } from "@/lib/api";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";

export default function VivaPlaceholder() {
  const raw = useSyncExternalStore(
    () => () => {},
    () => JSON.stringify(loadVivaConfig()),
    () => "null",
  );
  const config = JSON.parse(raw);

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-16">
      <EmptyState
        icon={Construction}
        title="Live examination module coming soon"
        description="This screen belongs to Person 3's module. The configuration below is what it will receive."
        action={<Link href="/setup/" className={buttonVariants({ variant: "outline" })}>Back to setup</Link>}
      />
      <pre className="overflow-auto rounded-xl border bg-muted p-4 font-mono text-xs">{JSON.stringify(config, null, 2)}</pre>
    </div>
  );
}
