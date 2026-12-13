'use client';
import { CloudUpload, FileText } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, Field } from '@/components/ui';
import type { StudyMaterial } from '@/types/viva';
export function Upload({ onMaterial }: { onMaterial: (m: StudyMaterial) => void }) {
  const [file, setFile] = useState<File | null>(null),
    [notes, setNotes] = useState(''),
    [kind, setKind] = useState('notes'),
    [error, setError] = useState(''),
    [progress, setProgress] = useState(0),
    [busy, setBusy] = useState(false);
  function choose(f?: File) {
    setError('');
    if (!f) return;
    setFile(null);
    if (f.size > 10 * 1024 * 1024) {
      setError('Maximum file size is 10 MB');
      return;
    }
    if (!/\.(pdf|txt|md|py|js|ts|tsx|java|c|cpp|h|cs|go|rs|sql|html|css|json)$/i.test(f.name)) {
      setError('Unsupported file type');
      return;
    }
    setFile(f);
  }
  async function submit() {
    setError('');
    if (!file && !notes.trim()) {
      setError('Add a file or paste material first');
      return;
    }
    setBusy(true);
    setProgress(0);
    try {
      const endpoint = process.env.NEXT_PUBLIC_MATERIAL_API;
      let material: StudyMaterial;
      if (endpoint) {
        const body = new FormData();
        if (file) body.append('file', file);
        body.append('text', notes);
        body.append('kind', kind);
        material = await new Promise<StudyMaterial>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', endpoint);
          xhr.timeout = 60000;
          xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
          };
          xhr.onload = () => {
            try {
              if (xhr.status < 200 || xhr.status >= 300) throw Error('Upload failed');
              const data = JSON.parse(xhr.responseText);
              if (
                typeof data.id !== 'string' ||
                typeof data.name !== 'string' ||
                !Array.isArray(data.topics) ||
                !data.topics.every((t: unknown) => typeof t === 'string')
              )
                throw Error('Invalid API response');
              resolve({ ...data, status: 'processed' });
            } catch (e) {
              reject(e);
            }
          };
          xhr.onerror = () => reject(Error('Network error'));
          xhr.ontimeout = () => reject(Error('Upload timed out'));
          xhr.send(body);
        });
      } else {
        material = {
          id: crypto.randomUUID(),
          name: file?.name || kind + ' draft',
          topics: [],
          status: 'mock',
        };
      }
      setProgress(100);
      onMaterial(material);
      setFile(null);
      setNotes('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <div className="stack">
        <h2>Add study material</h2>
        <p>
          {process.env.NEXT_PUBLIC_MATERIAL_API
            ? 'Send notes or a file for topic extraction.'
            : 'Demo mode saves the name only. Files and notes stay on your device.'}
        </p>
        <div
          className="dropzone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!busy) choose(e.dataTransfer.files[0]);
          }}
        >
          <label>
            <input
              className="sr-only"
              aria-label="Browse files"
              disabled={busy}
              type="file"
              accept=".pdf,.txt,.md,.py,.js,.ts,.tsx,.java,.c,.cpp,.h,.cs,.go,.rs,.sql,.html,.css,.json"
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            {file ? (
              <>
                <FileText />
                <strong>{file.name}</strong>
                <p>{Math.ceil(file.size / 1024)} KB · Choose another file</p>
              </>
            ) : (
              <>
                <CloudUpload />
                <strong>
                  Drop a file here or <span className="accent">browse</span>
                </strong>
                <p>PDF, text, Markdown or source code · Up to 10 MB</p>
              </>
            )}
          </label>
          {file && (
            <button
              className="inline-link mx-auto mb-4"
              type="button"
              disabled={busy}
              onClick={() => setFile(null)}
            >
              Remove file
            </button>
          )}
        </div>
        <Field label="Material type">
          <select disabled={busy} value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="notes">Notes</option>
            <option value="code">Source code</option>
            <option value="experiment">Lab experiment</option>
          </select>
        </Field>
        <Field label="Paste material">
          <textarea
            disabled={busy}
            rows={4}
            placeholder="Paste notes, code or your lab instructions here…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
        {error && <p role="alert">{error}</p>}
        {busy && <progress aria-label="Upload progress" value={progress} max={100} />}
        <Button type="button" disabled={busy} onClick={submit}>
          {busy ? 'Processing…' : 'Add material'}
        </Button>
      </div>
    </Card>
  );
}
