import { Check, Copy, Dices, Lock, RotateCcw, Undo2 } from 'lucide-react';
import { useState } from 'react';
import {
  applyRoundOutcome,
  calculateStakeForState,
  computeAutoLadder,
  computeStreakStats,
  formatMoney,
  formatRollText,
  formatSignedMoney,
  formatTimeOnly,
  getStatusLabel,
  roundMoney,
  undoLastRound,
} from '../lib/strategy';
import type { DiceRollResult, RoundOutcome, SessionRecord } from '../lib/types';
import { DiceIcon } from './DiceIcon';
import { EquityChart } from './EquityChart';

interface LiveSessionViewProps {
  session: SessionRecord;
  onUpdateSession: (updated: SessionRecord) => void;
  onRequestEndSession: () => void;
  onStartNewSession: () => void;
}

export function LiveSessionView({
  session,
  onUpdateSession,
  onRequestEndSession,
  onStartNewSession,
}: LiveSessionViewProps) {
  const [isRolling, setIsRolling] = useState(false);
  const [rollError, setRollError] = useState<string | null>(null);
  const [copiedRoll, setCopiedRoll] = useState(false);
  const [rollAnimKey, setRollAnimKey] = useState(0);

  const isActive = session.status === 'active';
  const stakeInfo = calculateStakeForState(session.config, session.currentStep, session.currentBalance);
  const netMultiplier = Math.max(0.01, session.config.payoutRatio - 1);
  const projectedWinDelta = roundMoney(stakeInfo.stake * netMultiplier);
  const projectedLossDelta = roundMoney(-stakeInfo.stake);

  const netProfit = roundMoney(session.currentBalance - session.config.initialCapital);
  const progressPct = Math.min(
    100,
    Math.max(
      0,
      ((session.currentBalance - session.config.initialCapital) /
        Math.max(1, session.config.targetCapital - session.config.initialCapital)) *
        100
    )
  );

  // Preview next stakes for win/loss verification buttons
  const previewWinSession = isActive ? applyRoundOutcome(session, 'win') : null;
  const previewLossSession = isActive ? applyRoundOutcome(session, 'loss') : null;
  const nextStakeIfWin =
    previewWinSession && previewWinSession.status === 'active'
      ? calculateStakeForState(session.config, previewWinSession.currentStep, previewWinSession.currentBalance)
      : null;
  const nextStakeIfLoss =
    previewLossSession && previewLossSession.status === 'active'
      ? calculateStakeForState(session.config, previewLossSession.currentStep, previewLossSession.currentBalance)
      : null;

  const ladder = computeAutoLadder(session.config);
  const h1Label = session.config.stakeMode === 'auto' ? ladder.hand1.applied : session.config.hand1Stake;
  const h2Label = session.config.stakeMode === 'auto' ? ladder.hand2.applied : session.config.hand2Stake;
  const h3Label = session.config.stakeMode === 'auto' ? ladder.hand3.applied : session.config.hand3Stake;

  const chartPoints = [session.config.initialCapital, ...session.rounds.map((r) => r.balanceAfter)];
  const pendingRoll = session.pendingRoll ?? null;

  const handleRollPython = async () => {
    if (!isActive || isRolling) return;
    setIsRolling(true);
    setRollError(null);
    setCopiedRoll(false);

    try {
      const response = await fetch('/api/roll', { cache: 'no-store' });
      const payload = await response.json();
      if (!response.ok || payload.error) {
        throw new Error(payload.error || 'Không thể chạy script Python.');
      }
      const roll = payload as DiceRollResult;
      onUpdateSession({ ...session, pendingRoll: roll });
      setRollAnimKey((k) => k + 1);
    } catch (err) {
      setRollError(err instanceof Error ? err.message : 'Lỗi kết nối tới máy chủ Python.');
    } finally {
      setIsRolling(false);
    }
  };

  const handleConfirmOutcome = (outcome: RoundOutcome, attachRoll: boolean) => {
    if (!isActive) return;
    const updated = applyRoundOutcome(session, outcome, attachRoll ? pendingRoll : null);
    onUpdateSession(updated);
    setRollError(null);
    setCopiedRoll(false);
  };

  const handleDiscardPendingRoll = () => {
    onUpdateSession({ ...session, pendingRoll: null });
    setCopiedRoll(false);
  };

  const handleCopyRoll = async () => {
    if (!pendingRoll) return;
    try {
      await navigator.clipboard.writeText(formatRollText(pendingRoll));
      setCopiedRoll(true);
      setTimeout(() => setCopiedRoll(false), 1800);
    } catch {
      setCopiedRoll(false);
    }
  };

  const handleUndo = () => {
    if (session.rounds.length === 0) return;
    onUpdateSession(undoLastRound(session));
  };

  const streakStats = computeStreakStats(session.rounds);

  return (
    <div className="space-y-6">
      {/* Completion Banner when target hit or busted */}
      {!isActive && (
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border px-5 py-4 ${
            session.status === 'won_target'
              ? 'border-gain/30 bg-gain/5'
              : session.status === 'busted'
                ? 'border-loss/30 bg-loss/5'
                : 'border-rule-strong bg-sheet'
          }`}
        >
          <div>
            <div className="text-base font-semibold text-ink">
              {session.status === 'won_target'
                ? `Đã đạt mục tiêu chốt lời (${formatMoney(session.currentBalance)})`
                : session.status === 'busted'
                  ? 'Phiên đã hết vốn (0đ)'
                  : `Phiên đã kết thúc (${getStatusLabel(session.status)})`}
            </div>
            <div className="mt-1 text-sm text-ink-muted font-mono tabular-nums">
              {session.rounds.length} ván · Lãi/lỗ {formatSignedMoney(netProfit)} · Chuỗi thua tối đa{' '}
              {session.maxLossStreak} · Đã lưu vào Lịch sử
            </div>
          </div>
          <div className="flex items-center gap-2">
            {session.rounds.length > 0 && (
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-sheet px-3.5 py-2 text-xs font-medium text-ink-muted hover:border-rule-strong hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Hoàn tác
              </button>
            )}
            <button
              type="button"
              onClick={onStartNewSession}
              className="rounded-lg bg-pen px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-pen-hover whitespace-nowrap shrink-0 cursor-pointer"
            >
              Mở phiên mới
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[430px_1fr] items-start">
        {/* LEFT COLUMN: Active Session Controls & Python Dice Roller */}
        <div className="space-y-6">
          {/* Locked Balance & Current Hand Card */}
          <section className="rounded-xl border border-rule bg-sheet">
            <div className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                <Lock className="h-3.5 w-3.5" />
                <span>Cấu hình đã khóa · Mã {session.id}</span>
              </div>
              {isActive && (
                <button
                  type="button"
                  onClick={onRequestEndSession}
                  className="text-xs font-medium text-ink-subtle hover:text-loss transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Kết thúc để đổi vốn
                </button>
              )}
            </div>

            <div className="px-5 py-5 space-y-5">
              {/* Balance readout */}
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs font-medium text-ink-subtle">Số dư hiện tại</span>
                  <span
                    className={`font-mono text-xs font-medium tabular-nums ${
                      netProfit > 0 ? 'text-gain' : netProfit < 0 ? 'text-loss' : 'text-ink-subtle'
                    }`}
                  >
                    {formatSignedMoney(netProfit)}
                  </span>
                </div>
                <div className="mt-1 font-mono text-4xl font-semibold tracking-tight tabular-nums text-ink">
                  {formatMoney(session.currentBalance)}
                </div>

                {/* Progress to target */}
                <div className="mt-3">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper">
                    <div
                      className={`h-full transition-transform duration-200 origin-left ${
                        session.status === 'won_target'
                          ? 'bg-gain'
                          : session.status === 'busted'
                            ? 'bg-loss'
                            : 'bg-pen'
                      }`}
                      style={{ transform: `scaleX(${Math.max(0.02, progressPct / 100)})` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs font-mono tabular-nums text-ink-subtle">
                    <span>Đầu: {formatMoney(session.config.initialCapital)}</span>
                    <span>Mục tiêu: {formatMoney(session.config.targetCapital)}</span>
                  </div>
                </div>
              </div>

              {/* Locked hand progression strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 sm:gap-0 border-y border-rule py-3 text-center">
                {[
                  { key: 'tay1', label: 'Tay 1', value: formatMoney(h1Label) },
                  { key: 'tay2', label: 'Tay 2', value: formatMoney(h2Label) },
                  { key: 'tay3', label: 'Tay 3', value: formatMoney(h3Label) },
                  {
                    key: 'go50',
                    label: 'Gỡ BBB',
                    value:
                      session.config.bbbMode === 'percent'
                        ? `${session.config.bbbPercent}%`
                        : formatMoney(session.config.bbbFixedStake),
                  },
                ].map((item) => {
                  const active = isActive && session.currentStep === item.key;
                  const isRecover = item.key === 'go50';
                  return (
                    <div
                      key={item.key}
                      className={`px-1 py-1 rounded-md transition-colors ${
                        active ? (isRecover ? 'bg-recover/10' : 'bg-pen/8') : ''
                      }`}
                    >
                      <div
                        className={`text-[11px] font-medium ${
                          active
                            ? isRecover
                              ? 'text-recover'
                              : 'text-pen'
                            : 'text-ink-subtle'
                        }`}
                      >
                        {item.label}
                      </div>
                      <div
                        className={`mt-0.5 font-mono text-xs font-semibold tabular-nums ${
                          active ? 'text-ink' : 'text-ink-muted'
                        }`}
                      >
                        {item.value}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Active stake readout */}
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-ink-subtle">
                    {isActive ? 'Tiền cược ván này' : 'Trạng thái phiên'}
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span
                      className={`font-mono text-2xl font-semibold tabular-nums ${
                        isActive && session.currentStep === 'go50' ? 'text-recover' : 'text-ink'
                      }`}
                    >
                      {isActive ? formatMoney(stakeInfo.stake) : getStatusLabel(session.status)}
                    </span>
                    {isActive && (
                      <span className="text-xs font-medium text-ink-muted">
                        · {stakeInfo.stepLabel}
                      </span>
                    )}
                  </div>
                  {isActive && (stakeInfo.isRoundedToTen || stakeInfo.isAllInCapped) && (
                    <div className="mt-0.5 font-mono text-xs tabular-nums text-ink-subtle">
                      {stakeInfo.isAllInCapped
                        ? `Giới hạn theo số dư còn lại (công thức ${formatMoney(stakeInfo.rawStake)})`
                        : `Làm tròn chục đ (gốc ${formatMoney(stakeInfo.rawStake)})`}
                    </div>
                  )}
                </div>

                <div className="text-right">
                  <div className="text-xs text-ink-subtle">Chuỗi thua</div>
                  <div
                    className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                      session.currentLossStreak >= 3
                        ? 'text-recover'
                        : session.currentLossStreak > 0
                          ? 'text-loss'
                          : 'text-ink-muted'
                    }`}
                  >
                    {session.currentLossStreak}/3{' '}
                    {session.currentLossStreak > 0 ? 'B'.repeat(Math.min(3, session.currentLossStreak)) : '—'}
                  </div>
                </div>
              </div>

              {/* Static locked meta line */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-subtle font-mono tabular-nums">
                <span>Tỷ lệ 1:{session.config.payoutRatio}</span>
                <span aria-hidden="true">·</span>
                <span>{session.config.stakeMode === 'auto' ? 'Tự động nhân' : 'Nhập tay cố định'}</span>
                <span aria-hidden="true">·</span>
                <span>{session.config.roundToTenEnabled ? 'Làm tròn chục đ' : 'Không làm tròn'}</span>
              </div>
            </div>
          </section>

          {/* Python 3-Dice Roller & Verification Card */}
          <section className="rounded-xl border border-rule bg-sheet">
            <div className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-ink">Gieo quẻ 3 xúc xắc Python</h2>
                <p className="text-xs text-ink-subtle">
                  Xỉu 3–10 · Tài 11–18 · Mốc vào lúc 10s–40s
                </p>
              </div>
              {pendingRoll && (
                <button
                  type="button"
                  onClick={handleCopyRoll}
                  className="inline-flex items-center gap-1 rounded-md border border-rule px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:border-rule-strong hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedRoll ? <Check className="h-3.5 w-3.5 text-gain" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedRoll ? 'Đã chép' : 'Sao chép'}
                </button>
              )}
            </div>

            <div className="px-5 py-5 space-y-4">
              {rollError && (
                <div className="rounded-lg border border-loss/30 bg-loss/5 px-3.5 py-2.5 text-xs text-loss">
                  {rollError}
                </div>
              )}

              {/* Rolled dice result display */}
              {pendingRoll ? (
                <div className="space-y-4">
                  <div className="flex flex-col items-center sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 rounded-lg border border-rule bg-paper px-4 py-4">
                    <div key={rollAnimKey} className="flex items-center gap-2.5">
                      {pendingRoll.dice.map((val, idx) => (
                        <DiceIcon key={idx} value={val} size="lg" animate />
                      ))}
                    </div>

                    <div className="text-center sm:text-right">
                      <div className="text-2xl font-bold tracking-tight text-ink">
                        {pendingRoll.sideLabel}{' '}
                        <span className="font-mono text-base font-medium tabular-nums text-ink-muted">
                          ({pendingRoll.total}đ)
                        </span>
                      </div>
                      <div className="mt-1 font-mono text-base font-semibold tabular-nums text-pen">
                        {pendingRoll.entryLabel}
                      </div>
                      <div className="mt-0.5 text-[11px] font-mono text-ink-subtle tabular-nums">
                        {pendingRoll.dice.join(' + ')} = {pendingRoll.total}
                        {pendingRoll.isTriple ? ' · Bộ ba' : ''} · Python {pendingRoll.pythonVersion}
                      </div>
                    </div>
                  </div>

                  {/* Required Verification Step AFTER random */}
                  {isActive && (
                    <div className="space-y-3 rounded-lg border border-pen/25 bg-pen/[0.03] px-4 py-3.5">
                      <div className="text-xs font-medium text-ink">
                        Kiểm tra kết quả thực tế ván #{session.rounds.length + 1} để cộng/trừ vốn:
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => handleConfirmOutcome('win', true)}
                          className="min-h-[52px] rounded-lg bg-gain px-3 py-2.5 text-center text-sm font-medium text-white transition-colors hover:bg-green-700 cursor-pointer"
                        >
                          <div>Thắng</div>
                          <div className="font-mono text-[11px] font-normal tabular-nums opacity-90">
                            {formatSignedMoney(projectedWinDelta)}
                            {nextStakeIfWin ? ` · sau ${formatMoney(nextStakeIfWin.stake)}` : ' · Chốt lời'}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmOutcome('loss', true)}
                          className="min-h-[52px] rounded-lg bg-loss px-3 py-2.5 text-center text-sm font-medium text-white transition-colors hover:bg-red-700 cursor-pointer"
                        >
                          <div>Thua</div>
                          <div className="font-mono text-[11px] font-normal tabular-nums opacity-90">
                            {formatSignedMoney(projectedLossDelta)}
                            {nextStakeIfLoss ? ` · sau ${formatMoney(nextStakeIfLoss.stake)}` : ' · Hết vốn'}
                          </div>
                        </button>
                      </div>

                      <div className="flex items-center justify-between text-xs text-ink-subtle pt-0.5">
                        <button
                          type="button"
                          onClick={handleRollPython}
                          disabled={isRolling}
                          className="hover:text-pen hover:underline disabled:opacity-50 cursor-pointer"
                        >
                          Gieo lại quẻ khác
                        </button>
                        <button
                          type="button"
                          onClick={handleDiscardPendingRoll}
                          className="hover:text-ink hover:underline cursor-pointer"
                        >
                          Bỏ qua quẻ này
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={handleRollPython}
                    disabled={!isActive || isRolling}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-pen px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-pen-hover disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    <Dices className="h-4 w-4" />
                    {isRolling ? 'Đang chạy Python...' : 'Gieo quẻ Python (10s–40s)'}
                  </button>

                  {isActive && (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center justify-between text-xs text-ink-subtle">
                        <span>Hoặc ghi trực tiếp kết quả ván #{session.rounds.length + 1}:</span>
                        {session.rounds.length > 0 && (
                          <button
                            type="button"
                            onClick={handleUndo}
                            className="inline-flex items-center gap-1 text-ink-muted hover:text-ink cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Hoàn tác
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => handleConfirmOutcome('win', false)}
                          className="min-h-[52px] rounded-lg border border-gain/35 bg-gain/5 px-3 py-2.5 text-center text-sm font-semibold text-gain transition-colors hover:bg-gain/10 cursor-pointer"
                        >
                          <div>Ghi Thắng</div>
                          <div className="font-mono text-[11px] font-normal tabular-nums text-ink-muted">
                            {formatSignedMoney(projectedWinDelta)} → lần sau{' '}
                            {nextStakeIfWin ? formatMoney(nextStakeIfWin.stake) : 'Chốt lời'}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmOutcome('loss', false)}
                          className="min-h-[52px] rounded-lg border border-loss/35 bg-loss/5 px-3 py-2.5 text-center text-sm font-semibold text-loss transition-colors hover:bg-loss/10 cursor-pointer"
                        >
                          <div>Ghi Thua</div>
                          <div className="font-mono text-[11px] font-normal tabular-nums text-ink-muted">
                            {formatSignedMoney(projectedLossDelta)} → lần sau{' '}
                            {nextStakeIfLoss ? formatMoney(nextStakeIfLoss.stake) : 'Hết vốn'}
                          </div>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Live Chart & Round Ledger Table */}
        <div className="space-y-6 min-w-0">
          {/* Equity Chart Card */}
          <section className="rounded-xl border border-rule bg-sheet px-5 py-4">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">Diễn biến vốn theo từng ván</h2>
              <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-ink-subtle">
                <span>Cao nhất: {formatMoney(session.peakBalance)}</span>
                <span aria-hidden="true">·</span>
                <span>Thấp nhất: {formatMoney(session.minBalance)}</span>
              </div>
            </div>
            <EquityChart
              mode="single"
              points={chartPoints}
              initialCapital={session.config.initialCapital}
              targetCapital={session.config.targetCapital}
            />
          </section>

          {/* Read-only T/X Streak Statistics Strip */}
          <section className="rounded-xl border border-rule bg-sheet px-5 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <h2 className="text-sm font-semibold text-ink">Thống kê cầu Tài / Xỉu</h2>
                <span className="text-xs text-ink-subtle">· Chỉ tham khảo</span>
              </div>
              {streakStats.totalRolls > 0 ? (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono tabular-nums text-ink-muted">
                  <span>
                    Tài {streakStats.taiCount} ({streakStats.taiPct.toFixed(0)}%)
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Xỉu {streakStats.xiuCount} ({streakStats.xiuPct.toFixed(0)}%)
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Bệt max: T{streakStats.maxTaiStreak} / X{streakStats.maxXiuStreak}
                  </span>
                </div>
              ) : (
                <span className="text-xs text-ink-subtle">Chưa có ván gieo quẻ Python</span>
              )}
            </div>

            {streakStats.totalRolls > 0 ? (
              <div className="mt-3 space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {streakStats.recentSides.map((item) => (
                    <span
                      key={item.index}
                      title={`Ván #${item.index}: ${item.side === 'tai' ? 'Tài' : 'Xỉu'} (${item.total}) · ${item.entryLabel}`}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-md border font-mono text-xs font-semibold ${
                        item.side === 'tai'
                          ? 'border-ink/20 bg-ink text-white'
                          : 'border-rule-strong bg-paper text-ink'
                      }`}
                    >
                      {item.side === 'tai' ? 'T' : 'X'}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-ink-subtle">
                  {streakStats.currentSide && streakStats.currentLength >= 2
                    ? `Hiện tại: bệt ${streakStats.currentLength} ván ${streakStats.currentSide === 'tai' ? 'Tài' : 'Xỉu'}. `
                    : ''}
                  Lưu ý xác suất: mỗi ván gieo 3 xúc xắc vẫn độc lập 50/50 — lịch sử T/X không làm thay đổi tỷ lệ ván sau.
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-ink-subtle">
                Dải T/X sẽ tự ghi nhận khi bạn xác nhận kết quả sau mỗi lần gieo quẻ Python.
              </p>
            )}
          </section>

          {/* Ledger Table */}
          <section className="rounded-xl border border-rule bg-sheet overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
              <div className="flex items-center gap-2 text-sm">
                <h2 className="font-semibold text-ink">Sổ ghi từng ván</h2>
                <span className="font-mono text-xs text-ink-subtle tabular-nums">
                  · {session.rounds.length} ván
                </span>
              </div>
              {session.rounds.length > 0 && isActive && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Hoàn tác ván cuối
                </button>
              )}
            </div>

            {session.rounds.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-sm font-medium text-ink">Chưa có ván nào được ghi</p>
                <p className="mt-1 text-xs text-ink-subtle">
                  Bấm <strong>Gieo quẻ Python</strong> rồi xác nhận Thắng/Thua, hoặc dùng nút ghi trực tiếp ở cột trái.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="md:hidden divide-y divide-rule">
                  {[...session.rounds].reverse().map((r) => (
                    <div key={r.index} className="px-4 py-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono tabular-nums text-ink-subtle">#{r.index}</span>
                          <span className={`font-semibold ${r.step === 'go50' ? 'text-recover' : 'text-ink'}`}>
                            {r.stepLabel}
                          </span>
                          <span className="text-ink-subtle">·</span>
                          <span className={`font-semibold ${r.outcome === 'win' ? 'text-gain' : 'text-loss'}`}>
                            {r.outcome === 'win' ? 'Thắng' : 'Thua'}
                          </span>
                        </div>
                        <span
                          className={`font-mono text-sm font-semibold tabular-nums ${
                            r.delta >= 0 ? 'text-gain' : 'text-loss'
                          }`}
                        >
                          {formatSignedMoney(r.delta)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs font-mono tabular-nums text-ink-muted">
                        <span>
                          Cược {formatMoney(r.stake)}
                          {r.isRoundedToTen ? ` (gốc ${formatMoney(r.rawStake)})` : ''}
                        </span>
                        <span>
                          Dư <strong className="text-ink">{formatMoney(r.balanceAfter)}</strong> · Sau{' '}
                          {r.balanceAfter >= session.config.targetCapital
                            ? 'Chốt lời'
                            : r.balanceAfter <= 0
                              ? 'Hết vốn'
                              : formatMoney(r.nextStake)}
                        </span>
                      </div>

                      {r.roll && (
                        <div className="text-[11px] font-mono tabular-nums text-ink-subtle">
                          <span className="font-sans font-medium text-ink">{r.roll.sideLabel}</span>{' '}
                          ({r.roll.dice.join('+')}={r.roll.total}) · {r.roll.entryLabel}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Desktop Ledger Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-rule bg-paper text-ink-subtle">
                        <th className="py-2.5 pl-5 pr-2 font-medium">#</th>
                        <th className="py-2.5 px-2 font-medium">Giai đoạn</th>
                        <th className="py-2.5 px-2 text-right font-medium">Cược</th>
                        <th className="py-2.5 px-2 font-medium">Quẻ Python</th>
                        <th className="py-2.5 px-2 font-medium">Kết quả</th>
                        <th className="py-2.5 px-2 text-right font-medium">Biến động</th>
                        <th className="py-2.5 px-2 text-right font-medium">Số dư sau</th>
                        <th className="py-2.5 pl-2 pr-5 text-right font-medium">Lần sau</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule">
                      {[...session.rounds].reverse().map((r) => (
                        <tr key={r.index} className="hover:bg-paper/60 transition-colors">
                          <td className="py-2.5 pl-5 pr-2 font-mono tabular-nums text-ink-subtle">
                            {r.index}
                            <div className="text-[10px] text-ink-subtle/75">{formatTimeOnly(r.timestamp)}</div>
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <span
                              className={`font-medium ${
                                r.step === 'go50' ? 'text-recover' : 'text-ink'
                              }`}
                            >
                              {r.stepLabel}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-ink whitespace-nowrap">
                            <div>{formatMoney(r.stake)}</div>
                            {r.isRoundedToTen && (
                              <div className="text-[10px] text-ink-subtle">gốc {formatMoney(r.rawStake)}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap font-mono tabular-nums text-ink-muted">
                            {r.roll ? (
                              <div>
                                <span className="font-sans font-medium text-ink">{r.roll.sideLabel}</span>{' '}
                                {r.roll.total} · {r.roll.entryLabel}
                              </div>
                            ) : (
                              <span className="text-ink-subtle">Ghi tay</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <span
                              className={`font-medium ${
                                r.outcome === 'win' ? 'text-gain' : 'text-loss'
                              }`}
                            >
                              {r.outcome === 'win' ? 'Thắng' : 'Thua'}
                            </span>
                          </td>
                          <td
                            className={`py-2.5 px-2 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                              r.delta >= 0 ? 'text-gain' : 'text-loss'
                            }`}
                          >
                            {formatSignedMoney(r.delta)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold text-ink whitespace-nowrap">
                            {formatMoney(r.balanceAfter)}
                          </td>
                          <td className="py-2.5 pl-2 pr-5 text-right font-mono tabular-nums text-ink-muted whitespace-nowrap">
                            {r.balanceAfter >= session.config.targetCapital
                              ? 'Chốt lời'
                              : r.balanceAfter <= 0
                                ? 'Hết vốn'
                                : formatMoney(r.nextStake)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
