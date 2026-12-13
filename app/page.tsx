import Link from 'next/link';
import { ArrowRight, Mic, MessagesSquare, ChartNoAxesCombined, Sparkles, FileUp } from 'lucide-react';
import SpotlightCard from '@/components/react-bits/SpotlightCard';
import GradientText from '@/components/react-bits/GradientText';
import { ExaminerPreview } from '@/components/examiner-preview';
import './home.css';

const features = [
  {
    Icon: MessagesSquare,
    title: 'Adaptive questions',
    desc: 'Get follow-up questions based on how you answer.',
    tone: 'iris',
    color: '#996bff',
  },
  {
    Icon: Mic,
    title: 'Voice practice',
    desc: 'Rehearse your answers aloud at your own pace.',
    tone: 'aqua',
    color: '#12c5ae',
  },
  {
    Icon: ChartNoAxesCombined,
    title: 'Focused revision',
    desc: 'See which topics need another round of practice.',
    tone: 'amber',
    color: '#ff9955',
  },
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="intro">
          <div className="eyebrow">
            <Sparkles size={16} />
            AI-powered viva practice
          </div>
          <h1>
            Walk into your
            <br />
            viva{' '}
            <span className="highlight">
              <GradientText
                colors={['var(--violet)', 'var(--orchid)', '#8063fb']}
                scale={2.4}
                animationSpeed={6}
              >
                prepared.
              </GradientText>
              <svg viewBox="0 0 340 24" aria-hidden="true" fill="currentColor">
                <path d="M4 19C78 1 228 -4 320 9q24 4 11 8C233 7 119 10 6 23q-9 0-2-4Z" />
              </svg>
            </span>
          </h1>
          <p>
            Turn any lab topic into a mock viva. Answer questions out loud and find out what to revise next.
          </p>
          <div className="actions">
            <Link href="/setup" className="button">
              Start a viva <ArrowRight size={19} />
            </Link>
            <Link href="/materials" className="button secondary">
              <FileUp size={18} />
              Add materials
            </Link>
          </div>
        </div>
        <ExaminerPreview />
      </section>
      <section className="grid3 benefits" aria-label="Features">
        {features.map(({ Icon, title, desc, tone, color }) => (
          <SpotlightCard
            key={title}
            className="benefit"
            spotlightColor={color}
            intensity={0.14}
            proximity={0}
            flare={false}
            style={
              {
                '--spotlight-card-surface': 'var(--panel)',
                '--spotlight-card-border': 'var(--line)',
                '--spotlight-card-shadow': 'var(--shadow)',
              } as React.CSSProperties
            }
          >
            <span className={'tile ' + tone}>
              <Icon size={23} />
            </span>
            <h2>{title}</h2>
            <p>{desc}</p>
          </SpotlightCard>
        ))}
      </section>
    </>
  );
}
