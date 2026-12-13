import { afterEach, describe, expect, it } from 'vitest';
import {
  getBrowserSpeechSupport,
  isSpeechRecognitionSupported,
  selectPreferredVoice,
  SUPPORTED_VIVA_LANGUAGES,
} from '@/lib/voice/speechSupport';

describe('speechSupport', () => {
  const originalSpeechRecognition = (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  const originalWebkitSpeechRecognition = (window as unknown as { webkitSpeechRecognition?: unknown })
    .webkitSpeechRecognition;

  afterEach(() => {
    (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition = originalSpeechRecognition;
    (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition =
      originalWebkitSpeechRecognition;
  });

  it('includes English and Hindi recognition language options', () => {
    const codes = SUPPORTED_VIVA_LANGUAGES.map((l) => l.code);
    expect(codes).toContain('en-US');
    expect(codes).toContain('en-IN');
    expect(codes).toContain('hi-IN');
  });

  it('detects webkitSpeechRecognition when standard SpeechRecognition is absent', () => {
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = function Mock() {};

    expect(isSpeechRecognitionSupported()).toBe(true);
    expect(getBrowserSpeechSupport().speechRecognition).toBe(true);
  });

  it('returns false when neither SpeechRecognition constructor exists', () => {
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    expect(isSpeechRecognitionSupported()).toBe(false);
  });

  it('selects exact or base language match for SpeechSynthesisVoice', () => {
    const voices = [
      { lang: 'en-US', name: 'US English', default: true, voiceURI: 'us' },
      { lang: 'hi-IN', name: 'Hindi India', default: false, voiceURI: 'hi' },
    ] as SpeechSynthesisVoice[];

    expect(selectPreferredVoice(voices, 'hi-IN')?.voiceURI).toBe('hi');
    expect(selectPreferredVoice(voices, 'en-IN')?.voiceURI).toBe('us');
    expect(selectPreferredVoice([], 'en-US')).toBeNull();
  });

  it('prefers natural/Google voices over legacy robotic Microsoft desktop voices', () => {
    const voices = [
      { lang: 'en-US', name: 'Microsoft David Desktop - English (United States)', default: true, localService: true, voiceURI: 'david' },
      { lang: 'en-US', name: 'Google US English', default: false, localService: false, voiceURI: 'google-us' },
      { lang: 'en-US', name: 'Microsoft Aria Online (Natural) - English (United States)', default: false, localService: false, voiceURI: 'aria' },
    ] as SpeechSynthesisVoice[];

    expect(selectPreferredVoice(voices, 'en-US')?.voiceURI).toBe('aria');

    const withoutAria = voices.filter((v) => v.voiceURI !== 'aria');
    expect(selectPreferredVoice(withoutAria, 'en-US')?.voiceURI).toBe('google-us');
  });
});
