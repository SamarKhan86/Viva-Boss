import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  ChartNoAxesCombined,
  Target,
  AudioLines,
  Plus,
  Settings,
} from 'lucide-react';
import { Card } from '@/components/ui';
import { Sessions, sessions } from './sessions';

const topics = ['Graph traversal', 'Deadlocks'];
const stats = [
  { label: 'Vivas completed', value: sessions.length, Icon: AudioLines, tone: 'iris' },
  {
    label: 'Average score',
    value: Math.round(sessions.reduce((sum, s) => sum + s.score, 0) / sessions.length) + '%',
    Icon: ChartNoAxesCombined,
    tone: 'aqua',
  },
  { label: 'Topics to revise', value: topics.length, Icon: Target, tone: 'amber' },
];

export default function Dashboard() {
  return (
    <div className="stack">
      <div className="row">
        <div>
          <p className="tag">Sample analytics</p>
          <h1>Your dashboard</h1>
        </div>
        <Link className="button" href="/setup">
          <Plus size={18} />
          Start new viva
        </Link>
      </div>
      <div className="grid3 stats">
        {stats.map(({ label, value, Icon, tone }) => (
          <Card key={label} className="stat">
            <span className={'tile ' + tone}>
              <Icon />
            </span>
            <div>
              <p>{label}</p>
              <strong>{value}</strong>
            </div>
          </Card>
        ))}
      </div>
      <div className="split">
        <Card className="stack">
          <div className="row">
            <h2>Recent vivas</h2>
            <Link className="inline-link" href="/dashboard/history">
              History <ArrowRight size={16} />
            </Link>
          </div>
          <Sessions />
        </Card>
        <Card className="stack revision">
          <h2>What to revise next</h2>
          <p>Choose a topic to practice again.</p>
          {topics.map((topic) => (
            <Link key={topic} className="row topic" href={{ pathname: '/setup', query: { topic } }}>
              {topic}
              <ChevronRight size={17} />
            </Link>
          ))}
        </Card>
      </div>
      <div className="grid2">
        {[
          {
            Icon: BookOpen,
            href: '/materials',
            title: 'Study materials',
            desc: 'Add notes, code or a lab file.',
          },
          { Icon: Settings, href: '/settings', title: 'Preferences', desc: 'Adjust your workspace theme.' },
        ].map(({ Icon, href, title, desc }) => (
          <Link key={href} href={href} className="card shortcut">
            <Icon size={21} className="accent" />
            <div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
            <ChevronRight size={18} />
          </Link>
        ))}
      </div>
    </div>
  );
}
