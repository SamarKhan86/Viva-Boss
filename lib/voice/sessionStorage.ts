import type { VivaSessionSnapshot } from './types';

const SNAPSHOT_KEY = 'viva_boss_live_session_v1';
const CONFIG_HANDOFF_KEY = 'viva_boss_config';

export function saveSessionSnapshot(snapshot: VivaSessionSnapshot): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.sessionStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore quota/privacy mode storage errors
  }
}

export function loadSessionSnapshot(): VivaSessionSnapshot | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(SNAPSHOT_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as VivaSessionSnapshot;
    if (!parsed.sessionId || !parsed.config) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSessionSnapshot(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.sessionStorage.removeItem(SNAPSHOT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadHandoffConfigRaw(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.sessionStorage.getItem(CONFIG_HANDOFF_KEY);
  } catch {
    return null;
  }
}
