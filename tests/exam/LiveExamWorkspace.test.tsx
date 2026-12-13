import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveExamWorkspace } from '@/components/exam/LiveExamWorkspace';
import type { VivaConfig } from '@/types/exam';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

const practiceConfig: VivaConfig = {
  subject: 'DAA',
  topic: 'Dynamic Programming vs Greedy',
  mode: 'practice',
  difficulty: 'medium',
  totalQuestions: 2,
  timeLimitSeconds: 180,
  language: 'en-US',
  useMockApi: true,
};

describe('LiveExamWorkspace', () => {
  beforeEach(() => {
    pushMock.mockReset();
    window.sessionStorage.clear();
  });

  it('renders live exam controls, accepts text answers, and shows practice feedback', async () => {
    render(<LiveExamWorkspace initialConfig={practiceConfig} />);

    await waitFor(() => {
      expect(screen.getByText(/Question 1/i)).toBeInTheDocument();
    });

    expect(screen.getByTestId('simulated-badge')).toBeInTheDocument();
    expect(screen.getByTestId('examiner-avatar')).toBeInTheDocument();

    const textarea = screen.getByLabelText('Your answer');
    fireEvent.change(textarea, {
      target: {
        value: 'Dynamic programming solves overlapping subproblems and caches results via memoization.',
      },
    });

    const submitButton = screen.getByRole('button', { name: /Submit Answer/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByTestId('practice-feedback')).toBeInTheDocument();
    });
  });

  it('requires confirmation before ending an unfinished exam', async () => {
    render(<LiveExamWorkspace initialConfig={{ ...practiceConfig, mode: 'exam' }} />);

    await waitFor(() => {
      expect(screen.getByText(/Question 1/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /End Exam/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/End Examination Early\?/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Continue Exam/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('allows toggling between Exam and Practice mode from the header and clears practice feedback in Exam mode', async () => {
    render(<LiveExamWorkspace initialConfig={practiceConfig} />);

    await waitFor(() => {
      expect(screen.getByText(/Question 1/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Your answer'), {
      target: { value: 'Greedy makes locally optimal choices while DP caches subproblem solutions.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Answer/i }));

    await waitFor(() => {
      expect(screen.getByTestId('practice-feedback')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^exam$/i }));
    expect(screen.queryByTestId('practice-feedback')).not.toBeInTheDocument();
  });
});
