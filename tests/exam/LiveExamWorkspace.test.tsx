import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ReactLenis } from 'lenis/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveExamWorkspace } from '@/components/exam/LiveExamWorkspace';
import { loadSessionSnapshot } from '@/lib/voice/sessionStorage';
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

let fullscreen: Element | null;
function changeFullscreen(element: Element | null) {
  fullscreen = element;
  document.dispatchEvent(new Event('fullscreenchange'));
}
const requestFullscreen = vi.fn(async function (this: Element) {
  changeFullscreen(this);
});
const exitFullscreen = vi.fn(async () => changeFullscreen(null));
const api = vi.fn<typeof fetch>();

function start() {
  fireEvent.click(screen.getByRole('button', { name: /start in fullscreen/i }));
}

describe('LiveExamWorkspace', () => {
  beforeEach(() => {
    pushMock.mockReset();
    window.sessionStorage.clear();
    fullscreen = null;
    requestFullscreen.mockClear();
    exitFullscreen.mockClear();
    vi.stubGlobal('fetch', api.mockReset());
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreen });
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exitFullscreen });
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', { configurable: true, value: requestFullscreen });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'fullscreenElement');
    Reflect.deleteProperty(document, 'exitFullscreen');
    Reflect.deleteProperty(HTMLElement.prototype, 'requestFullscreen');
  });

  it('warns before starting and keeps a blocked request out of the exam', async () => {
    requestFullscreen.mockRejectedValueOnce(new Error('Denied'));
    render(<LiveExamWorkspace initialConfig={{ ...practiceConfig, useMockApi: false }} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/requires fullscreen/i);
    expect(screen.queryByTestId('exam-timer')).toBeNull();
    start();
    expect(await screen.findByText(/fullscreen was blocked/i)).toBeVisible();
    expect(api).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /start in fullscreen/i })).toBeEnabled();
  });

  it('leaves wheel scrolling in the fullscreen room to the browser when root Lenis is enabled', async () => {
    render(
      <ReactLenis root autoRaf={false}>
        <LiveExamWorkspace initialConfig={practiceConfig} />
      </ReactLenis>,
    );
    start();
    const question = await screen.findByText(/Question 1/i);
    expect(fullscreen).toContainElement(question);
    const wheel = () => new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 180 });
    // Verify the global listener is actually intercepting ordinary page scroll.
    expect(fireEvent(document.body, wheel())).toBe(false);
    expect(fireEvent(question, wheel())).toBe(true);
    expect(fireEvent(screen.getByLabelText('Your answer'), wheel())).toBe(true);
  });

  it('shows the timeout above a scrolled answer, then retries the same answer in the same viva', async () => {
    const question = { id: 'q1', index: 0, text: 'Explain TCP.', difficulty: 'easy' };
    api.mockResolvedValueOnce(Response.json({ sessionId: 'server', question }))
      .mockResolvedValueOnce(Response.json({ error: 'The AI examiner timed out. Retry to continue this viva.' }, { status: 504 }))
      .mockResolvedValueOnce(Response.json({ nextQuestion: { ...question, id: 'q2', index: 1, text: 'Explain UDP.' } }));
    render(<LiveExamWorkspace initialConfig={{ ...practiceConfig, useMockApi: false }} />);
    start();
    await screen.findByText('Explain TCP.');
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'A reliable connection' } });
    fullscreen!.scrollTop = 300;
    fireEvent.click(screen.getByRole('button', { name: /submit answer/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/timed out/i);
    expect(fullscreen!.scrollTop).toBe(0);
    expect(screen.getByLabelText('Your answer')).toHaveValue('A reliable connection');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('Explain UDP.');
    expect(api.mock.calls.map(([path]) => path)).toEqual(['/api/viva/start', '/api/viva/answer', '/api/viva/answer']);
    expect(api.mock.calls[2][1]?.body).toEqual(api.mock.calls[1][1]?.body);
  });

  it('locks on browser exit and ends only once after confirmation', async () => {
    render(<LiveExamWorkspace initialConfig={{ ...practiceConfig, mode: 'exam' }} />);
    start();
    const answer = await screen.findByLabelText('Your answer');
    fireEvent.change(answer, { target: { value: 'Unsubmitted' } });
    expect(loadSessionSnapshot()).not.toBeNull();
    act(() => {
      changeFullscreen(null);
      changeFullscreen(null);
    });
    expect(screen.queryByLabelText('Your answer')).toBeNull();
    expect(screen.getByRole('alertdialog')).toHaveTextContent(/left fullscreen/i);
    expect(pushMock).not.toHaveBeenCalled();
    expect(loadSessionSnapshot()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'End viva' }));
    expect(loadSessionSnapshot()).toBeNull();
    await waitFor(() => expect(pushMock).toHaveBeenCalledTimes(1));
    expect(pushMock).toHaveBeenCalledWith(expect.stringMatching(/^\/report\//));
  });

  it('warns at the top center and lets the student stay without restarting', async () => {
    render(<LiveExamWorkspace initialConfig={practiceConfig} />);
    start();
    await screen.findByText(/Question 1/i);
    const session = loadSessionSnapshot()?.sessionId;
    fireEvent(window, new MouseEvent('pointermove', { clientX: 10, clientY: 1 }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent(window, new MouseEvent('pointermove', { clientX: window.innerWidth / 2, clientY: 1 }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(/quitting fullscreen will end your viva/i);
    fireEvent.click(screen.getByRole('button', { name: 'Stay in fullscreen' }));
    expect(screen.getByLabelText('Your answer')).toBeVisible();
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
    expect(loadSessionSnapshot()?.sessionId).toBe(session);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('keeps the draft when browser exit follows the warning and re-entry needs a retry', async () => {
    render(<LiveExamWorkspace initialConfig={practiceConfig} />);
    start();
    await screen.findByText(/Question 1/i);
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'My draft' } });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('alertdialog')).toBeVisible();
    expect(exitFullscreen).not.toHaveBeenCalled();
    act(() => changeFullscreen(null));
    requestFullscreen.mockRejectedValueOnce(new Error('Blocked'));
    fireEvent.click(screen.getByRole('button', { name: 'Return to fullscreen' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/blocked/i);
    expect(screen.queryByLabelText('Your answer')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Return to fullscreen' }));
    expect(await screen.findByLabelText('Your answer')).toHaveValue('My draft');
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('exits fullscreen and saves the report when the student confirms', async () => {
    render(<LiveExamWorkspace initialConfig={practiceConfig} />);
    start();
    await screen.findByText(/Question 1/i);
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'End viva' }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledTimes(1));
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
  });

  it('finishes a pending start without showing the late question', async () => {
    const pending = Promise.withResolvers<Response>();
    api.mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(Response.json({ reportUrl: '/report/early' }));
    render(<LiveExamWorkspace initialConfig={{ ...practiceConfig, useMockApi: false }} />);
    start();
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    act(() => changeFullscreen(null));
    fireEvent.click(screen.getByRole('button', { name: 'End viva' }));
    pending.resolve(Response.json({ sessionId: 'new-session', question: { text: 'Late question' } }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/report/early'));
    expect(JSON.parse(String(api.mock.calls[1][1]?.body))).toMatchObject({
      sessionId: 'new-session', reason: 'ended_early',
    });
    expect(screen.queryByText(/late question/i)).toBeNull();
  });

  it('waits for grading and retries only the report if saving fails', async () => {
    const pending = Promise.withResolvers<Response>();
    const question = { id: 'first', index: 0, text: 'Explain DP.', difficulty: 'medium' };
    api.mockResolvedValueOnce(Response.json({ sessionId: 'server', question }))
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(Response.json({}, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ reportUrl: '/report/saved' }));
    render(<LiveExamWorkspace initialConfig={{ ...practiceConfig, useMockApi: false }} />);
    start();
    await screen.findByText('Explain DP.');
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'Caching.' } });
    fireEvent.click(screen.getByRole('button', { name: /submit answer/i }));
    act(() => changeFullscreen(null));
    fireEvent.click(screen.getByRole('button', { name: 'End viva' }));
    expect(api).toHaveBeenCalledTimes(2);
    pending.resolve(Response.json({ nextQuestion: { ...question, text: 'Next question' } }));
    fireEvent.click(await screen.findByRole('button', { name: /retry saving report/i }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/report/saved'));
    expect(api.mock.calls.map(([path]) => path)).toEqual([
      '/api/viva/start', '/api/viva/answer', '/api/viva/finish', '/api/viva/finish',
    ]);
    expect(loadSessionSnapshot()).toBeNull();
  });

  it('releases fullscreen after normal completion without triggering an early end', async () => {
    render(<LiveExamWorkspace initialConfig={{ ...practiceConfig, totalQuestions: 1 }} />);
    start();
    await screen.findByText(/Question 1/i);
    fireEvent.click(screen.getByRole('button', { name: /skip question/i }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledTimes(1));
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/left fullscreen/i)).toBeNull();
  });

  it('renders live exam controls, accepts text answers, and shows practice feedback', async () => {
    render(<LiveExamWorkspace initialConfig={practiceConfig} />);
    start();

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
    start();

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
    start();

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
