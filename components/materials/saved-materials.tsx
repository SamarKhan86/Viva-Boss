"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useDashboard } from "@/hooks/useDashboard";

export function SavedMaterials() {
  const { data, error, retry } = useDashboard();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Saved materials</CardTitle>
        <CardDescription>Files uploaded during <Link className="underline" href="/practice/">practice</Link> in this browser.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error ? (
          <div role="alert">{error} <Button onClick={retry} variant="outline">Try again</Button></div>
        ) : !data ? (
          <p role="status">Loading materials…</p>
        ) : !data.materials.length ? (
          <p className="text-sm text-muted-foreground">No saved materials yet.</p>
        ) : data.materials.map((m) => (
          <div key={m.id} className="rounded-lg border p-3">
            <p className="truncate font-medium">{m.name}</p>
            <p className="text-xs text-muted-foreground">{new Date(m.uploadedAt).toLocaleDateString()}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
