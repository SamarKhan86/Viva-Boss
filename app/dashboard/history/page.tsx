import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Card } from '@/components/ui';
import { Sessions } from '../sessions';

export default function History() {
  return (
    <div className="stack narrow">
      <Link className="inline-link w-fit" href="/dashboard">
        <ArrowLeft size={16} />
        Dashboard
      </Link>
      <h1>Examination history</h1>
      <Card className="stack">
        <div className="row">
          <h2>Completed vivas</h2>
          <span className="tag">Sample data</span>
        </div>
        <Sessions />
      </Card>
    </div>
  );
}
