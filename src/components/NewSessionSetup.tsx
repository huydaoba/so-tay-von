import { Lock, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import {
  computeAutoLadder,
  DEFAULT_STRATEGY_CONFIG,
  formatMoney,
  roundMoney,
  roundToTen,
  validateConfig,
} from '../lib/strategy';
import type { StrategyConfig } from '../lib/types';

interface NewSessionSetupProps {
  initialConfig: StrategyConfig;
  onStartSession: (config: StrategyConfig) => void;
  lastEndedNotice?: string | null;
}

export function NewSessionSetup({
  initialConfig,
  onStartSession,
  lastEndedNotice,
}: NewSessionSetupProps) {
  const [config, setConfig] = useState<StrategyConfig>({ ...initialConfig });
  const [error, setError] = useState<string | null>(null);

  const updateNumber = (key: keyof StrategyConfig, raw: string) => {
    const val = raw === '' ? 0 : Number(raw.replace(',', '.'));
    setConfig((prev) => ({ ...prev, [key]: Number.isFinite(val) ? val : 0 }));
    setError(null);
  };

  const ladder = computeAutoLadder(config);
  const exampleBbbLossBalance = Math.max(
    0,
    roundMoney(config.initialCapital - (config.stakeMode === 'manual' ? config.hand1Stake : ladder.hand1.applied) * 3)
  );
  const exampleBbbRaw = roundMoney((exampleBbbLossBalance * config.bbbPercent) / 100);
  const exampleBbbApplied =
    config.bbbMode === 'fixed'
      ? config.bbbFixedStake
      : config.roundToTenEnabled && exampleBbbRaw >= 5
        ? roundToTen(exampleBbbRaw)
        : exampleBbbRaw;

  const applyTargetMultiplier = (multiplier: number) => {
    const base = config.initialCapital > 0 ? config.initialCapital : 100;
    setConfig((prev) => ({ ...prev, targetCapital: roundMoney(base * multiplier) }));
    setError(null);
  };

  const handleResetDefault = () => {
    setConfig({ ...DEFAULT_STRATEGY_CONFIG });
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateConfig(config);
    if (validationError) {
      setError(validationError);
      return;
    }
    onStartSession(config);
  };

  return (
    <div className="mx-auto max-w-3xl">
      {lastEndedNotice && (
        <div className="mb-6 rounded-lg border border-rule-strong bg-sheet px-4 py-3 text-sm text-ink-muted">
          {lastEndedNotice}
        </div>
      )}

      <div className="rounded-xl border border-rule bg-sheet">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule px-4 py-4 sm:px-6 sm:py-5">
          <div>
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-ink">Thiết lập phiên mới</h1>
            <p className="mt-1 text-xs sm:text-sm text-ink-muted">
              Nhập vốn khởi đầu và số tiền từng tay (đ). Thông số sẽ được khóa cố định trong suốt phiên.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetDefault}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rule px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-rule-strong hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Mặc định 100đ → 200đ
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6 px-4 py-5 sm:px-6 sm:py-6">
          {/* Capital & Target */}
          <div className="grid gap-5 sm:grid-cols-3">
            <div>
              <label htmlFor="initialCapital" className="block text-sm font-medium text-ink">
                Vốn khởi đầu (đ)
              </label>
              <div className="relative mt-1.5">
                <input
                  id="initialCapital"
                  type="number"
                  step="any"
                  min="1"
                  value={config.initialCapital || ''}
                  onChange={(e) => updateNumber('initialCapital', e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2.5 pr-9 font-mono text-base sm:text-sm tabular-nums text-ink outline-none transition-colors focus:border-pen focus:bg-sheet"
                  placeholder="100"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-subtle">
                  đ
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="targetCapital" className="block text-sm font-medium text-ink">
                Mục tiêu chốt lời (đ)
              </label>
              <div className="relative mt-1.5">
                <input
                  id="targetCapital"
                  type="number"
                  step="any"
                  min="1"
                  value={config.targetCapital || ''}
                  onChange={(e) => updateNumber('targetCapital', e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2.5 pr-9 font-mono text-base sm:text-sm tabular-nums text-ink outline-none transition-colors focus:border-pen focus:bg-sheet"
                  placeholder="200"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-subtle">
                  đ
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-xs text-ink-subtle">
                <span>Nhanh:</span>
                <button
                  type="button"
                  onClick={() => applyTargetMultiplier(1.5)}
                  className="font-mono hover:text-pen hover:underline cursor-pointer"
                >
                  +50%
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => applyTargetMultiplier(2)}
                  className="font-mono hover:text-pen hover:underline cursor-pointer"
                >
                  +100%
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => applyTargetMultiplier(3)}
                  className="font-mono hover:text-pen hover:underline cursor-pointer"
                >
                  +200%
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="payoutRatio" className="block text-sm font-medium text-ink">
                Tỷ lệ trả thưởng
              </label>
              <div className="relative mt-1.5">
                <input
                  id="payoutRatio"
                  type="number"
                  step="0.01"
                  min="1.01"
                  value={config.payoutRatio || ''}
                  onChange={(e) => updateNumber('payoutRatio', e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2.5 pl-7 font-mono text-base sm:text-sm tabular-nums text-ink outline-none transition-colors focus:border-pen focus:bg-sheet"
                  placeholder="1.98"
                />
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-subtle">
                  1:
                </span>
              </div>
              <p className="mt-1.5 text-xs text-ink-subtle font-mono tabular-nums">
                Lãi ròng +{Math.max(0, roundMoney((config.payoutRatio - 1) * 100))}% / ván thắng
              </p>
            </div>
          </div>

          <hr className="border-rule" />

          {/* Hand stakes */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-ink">Số tiền mỗi tay (đ)</h2>
                <p className="text-xs text-ink-subtle">
                  Anti-Martingale 3 tay: thắng đủ 3 tay tự quay lại Tay 1.
                </p>
              </div>
              <div className="inline-flex rounded-lg bg-paper p-1 border border-rule">
                <button
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, stakeMode: 'auto' }))}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    config.stakeMode === 'auto'
                      ? 'bg-sheet text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Tự động nhân
                </button>
                <button
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, stakeMode: 'manual' }))}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    config.stakeMode === 'manual'
                      ? 'bg-sheet text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Tự nhập từng tay
                </button>
              </div>
            </div>

            {config.stakeMode === 'auto' ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="hand1Auto" className="block text-xs font-medium text-ink-muted">
                    Tay 1 — Khởi điểm (đ)
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="hand1Auto"
                      type="number"
                      step="any"
                      min="1"
                      value={config.hand1Stake || ''}
                      onChange={(e) => updateNumber('hand1Stake', e.target.value)}
                      className="w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2.5 pr-9 font-mono text-base sm:text-sm tabular-nums text-ink outline-none transition-colors focus:border-pen focus:bg-sheet"
                      placeholder="10"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-subtle">
                      đ
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-rule bg-paper px-3.5 py-2.5">
                  <div className="text-xs font-medium text-ink-muted">Tay 2 (tự tính)</div>
                  <div className="mt-1 font-mono text-base font-semibold tabular-nums text-ink">
                    {formatMoney(ladder.hand2.applied)}
                  </div>
                  {config.roundToTenEnabled && Math.abs(ladder.hand2.applied - ladder.hand2.raw) >= 0.01 && (
                    <div className="text-xs font-mono tabular-nums text-ink-subtle">
                      gốc {formatMoney(ladder.hand2.raw)}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-rule bg-paper px-3.5 py-2.5">
                  <div className="text-xs font-medium text-ink-muted">Tay 3 (tự tính)</div>
                  <div className="mt-1 font-mono text-base font-semibold tabular-nums text-ink">
                    {formatMoney(ladder.hand3.applied)}
                  </div>
                  {config.roundToTenEnabled && Math.abs(ladder.hand3.applied - ladder.hand3.raw) >= 0.01 && (
                    <div className="text-xs font-mono tabular-nums text-ink-subtle">
                      gốc {formatMoney(ladder.hand3.raw)}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="hand1Manual" className="block text-xs font-medium text-ink-muted">
                    Tay 1 (đ)
                  </label>
                  <input
                    id="hand1Manual"
                    type="number"
                    step="any"
                    min="1"
                    value={config.hand1Stake || ''}
                    onChange={(e) => updateNumber('hand1Stake', e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2.5 font-mono text-base sm:text-sm tabular-nums text-ink outline-none focus:border-pen focus:bg-sheet"
                  />
                </div>
                <div>
                  <label htmlFor="hand2Manual" className="block text-xs font-medium text-ink-muted">
                    Tay 2 (đ)
                  </label>
                  <input
                    id="hand2Manual"
                    type="number"
                    step="any"
                    min="1"
                    value={config.hand2Stake || ''}
                    onChange={(e) => updateNumber('hand2Stake', e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2.5 font-mono text-base sm:text-sm tabular-nums text-ink outline-none focus:border-pen focus:bg-sheet"
                  />
                </div>
                <div>
                  <label htmlFor="hand3Manual" className="block text-xs font-medium text-ink-muted">
                    Tay 3 (đ)
                  </label>
                  <input
                    id="hand3Manual"
                    type="number"
                    step="any"
                    min="1"
                    value={config.hand3Stake || ''}
                    onChange={(e) => updateNumber('hand3Stake', e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2.5 font-mono text-base sm:text-sm tabular-nums text-ink outline-none focus:border-pen focus:bg-sheet"
                  />
                </div>
              </div>
            )}

            <label className="flex items-start gap-2.5 text-sm text-ink-muted cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={config.roundToTenEnabled}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, roundToTenEnabled: e.target.checked }))
                }
                className="mt-0.5 h-4 w-4 rounded border-rule-strong text-pen focus:ring-pen"
              />
              <span>
                Làm tròn tiền cược lần sau đến chục đ (ví dụ: <span className="font-mono">19,8đ → 20đ</span>,{' '}
                <span className="font-mono">39,6đ → 40đ</span>, <span className="font-mono">35đ → 40đ</span>)
              </span>
            </label>
          </div>

          <hr className="border-rule" />

          {/* BBB Recovery Rule */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-ink">Ván gỡ sau khi thua 3 ván liên tiếp (BBB)</h2>
                <p className="text-xs text-ink-subtle">
                  Thắng hay thua ở ván gỡ đều reset lại chu kỳ về Tay 1.
                </p>
              </div>
              <div className="inline-flex rounded-lg bg-paper p-1 border border-rule">
                <button
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, bbbMode: 'percent' }))}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    config.bbbMode === 'percent'
                      ? 'bg-sheet text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Theo % số dư
                </button>
                <button
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, bbbMode: 'fixed' }))}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    config.bbbMode === 'fixed'
                      ? 'bg-sheet text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Số tiền cố định
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {config.bbbMode === 'percent' ? (
                <div>
                  <label htmlFor="bbbPercent" className="block text-xs font-medium text-ink-muted">
                    Tỷ lệ trên số dư hiện tại (%)
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="bbbPercent"
                      type="number"
                      step="1"
                      min="1"
                      max="100"
                      value={config.bbbPercent || ''}
                      onChange={(e) => updateNumber('bbbPercent', e.target.value)}
                      className="w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2.5 pr-9 font-mono text-base sm:text-sm tabular-nums text-ink outline-none focus:border-pen focus:bg-sheet"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-subtle">
                      %
                    </span>
                  </div>
                </div>
              ) : (
                <div>
                  <label htmlFor="bbbFixed" className="block text-xs font-medium text-ink-muted">
                    Số tiền gỡ cố định (đ)
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="bbbFixed"
                      type="number"
                      step="any"
                      min="1"
                      value={config.bbbFixedStake || ''}
                      onChange={(e) => updateNumber('bbbFixedStake', e.target.value)}
                      className="w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2.5 pr-9 font-mono text-base sm:text-sm tabular-nums text-ink outline-none focus:border-pen focus:bg-sheet"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-subtle">
                      đ
                    </span>
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-rule bg-paper px-3.5 py-2.5">
                <div className="text-xs font-medium text-ink-muted">Minh họa nếu thua 3 ván đầu</div>
                <div className="mt-1 font-mono text-sm tabular-nums text-ink">
                  Còn {formatMoney(exampleBbbLossBalance)} → gỡ{' '}
                  <strong className="font-semibold text-recover">{formatMoney(exampleBbbApplied)}</strong>
                  {config.bbbMode === 'percent' &&
                    config.roundToTenEnabled &&
                    Math.abs(exampleBbbApplied - exampleBbbRaw) >= 0.01 && (
                      <span className="ml-1.5 text-xs text-ink-subtle">(gốc {formatMoney(exampleBbbRaw)})</span>
                    )}
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-loss/30 bg-loss/5 px-4 py-2.5 text-sm text-loss">
              {error}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-rule pt-5">
            <div className="flex items-center gap-2 text-xs text-ink-subtle">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>Cấu hình khóa từ đầu phiên. Muốn đổi hãy kết thúc phiên hiện tại.</span>
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] rounded-lg bg-pen px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-pen-hover whitespace-nowrap shrink-0 cursor-pointer"
            >
              Bắt đầu phiên
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
