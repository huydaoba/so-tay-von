import { DEFAULT_STRATEGY_CONFIG } from './strategy';
import type { SessionRecord, StrategyConfig } from './types';

const KEYS = {
  activeSession: 'sotayvon.activeSession.v1',
  history: 'sotayvon.history.v1',
  draftConfig: 'sotayvon.draftConfig.v1',
} as const;

export function loadDraftConfig(): StrategyConfig {
  try {
    const raw = localStorage.getItem(KEYS.draftConfig);
    if (!raw) return { ...DEFAULT_STRATEGY_CONFIG };
    const parsed = JSON.parse(raw) as Partial<StrategyConfig>;
    return { ...DEFAULT_STRATEGY_CONFIG, ...parsed };
  } catch {
    return { ...DEFAULT_STRATEGY_CONFIG };
  }
}

export function saveDraftConfig(config: StrategyConfig): void {
  try {
    localStorage.setItem(KEYS.draftConfig, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadActiveSession(): SessionRecord | null {
  try {
    const raw = localStorage.getItem(KEYS.activeSession);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionRecord;
    if (!parsed?.id || !parsed?.config) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: SessionRecord | null): void {
  try {
    if (!session) {
      localStorage.removeItem(KEYS.activeSession);
      return;
    }
    localStorage.setItem(KEYS.activeSession, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadHistorySessions(): SessionRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SessionRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveHistorySessions(sessions: SessionRecord[]): void {
  try {
    localStorage.setItem(KEYS.history, JSON.stringify(sessions));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
