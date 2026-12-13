"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const KEY = "vivaboss:settings";
const THEMES = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];
const DEFAULTS = { name: "", autoplayQuestions: true, showTranscript: true, reminders: false };
type Settings = typeof DEFAULTS;

export function SettingsForm() {
  const { theme, setTheme } = useTheme();
  const [s, setS] = useState<Settings>(DEFAULTS);

  useEffect(() => {
    const raw = localStorage.getItem(KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from localStorage after mount
    if (raw) setS({ ...DEFAULTS, ...JSON.parse(raw) });
  }, []);

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((x) => ({ ...x, [k]: v }));

  return (
    <div className="grid max-w-3xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="name">Display name</Label>
          <Input id="name" value={s.name} onChange={(e) => set("name", e.target.value)} placeholder="How the examiner addresses you" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="theme">Theme</Label>
          <Select items={THEMES} value={theme ?? "system"} onValueChange={(v) => v && setTheme(v)}>
            <SelectTrigger id="theme" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {THEMES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">Animations follow your system&apos;s reduced-motion setting.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Viva preferences</CardTitle>
          <CardDescription>Defaults for new sessions</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Toggle id="autoplay" label="Read questions aloud" checked={s.autoplayQuestions} onChange={(v) => set("autoplayQuestions", v)} />
          <Toggle id="transcript" label="Show live transcript" checked={s.showTranscript} onChange={(v) => set("showTranscript", v)} />
          <Toggle id="reminders" label="Daily practice reminder" checked={s.reminders} onChange={(v) => set("reminders", v)} />
        </CardContent>
      </Card>

      <div>
        <Button
          size="lg"
          onClick={() => {
            localStorage.setItem(KEY, JSON.stringify(s));
            toast.success("Settings saved");
          }}
        >
          Save settings
        </Button>
      </div>
    </div>
  );
}

function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Label htmlFor={id} className="text-sm font-medium tracking-[-0.01em] normal-case text-foreground">{label}</Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
