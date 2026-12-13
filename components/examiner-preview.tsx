'use client';
import { useState, useRef, useEffect } from 'react';
import { ArrowRight, Volume2, Square, RotateCcw } from 'lucide-react';
import Orb from './react-bits/Orb';

const questions = [
  'Why does binary search require sorted input?',
  'What is the worst-case time complexity of binary search?',
  'How would you handle duplicate values?',
];

const levels = [
  4, 6, 10, 6, 8, 16, 24, 14, 10, 14, 26, 38, 25, 16, 23, 42, 57, 38, 25, 14, 24, 44, 28, 17, 10, 17, 12, 8,
  4,
];

function Wave() {
  return (
    <div className="wave">
      {levels.map((height, i) => (
        <i key={i} style={{ height, animationDelay: -i * 0.17 + 's' }} />
      ))}
    </div>
  );
}

export function ExaminerPreview() {
  const [index, setIndex] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState(false);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(
    () => () => {
      if (utterance.current) {
        utterance.current = null;
        window.speechSynthesis.cancel();
      }
    },
    [],
  );
  function stop() {
    if (utterance.current) {
      utterance.current = null;
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }
  function listen() {
    if (speaking) return stop();
    setError(false);
    try {
      const speech = new SpeechSynthesisUtterance(questions[index]);
      speech.lang = 'en-US';
      utterance.current = speech;
      speech.onend = speech.onerror = (event: SpeechSynthesisEvent) => {
        if (utterance.current !== speech) return;
        utterance.current = null;
        setSpeaking(false);
        setError(event.type === 'error');
      };
      setSpeaking(true);
      window.speechSynthesis.speak(speech);
    } catch {
      utterance.current = null;
      setError(true);
      setSpeaking(false);
    }
  }
  const last = index === questions.length - 1;
  return (
    <section className="demo" aria-label="Sample viva">
      <div className="demo-head">
        <span className="live">
          <i />
          Interactive demo
        </span>
        <div className="steps" aria-label={`Question ${index + 1} of ${questions.length}`} role="img">
          {questions.map((q, i) => (
            <span key={q} className={index >= i ? 'filled' : ''} />
          ))}
          <span>
            {index + 1} / {questions.length}
          </span>
        </div>
      </div>
      <div className={'visualizer' + (speaking ? ' speaking' : '')} aria-hidden="true">
        <Wave />
        <div className="sphere">
          <Orb
            colors={['#d18bff', '#75dfff', '#7059ff']}
            intro={false}
            speed={speaking ? 2 : 0.52}
            bleed={1.5}
            wobble={1.7}
            dpr={1.5}
          />
          <div className="signal">
            {[14, 30, 46, 25, 36, 16].map((height, i) => (
              <i key={i} style={{ height, animationDelay: -i * 0.26 + 's' }} />
            ))}
          </div>
        </div>
        <Wave />
      </div>
      <div className="category">Data structures</div>
      <div aria-live="polite" className="question">
        <h2 key={index}>{questions[index]}</h2>
      </div>
      <div className="demo-buttons">
        <button className="button secondary" onClick={listen}>
          {speaking ? (
            <>
              <Square size={15} fill="currentColor" />
              Stop
            </>
          ) : (
            <>
              <Volume2 size={18} />
              Listen
            </>
          )}
        </button>
        <button
          className="button subtle"
          onClick={() => {
            stop();
            setError(false);
            setIndex((index + 1) % questions.length);
          }}
        >
          {last ? (
            <>
              Start over <RotateCcw size={16} />
            </>
          ) : (
            <>
              Next question <ArrowRight size={17} />
            </>
          )}
        </button>
      </div>
      {error && <p role="status">Audio is unavailable in this browser.</p>}
    </section>
  );
}
