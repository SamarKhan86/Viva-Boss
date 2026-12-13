'use client';
import { useEffect, useState } from 'react';
import { FolderOpen, Trash2 } from 'lucide-react';
import { Upload } from '@/components/materials/upload';
import { Card, Empty } from '@/components/ui';
import type { StudyMaterial } from '@/types/viva';
export default function Materials() {
  const [items, setItems] = useState<StudyMaterial[]>([]);
  useEffect(() => {
    try {
      setItems(JSON.parse(localStorage.getItem('viva-materials') || '[]'));
    } catch {}
  }, []);
  function save(next: StudyMaterial[]) {
    localStorage.setItem('viva-materials', JSON.stringify(next));
    setItems(next);
  }
  return (
    <div className="stack">
      <h1>Study materials</h1>
      <div className="split">
        <Upload onMaterial={(m) => save([...items, m])} />
        <Card className="stack">
          <h2 className="section-title">
            <FolderOpen />
            Saved materials ({items.length})
          </h2>
          {!items.length ? (
            <Empty>Materials you add will appear here and in your viva setup.</Empty>
          ) : (
            <ul className="list">
              {items.map((m) => (
                <li key={m.id} className="material">
                  <div>
                    <h3>{m.name}</h3>
                    <p>
                      {m.status === 'mock'
                        ? 'Demo metadata only'
                        : m.topics.join(', ') || 'No topics returned'}
                    </p>
                  </div>
                  <button
                    className="icon-button"
                    aria-label={'Remove ' + m.name}
                    onClick={() => save(items.filter((x) => x.id !== m.id))}
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
