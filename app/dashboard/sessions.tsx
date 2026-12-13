import Link from 'next/link';
import { RotateCcw } from 'lucide-react';

export const sessions = [
  { topic: 'Binary search', score: 82 },
  { topic: 'Operating systems', score: 74 },
  { topic: 'Database normalization', score: 78 },
];

export function Sessions() {
  return (
    <ul className="list">
      {sessions.map(({ topic, score }) => (
        <li key={topic} className="session">
          <h3>{topic}</h3>
          <div className="score">
            <span aria-hidden="true">
              <i style={{ width: score + '%' }} />
            </span>
            {score}%
          </div>
          <Link
            className="icon-button"
            aria-label={'Practice ' + topic + ' again'}
            href={{ pathname: '/setup', query: { topic } }}
          >
            <RotateCcw size={16} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
