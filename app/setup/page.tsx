'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  SlidersHorizontal,
  Mic,
  Keyboard,
  ArrowRight,
  Check,
  Clock3,
  MessagesSquare,
} from 'lucide-react';
import { Button, Card, Field } from '@/components/ui';
import type { VivaConfig, StudyMaterial } from '@/types/viva';

const initial: VivaConfig = {
  subject: 'Computer Science',
  topic: '',
  difficulty: 'Adaptive',
  questionCount: 10,
  durationMinutes: 10,
  examiner: 'Adaptive',
  inputMode: 'voice',
  language: 'English',
  assessmentMode: 'practice',
};
const live = process.env.NEXT_PUBLIC_LIVE_READY === 'true';

export default function Setup() {
  const router = useRouter();
  const [config, setConfig] = useState(initial),
    [materials, setMaterials] = useState<StudyMaterial[]>([]),
    [notice, setNotice] = useState('');
  useEffect(() => {
    const topic = new URLSearchParams(location.search).get('topic');
    if (topic) setConfig((c) => ({ ...c, topic }));
    try {
      setMaterials(JSON.parse(localStorage.getItem('viva-materials') || '[]'));
    } catch {}
  }, []);
  function update<K extends keyof VivaConfig>(key: K, value: VivaConfig[K]) {
    setConfig((c) => ({ ...c, [key]: value }));
    setNotice('');
  }
  function options<K extends keyof VivaConfig>(key: K, label: string, values: VivaConfig[K][]) {
    return (
      <Field label={label}>
        <select
          value={String(config[key] ?? '')}
          onChange={(e) => {
            const value = values.find((v) => String(v) === e.target.value);
            if (value !== undefined) update(key, value);
          }}
        >
          {values.map((v) => (
            <option key={String(v)} value={String(v)}>
              {String(v).replace(/^./, (s) => s.toUpperCase())}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  const material = materials.find((m) => m.id === config.materialId);
  return (
    <div className="stack">
      <h1>Configure your viva</h1>
      <form
        className="split"
        onSubmit={(e) => {
          e.preventDefault();
          if (!config.subject.trim() || !config.topic.trim()) return setNotice('Enter a subject and topic.');
          try {
            sessionStorage.setItem('viva-config', JSON.stringify(config));
          } catch {
            return setNotice('Enable browser storage to save your settings.');
          }
          if (live) router.push('/viva');
          else setNotice('Configuration saved in this tab. Live exams are not connected yet.');
        }}
      >
        <div className="stack">
          <Card className="stack">
            <h2 className="section-title">
              <BookOpen />
              Study topic
            </h2>
            <div className="grid2">
              <Field label="Subject">
                <input required value={config.subject} onChange={(e) => update('subject', e.target.value)} />
              </Field>
              <Field label="Topic">
                <input
                  required
                  placeholder="e.g. Binary search"
                  value={config.topic}
                  onChange={(e) => update('topic', e.target.value)}
                />
              </Field>
            </div>
            <Field label="Study material (optional)">
              <select
                value={config.materialId || ''}
                onChange={(e) => update('materialId', e.target.value || undefined)}
              >
                <option value="">None</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
            {!!material?.topics.length && (
              <Field label="Extracted topic">
                <select value="" onChange={(e) => update('topic', e.target.value)}>
                  <option value="">Choose topic</option>
                  {material.topics.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </Field>
            )}
          </Card>
          <Card className="stack">
            <h2 className="section-title">
              <SlidersHorizontal />
              Exam settings
            </h2>
            <div className="grid2">
              {options('difficulty', 'Difficulty', ['Beginner', 'Intermediate', 'Advanced', 'Adaptive'])}
              {options('examiner', 'Examiner personality', ['Friendly', 'Strict', 'Technical', 'Adaptive'])}
              {options('questionCount', 'Questions', [5, 10, 15, 20])}
              {options('durationMinutes', 'Duration (minutes)', [5, 10, 15, 20, 30])}
              {options('language', 'Language', ['English', 'Hindi', 'Spanish', 'French', 'Japanese'])}
              {options('assessmentMode', 'Mode', ['practice', 'examination'])}
            </div>
          </Card>
        </div>
        <Card className="stack summary">
          <h2>Your session</h2>
          <div className="choice" role="group" aria-label="Interaction">
            <button
              type="button"
              aria-pressed={config.inputMode === 'voice'}
              onClick={() => update('inputMode', 'voice')}
            >
              <Mic size={17} />
              Voice
            </button>
            <button
              type="button"
              aria-pressed={config.inputMode === 'text'}
              onClick={() => update('inputMode', 'text')}
            >
              <Keyboard size={17} />
              Text
            </button>
          </div>
          <div className="details">
            <h3>{config.topic.trim() || 'Choose a topic'}</h3>
            <p>{config.subject}</p>
            <p>
              <MessagesSquare size={16} />
              {config.questionCount} questions
            </p>
            <p>
              <Clock3 size={16} />
              {config.durationMinutes} minutes
            </p>
          </div>
          <Button type="submit">
            {live ? (
              <>
                Start viva <ArrowRight size={17} />
              </>
            ) : (
              <>
                Save configuration <Check size={17} />
              </>
            )}
          </Button>
          <p role="status">
            {notice ||
              (!live && 'Demo mode saves your settings for this tab. Live exams are not connected yet.')}
          </p>
        </Card>
      </form>
    </div>
  );
}
