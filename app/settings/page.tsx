'use client';
import { Moon, Sun, ShieldCheck } from 'lucide-react';
import { useTheme } from '@/components/layout/shell';
import { Card } from '@/components/ui';

export default function Settings() {
  const { dark, setDark } = useTheme();
  return (
    <div className="stack narrow">
      <h1>Settings</h1>
      <Card className="stack">
        <h2>Appearance</h2>
        <div className="choice" role="group" aria-label="Theme">
          <button aria-pressed={!dark} onClick={() => setDark(false)}>
            <Sun size={18} />
            Light
          </button>
          <button aria-pressed={dark} onClick={() => setDark(true)}>
            <Moon size={18} />
            Dark
          </button>
        </div>
        <p>Your theme is saved in this browser.</p>
      </Card>
      <Card className="stack">
        <h2 className="section-title">
          <ShieldCheck />
          Privacy
        </h2>
        <p>
          Viva settings stay in this tab for the current session. Saved material details stay in this browser.
        </p>
        <p>
          {process.env.NEXT_PUBLIC_MATERIAL_API
            ? 'Adding material sends your file and notes to the document processing service.'
            : 'In demo mode, files and pasted notes are neither uploaded nor saved. Only the material name and reference are kept.'}
        </p>
      </Card>
    </div>
  );
}
