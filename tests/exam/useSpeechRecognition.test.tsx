import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import type {
  BrowserSpeechRecognition,
  BrowserSpeechRecognitionErrorEvent,
  BrowserSpeechRecognitionEvent,
  BrowserSpeechRecognitionResultList,
} from '@/lib/voice/types';

class MockSpeechRecognition implements BrowserSpeechRecognition {
  static instances: MockSpeechRecognition[] = [];

  continuous = false;
  interimResults = false;
  lang = 'en-IN';
  maxAlternatives = 1;

  onstart: ((this: BrowserSpeechRecognition, ev: Event) => void) | null = null;
  onend: ((this: BrowserSpeechRecognition, ev: Event) => void) | null = null;
  onerror: ((this: BrowserSpeechRecognition, ev: BrowserSpeechRecognitionErrorEvent) => void) | null = null;
  onresult: ((this: BrowserSpeechRecognition, ev: BrowserSpeechRecognitionEvent) => void) | null = null;

  start = vi.fn(() => {
    this.onstart?.call(this, new Event('start'));
  });

  stop = vi.fn(() => {
    this.onend?.call(this, new Event('end'));
  });

  abort = vi.fn(() => {
    this.onend?.call(this, new Event('end'));
  });

  addEventListener = vi.fn();
  removeEventListener = vi.fn();
  dispatchEvent = vi.fn(() => true);

  constructor() {
    MockSpeechRecognition.instances.push(this);
  }

  emitResult(transcript: string, isFinal: boolean) {
    const item = {
      isFinal,
      length: 1,
      0: { transcript, confidence: 0.95 },
    };
    const results = {
      length: 1,
      0: item,
    } as unknown as BrowserSpeechRecognitionResultList;

    const event = {
      resultIndex: 0,
      results,
    } as BrowserSpeechRecognitionEvent;

    this.onresult?.call(this, event);
  }

  emitError(error: string) {
    const event = {
      error,
      message: error,
    } as BrowserSpeechRecognitionErrorEvent;
    this.onerror?.call(this, event);
  }

  emitEnd() {
    this.onend?.call(this, new Event('end'));
  }
}

describe('useSpeechRecognition', () => {
  const originalSpeechRecognition = (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  const originalWebkitSpeechRecognition = (window as unknown as { webkitSpeechRecognition?: unknown })
    .webkitSpeechRecognition;
  const originalMediaDevices = navigator.mediaDevices;
  const originalPermissions = navigator.permissions;

  beforeEach(() => {
    MockSpeechRecognition.instances = [];
    (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition = MockSpeechRecognition;
    delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: undefined,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition = originalSpeechRecognition;
    (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition =
      originalWebkitSpeechRecognition;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices,
    });
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: originalPermissions,
    });
  });

  it('requests mic permission, immediately releases tracks, and starts recognition in 1 click', async () => {
    const trackStop = vi.fn();
    const getUserMedia = vi.fn(async () => ({
      getTracks: () => [{ stop: trackStop }],
    }));
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    const onTranscriptChange = vi.fn();
    const { result } = renderHook(() =>
      useSpeechRecognition({
        language: 'en-IN',
        onTranscriptChange,
      })
    );

    await act(async () => {
      await result.current.startListening('');
    });

    expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
    expect(trackStop).toHaveBeenCalledTimes(1);
    expect(result.current.permissionState).toBe('granted');
    expect(result.current.isListening).toBe(true);
    expect(MockSpeechRecognition.instances).toHaveLength(1);
    expect(MockSpeechRecognition.instances[0].lang).toBe('en-IN');
  });

  it('appends interim and final transcripts cleanly to seedText', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: undefined,
    });

    const onTranscriptChange = vi.fn();
    const { result } = renderHook(() =>
      useSpeechRecognition({
        language: 'en-IN',
        onTranscriptChange,
      })
    );

    await act(async () => {
      await result.current.startListening('A deadlock requires');
    });

    const instance = MockSpeechRecognition.instances[0];
    act(() => {
      instance.emitResult('mutual exclusion', false);
    });
    expect(result.current.interimTranscript).toBe('mutual exclusion');
    expect(onTranscriptChange).toHaveBeenLastCalledWith('A deadlock requires mutual exclusion');

    act(() => {
      instance.emitResult('mutual exclusion and hold and wait', true);
    });
    expect(result.current.interimTranscript).toBe('');
    expect(result.current.finalTranscript).toBe('A deadlock requires mutual exclusion and hold and wait');
    expect(onTranscriptChange).toHaveBeenLastCalledWith(
      'A deadlock requires mutual exclusion and hold and wait'
    );
  });

  it('preserves manual edits via syncManualEdit during active dictation', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: undefined,
    });

    const onTranscriptChange = vi.fn();
    const { result } = renderHook(() =>
      useSpeechRecognition({
        language: 'en-IN',
        onTranscriptChange,
      })
    );

    await act(async () => {
      await result.current.startListening('');
    });

    const instance = MockSpeechRecognition.instances[0];
    act(() => {
      instance.emitResult('First part.', true);
    });

    act(() => {
      result.current.syncManualEdit('First part edited manually.');
    });

    act(() => {
      instance.emitResult('Second spoken part.', true);
    });

    expect(onTranscriptChange).toHaveBeenLastCalledWith('First part edited manually. Second spoken part.');
  });

  it('auto-restarts transparently after no-speech and onend, and stops cleanly when requested or disabled', async () => {
    vi.useFakeTimers();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: undefined,
    });

    const { result, rerender } = renderHook(
      ({ disabled }: { disabled: boolean }) =>
        useSpeechRecognition({
          language: 'en-IN',
          disabled,
        }),
      { initialProps: { disabled: false } }
    );

    await act(async () => {
      await result.current.startListening('');
    });
    expect(MockSpeechRecognition.instances).toHaveLength(1);

    const first = MockSpeechRecognition.instances[0];
    act(() => {
      first.emitError('no-speech');
      first.emitEnd();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.isListening).toBe(true);

    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(MockSpeechRecognition.instances).toHaveLength(2);
    expect(result.current.isListening).toBe(true);

    // Turning disabled=true triggers echo-prevention stopListening and blocks further restarts
    rerender({ disabled: true });
    expect(result.current.isListening).toBe(false);

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(MockSpeechRecognition.instances).toHaveLength(2);
  });

  it('ignores stale onend events from an aborted previous instance', async () => {
    vi.useFakeTimers();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: undefined,
    });

    const { result } = renderHook(() =>
      useSpeechRecognition({
        language: 'en-IN',
      })
    );

    await act(async () => {
      await result.current.startListening('first');
    });
    const first = MockSpeechRecognition.instances[0];
    first.abort = vi.fn(); // Delay onend to simulate async browser event after replacement

    await act(async () => {
      await result.current.startListening('second');
    });
    const second = MockSpeechRecognition.instances[1];
    expect(result.current.isListening).toBe(true);

    // Late onend from first instance must not affect active second instance
    act(() => {
      first.emitEnd();
    });
    expect(result.current.isListening).toBe(true);

    act(() => {
      second.emitResult('spoken now', true);
    });
    expect(result.current.finalTranscript).toBe('second spoken now');
  });
});
