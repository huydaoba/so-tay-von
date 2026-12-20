import { BookOpen, FlaskConical, History, NotebookPen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { HistoryView } from './components/HistoryView';
import { LiveSessionView } from './components/LiveSessionView';
import { NewSessionSetup } from './components/NewSessionSetup';
import { RulesView } from './components/RulesView';
import { SimulatorView } from './components/SimulatorView';
import {
  loadActiveSession,
  loadDraftConfig,
  loadHistorySessions,
  saveActiveSession,
  saveDraftConfig,
  saveHistorySessions,
} from './lib/storage';
import { ENCOURAGING_QUOTES, getInitialQuoteIndex } from './lib/quotes';
import { createSession, formatMoney, getStatusLabel, stopSession } from './lib/strategy';
import type { AppTab, SessionRecord, StrategyConfig } from './lib/types';

function upsertSessionInHistory(list: SessionRecord[], session: SessionRecord): SessionRecord[] {
  const idx = list.findIndex((item) => item.id === session.id);
  if (idx === -1) {
    return [session, ...list];
  }
  const next = [...list];
  next[idx] = session;
  return next;
}

export default function App() {
  const [tab, setTab] = useState<AppTab>('live');
  const [draftConfig, setDraftConfig] = useState<StrategyConfig>(() => loadDraftConfig());
  const [activeSession, setActiveSession] = useState<SessionRecord | null>(() => loadActiveSession());
  const [history, setHistory] = useState<SessionRecord[]>(() => loadHistorySessions());
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [lastEndedNotice, setLastEndedNotice] = useState<string | null>(null);
  const [quoteIdx, setQuoteIdx] = useState<number>(() => getInitialQuoteIndex());

  const currentQuote = ENCOURAGING_QUOTES[quoteIdx];
  const handleNextQuote = () => {
    setQuoteIdx((prev) => (prev + 1) % ENCOURAGING_QUOTES.length);
  };

  useEffect(() => {
    saveDraftConfig(draftConfig);
  }, [draftConfig]);

  useEffect(() => {
    saveActiveSession(activeSession);
  }, [activeSession]);

  useEffect(() => {
    saveHistorySessions(history);
  }, [history]);

  const handleStartSession = (config: StrategyConfig) => {
    const newSession = createSession(config, 'live');
    setDraftConfig(config);
    setActiveSession(newSession);
    setLastEndedNotice(null);
    setConfirmEndOpen(false);
    setTab('live');
  };

  const handleUpdateSession = (updated: SessionRecord) => {
    setActiveSession(updated);
    if (updated.status !== 'active') {
      setHistory((prev) => upsertSessionInHistory(prev, updated));
    }
  };

  const handleConfirmEndSession = () => {
    if (!activeSession) {
      setConfirmEndOpen(false);
      return;
    }
    const finalized =
      activeSession.status === 'active' ? stopSession(activeSession) : activeSession;
    setHistory((prev) => upsertSessionInHistory(prev, finalized));
    setLastEndedNotice(
      `Đã lưu phiên ${finalized.id} (${getStatusLabel(finalized.status)} · ${formatMoney(
        finalized.currentBalance
      )} · ${finalized.rounds.length} ván). Bạn có thể nhập vốn và tiền mỗi tay mới bên dưới.`
    );
    setActiveSession(null);
    setConfirmEndOpen(false);
    setTab('live');
  };

  const handleStartNewFromEnded = () => {
    if (activeSession && activeSession.status !== 'active') {
      setHistory((prev) => upsertSessionInHistory(prev, activeSession));
    }
    setActiveSession(null);
    setLastEndedNotice(null);
    setTab('live');
  };

  const handleDeleteHistorySession = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearAllHistory = () => {
    setHistory([]);
  };

  const navItems: Array<{ id: AppTab; label: string; Icon: typeof NotebookPen }> = [
    { id: 'live', label: 'Ghi phiên', Icon: NotebookPen },
    { id: 'simulate', label: 'Mô phỏng', Icon: FlaskConical },
    { id: 'history', label: 'Lịch sử', Icon: History },
    { id: 'rules', label: 'Quy tắc', Icon: BookOpen },
  ];

  const isSessionRunning = activeSession?.status === 'active';

  return (
    <div className="min-h-screen flex flex-col notebook-grid text-ink">
      {/* 3-Zone Top Bar Contract (compact 2-zone on mobile + bottom nav) */}
      <header className="sticky top-0 z-20 border-b border-rule bg-sheet/95 backdrop-blur-xs">
        <div className="mx-auto flex h-12 md:h-14 max-w-[1320px] items-center justify-between gap-4 md:gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => setTab('live')}
            className="font-display text-base font-bold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sổ Tay Vốn
          </button>

          {/* Zone 2: 4 clean single-line navigation links (Desktop) */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Điều hướng chính">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-ink' : 'text-ink-subtle hover:text-ink'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-pen" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            {isSessionRunning ? (
              <button
                type="button"
                onClick={() => setConfirmEndOpen(true)}
                className="rounded-lg border border-rule-strong bg-sheet px-3.5 py-2 md:py-1.5 text-xs font-medium text-ink transition-colors hover:border-loss/50 hover:text-loss whitespace-nowrap shrink-0 cursor-pointer"
              >
                Kết thúc phiên
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartNewFromEnded}
                className="rounded-lg bg-pen px-3.5 py-2 md:py-1.5 text-xs font-medium text-white transition-colors hover:bg-pen-hover whitespace-nowrap shrink-0 cursor-pointer"
              >
                Phiên mới
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-3.5 py-4 pb-24 sm:px-6 sm:py-8 md:pb-8">
        <div className="mb-4 sm:mb-5 flex items-start sm:items-center justify-between gap-3 border-b border-rule pb-3 text-xs sm:text-sm text-ink-muted">
          <p className="italic leading-relaxed">{currentQuote}</p>
          <button
            type="button"
            onClick={handleNextQuote}
            className="text-xs font-medium text-ink-subtle transition-colors hover:text-pen whitespace-nowrap shrink-0 cursor-pointer pt-0.5 sm:pt-0"
          >
            Đổi lời chúc
          </button>
        </div>

        {tab === 'live' &&
          (activeSession ? (
            <LiveSessionView
              session={activeSession}
              onUpdateSession={handleUpdateSession}
              onRequestEndSession={() => setConfirmEndOpen(true)}
              onStartNewSession={handleStartNewFromEnded}
            />
          ) : (
            <NewSessionSetup
              initialConfig={draftConfig}
              onStartSession={handleStartSession}
              lastEndedNotice={lastEndedNotice}
            />
          ))}

        {tab === 'simulate' && (
          <SimulatorView sourceConfig={activeSession ? activeSession.config : draftConfig} />
        )}

        {tab === 'history' && (
          <HistoryView
            sessions={history}
            onDeleteSession={handleDeleteHistorySession}
            onClearAll={handleClearAllHistory}
            onGoToLive={() => setTab('live')}
          />
        )}

        {tab === 'rules' && <RulesView />}
      </main>

      {/* Inline confirmation modal to end locked active session */}
      {confirmEndOpen && activeSession && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-ink/35 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="end-session-title"
        >
          <div className="w-full max-w-md rounded-xl border border-rule bg-sheet p-6 shadow-xl">
            <h2 id="end-session-title" className="text-base font-semibold text-ink">
              Kết thúc phiên {activeSession.id}?
            </h2>
            <p className="mt-2 text-sm text-ink-muted leading-relaxed">
              Phiên hiện tại đang có{' '}
              <strong className="font-mono text-ink">{formatMoney(activeSession.currentBalance)}</strong>{' '}
              sau <strong className="font-mono text-ink">{activeSession.rounds.length}</strong> ván.
              Sau khi kết thúc, phiên sẽ được lưu vào <strong>Lịch sử</strong> và bạn có thể nhập vốn cùng mức tiền mỗi tay mới.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmEndOpen(false)}
                className="rounded-lg border border-rule px-4 py-2 text-sm font-medium text-ink-muted hover:text-ink cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmEndSession}
                className="rounded-lg bg-loss px-4 py-2 text-sm font-medium text-white hover:bg-red-700 cursor-pointer"
              >
                Kết thúc & lưu phiên
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="hidden md:block border-t border-rule bg-sheet/80">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-xs text-ink-subtle sm:px-6">
          <span>Sổ Tay Vốn · Lưu lịch sử cục bộ trên trình duyệt</span>
          <span>Mỗi ván 3 xúc xắc độc lập 50/50 · Chơi có kỷ luật</span>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-20 border-t border-rule bg-sheet/95 backdrop-blur-xs pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-14">
          {navItems.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-pen' : 'text-ink-subtle hover:text-ink'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.2 : 1.75} />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
