import { Play, RefreshCw, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import {
  computeAutoLadder,
  DEFAULT_STRATEGY_CONFIG,
  formatMoney,
  formatSignedMoney,
  getPickModeLabel,
  getStatusLabel,
  runBatchSimulation,
  runComparisonSimulation,
  validateConfig,
} from '../lib/strategy';
import type {
  ComparisonSimulationResult,
  PickMode,
  SessionRecord,
  SimulationSummary,
  StrategyConfig,
} from '../lib/types';
import { EquityChart } from './EquityChart';

interface SimulatorViewProps {
  sourceConfig: StrategyConfig;
}

type SimRunMode = PickMode | 'compare';

export function SimulatorView({ sourceConfig }: SimulatorViewProps) {
  const [config, setConfig] = useState<StrategyConfig>({ ...sourceConfig });
  const [runMode, setRunMode] = useState<SimRunMode>('compare');
  const [batchSize, setBatchSize] = useState<number>(500);
  const [followK, setFollowK] = useState<number>(1);
  const [fadeK, setFadeK] = useState<number>(2);
  const [error, setError] = useState<string | null>(null);

  const [singleResult, setSingleResult] = useState<SimulationSummary | null>(null);
  const [compareResult, setCompareResult] = useState<ComparisonSimulationResult | null>(null);
  const [sampleKind, setSampleKind] = useState<'win' | 'bust'>('win');
  const [compareChartTab, setCompareChartTab] = useState<PickMode>('random');

  const updateNumber = (key: keyof StrategyConfig, raw: string) => {
    const val = raw === '' ? 0 : Number(raw.replace(',', '.'));
    setConfig((prev) => ({ ...prev, [key]: Number.isFinite(val) ? val : 0 }));
    setError(null);
  };

  const handleSyncFromActive = () => {
    setConfig({ ...sourceConfig });
    setError(null);
  };

  const handleResetDefault = () => {
    setConfig({ ...DEFAULT_STRATEGY_CONFIG });
    setError(null);
  };

  const handleRun = () => {
    const validationError = validateConfig(config);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);

    if (runMode === 'compare') {
      const res = runComparisonSimulation(config, batchSize, followK, fadeK, 200);
      setCompareResult(res);
      setSingleResult(null);
      setSampleKind(res.random.sampleWinSession ? 'win' : 'bust');
    } else {
      const threshold = runMode === 'follow' ? followK : fadeK;
      const res = runBatchSimulation(config, batchSize, {
        pickMode: runMode,
        streakThreshold: threshold,
        maxRoundsPerSession: 200,
      });
      setSingleResult(res);
      setCompareResult(null);
      setSampleKind(res.sampleWinSession ? 'win' : 'bust');
    }
  };

  const activeSummary: SimulationSummary | null =
    runMode === 'compare'
      ? compareResult
        ? compareResult[compareChartTab]
        : null
      : singleResult;

  const inspectedSession: SessionRecord | undefined = activeSummary
    ? sampleKind === 'win'
      ? activeSummary.sampleWinSession
      : activeSummary.sampleBustSession
    : undefined;

  const ladder = computeAutoLadder(config);

  const compareTakeaway = (() => {
    if (!compareResult) return null;
    const rows = [
      { label: 'Ngẫu nhiên', winRate: compareResult.random.winRate, avgPnl: compareResult.random.avgNetProfit },
      { label: `Theo cầu (≥${compareResult.followK})`, winRate: compareResult.follow.winRate, avgPnl: compareResult.follow.avgNetProfit },
      { label: `Bẻ cầu (≥${compareResult.fadeK})`, winRate: compareResult.fade.winRate, avgPnl: compareResult.fade.avgNetProfit },
    ];
    const spreadWin = Math.max(...rows.map((r) => r.winRate)) - Math.min(...rows.map((r) => r.winRate));
    const houseEdge = Math.max(0, (2 - compareResult.config.payoutRatio) / 2) * 100;
    return `Chênh lệch tỷ lệ chốt lời giữa 3 cách chọn cửa trên cùng ${compareResult.totalSessions.toLocaleString(
      'vi-VN'
    )} phiên chỉ là ${spreadWin.toFixed(1)} điểm %. Với tỷ lệ trả thưởng 1:${
      compareResult.config.payoutRatio
    } (lợi thế nhà cái ~${houseEdge.toFixed(
      1
    )}%/ván), chọn cửa Theo cầu hay Bẻ cầu đều không thay đổi xác suất độc lập 50/50 ở mỗi ván gieo.`;
  })();

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[360px_1fr] items-start">
        {/* LEFT: Simulation Config */}
        <section className="rounded-xl border border-rule bg-sheet">
          <div className="flex items-center justify-between gap-2 border-b border-rule px-5 py-3.5">
            <h1 className="text-sm font-semibold text-ink">Tham số mô phỏng</h1>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSyncFromActive}
                title="Đồng bộ từ phiên/cấu hình hiện tại"
                className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-pen whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                Đồng bộ
              </button>
              <span className="text-rule-strong" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={handleResetDefault}
                className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Gốc
              </button>
            </div>
          </div>

          <div className="space-y-4 px-5 py-5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-ink-muted">Vốn đầu (đ)</label>
                <input
                  type="number"
                  step="any"
                  value={config.initialCapital || ''}
                  onChange={(e) => updateNumber('initialCapital', e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2 font-mono text-base sm:text-sm tabular-nums text-ink outline-none focus:border-pen focus:bg-sheet"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">Mục tiêu (đ)</label>
                <input
                  type="number"
                  step="any"
                  value={config.targetCapital || ''}
                  onChange={(e) => updateNumber('targetCapital', e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2 font-mono text-base sm:text-sm tabular-nums text-ink outline-none focus:border-pen focus:bg-sheet"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-ink-muted">Tay 1 (đ)</label>
                <input
                  type="number"
                  step="any"
                  value={config.hand1Stake || ''}
                  onChange={(e) => updateNumber('hand1Stake', e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2 font-mono text-base sm:text-sm tabular-nums text-ink outline-none focus:border-pen focus:bg-sheet"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">Trả thưởng (1:x)</label>
                <input
                  type="number"
                  step="0.01"
                  value={config.payoutRatio || ''}
                  onChange={(e) => updateNumber('payoutRatio', e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-rule bg-paper px-3 py-2 font-mono text-base sm:text-sm tabular-nums text-ink outline-none focus:border-pen focus:bg-sheet"
                />
              </div>
            </div>

            <div className="rounded-lg border border-rule bg-paper px-3 py-2 text-xs font-mono tabular-nums text-ink-muted">
              {config.stakeMode === 'auto' ? (
                <span>
                  Lộ trình tay: {formatMoney(ladder.hand1.applied)} → {formatMoney(ladder.hand2.applied)} →{' '}
                  {formatMoney(ladder.hand3.applied)}
                </span>
              ) : (
                <span>
                  Nhập tay: {formatMoney(config.hand1Stake)} → {formatMoney(config.hand2Stake)} →{' '}
                  {formatMoney(config.hand3Stake)}
                </span>
              )}
              <div className="mt-0.5 text-ink-subtle">
                Gỡ BBB:{' '}
                {config.bbbMode === 'percent'
                  ? `${config.bbbPercent}% số dư`
                  : `${formatMoney(config.bbbFixedStake)} cố định`}{' '}
                · {config.roundToTenEnabled ? 'Làm tròn chục đ' : 'Không làm tròn'}
              </div>
            </div>

            <hr className="border-rule" />

            {/* Pick Mode */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-ink">Cách chọn cửa kiểm chứng</label>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-rule bg-paper p-1">
                {[
                  { id: 'compare' as const, label: 'So sánh 3 chế độ' },
                  { id: 'random' as const, label: 'Ngẫu nhiên 50/50' },
                  { id: 'follow' as const, label: 'Theo cầu' },
                  { id: 'fade' as const, label: 'Bẻ cầu' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRunMode(opt.id)}
                    className={`min-h-[40px] rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      runMode === opt.id
                        ? 'bg-sheet text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {(runMode === 'follow' || runMode === 'compare') && (
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>Theo cầu khi bệt tối thiểu:</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3].map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setFollowK(k)}
                        className={`rounded px-2 py-1 font-mono text-xs transition-colors cursor-pointer ${
                          followK === k
                            ? 'bg-ink text-white'
                            : 'bg-paper text-ink-muted hover:text-ink'
                        }`}
                      >
                        k={k}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(runMode === 'fade' || runMode === 'compare') && (
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>Bẻ cầu khi bệt tối thiểu:</span>
                  <div className="flex items-center gap-1">
                    {[2, 3, 4].map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setFadeK(k)}
                        className={`rounded px-2 py-1 font-mono text-xs transition-colors cursor-pointer ${
                          fadeK === k
                            ? 'bg-ink text-white'
                            : 'bg-paper text-ink-muted hover:text-ink'
                        }`}
                      >
                        k={k}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Batch size */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink">Số phiên chạy thử</label>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-rule bg-paper p-1">
                {[100, 500, 1000].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setBatchSize(size)}
                    className={`rounded-md py-1.5 font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                      batchSize === size
                        ? 'bg-sheet text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {size.toLocaleString('vi-VN')}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-loss/30 bg-loss/5 px-3 py-2 text-xs text-loss">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleRun}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-pen px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-pen-hover cursor-pointer"
            >
              <Play className="h-4 w-4" />
              Chạy mô phỏng
            </button>
          </div>
        </section>

        {/* RIGHT: Simulation Results */}
        <div className="space-y-6 min-w-0">
          {!activeSummary ? (
            <section className="rounded-xl border border-rule bg-sheet px-6 py-16 text-center">
              <h2 className="text-base font-semibold text-ink">Chưa có kết quả mô phỏng</h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-subtle">
                Bấm <strong>Chạy mô phỏng</strong> để kiểm thử bộ vốn Anti-Martingale làm tròn chục đ và đối chiếu trực tiếp giữa <strong>Ngẫu nhiên 50/50</strong>, <strong>Theo cầu</strong> và <strong>Bẻ cầu</strong>.
              </p>
              <button
                type="button"
                onClick={handleRun}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-pen px-5 py-2.5 text-sm font-medium text-white hover:bg-pen-hover cursor-pointer"
              >
                <Play className="h-4 w-4" />
                Chạy {batchSize.toLocaleString('vi-VN')} phiên ngay
              </button>
            </section>
          ) : (
            <>
              {/* Comparison Table when runMode === 'compare' */}
              {compareResult && (
                <section className="rounded-xl border border-rule bg-sheet overflow-hidden">
                  <div className="border-b border-rule px-5 py-3.5">
                    <h2 className="text-sm font-semibold text-ink">
                      So sánh 3 chế độ trên cùng {compareResult.totalSessions.toLocaleString('vi-VN')} phiên xúc xắc
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-subtle">
                      Cả 3 chiến thuật nhận cùng chuỗi kết quả Tài/Xỉu để loại bỏ sai số ngẫu nhiên.
                    </p>
                  </div>

                  {/* Mobile Comparison Cards */}
                  <div className="md:hidden divide-y divide-rule">
                    {[
                      { key: 'random' as const, data: compareResult.random },
                      { key: 'follow' as const, data: compareResult.follow },
                      { key: 'fade' as const, data: compareResult.fade },
                    ].map((row) => {
                      const active = compareChartTab === row.key;
                      return (
                        <button
                          key={row.key}
                          type="button"
                          onClick={() => setCompareChartTab(row.key)}
                          className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                            active ? 'bg-pen/[0.04]' : 'hover:bg-paper/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-ink">
                              {getPickModeLabel(row.key, row.key === 'follow' ? compareResult.followK : compareResult.fadeK)}
                            </span>
                            {active && <span className="text-[11px] font-medium text-pen">Đang xem biểu đồ</span>}
                          </div>
                          <div className="mt-2 grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                            <div>
                              <div className="text-[10px] font-sans text-ink-subtle">Chốt lời</div>
                              <div className="font-semibold text-gain">{row.data.winRate.toFixed(1)}%</div>
                            </div>
                            <div>
                              <div className="text-[10px] font-sans text-ink-subtle">Hết vốn</div>
                              <div className="font-semibold text-loss">{row.data.bustRate.toFixed(1)}%</div>
                            </div>
                            <div className="text-right">
                              <div className="text-[10px] font-sans text-ink-subtle">Lãi/lỗ TB</div>
                              <div className={`font-semibold ${row.data.avgNetProfit >= 0 ? 'text-gain' : 'text-loss'}`}>
                                {formatSignedMoney(row.data.avgNetProfit)}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Desktop Comparison Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-rule bg-paper text-ink-subtle">
                          <th className="py-2.5 pl-5 pr-2 font-medium">Chế độ chọn cửa</th>
                          <th className="py-2.5 px-2 text-right font-medium">Chốt lời</th>
                          <th className="py-2.5 px-2 text-right font-medium">Hết vốn</th>
                          <th className="py-2.5 px-2 text-right font-medium">Số ván TB</th>
                          <th className="py-2.5 px-2 text-right font-medium">Vốn cuối TB</th>
                          <th className="py-2.5 px-2 text-right font-medium">Lãi/lỗ TB</th>
                          <th className="py-2.5 pl-2 pr-5 text-right font-medium">Thua max</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rule">
                        {[
                          { key: 'random' as const, data: compareResult.random },
                          { key: 'follow' as const, data: compareResult.follow },
                          { key: 'fade' as const, data: compareResult.fade },
                        ].map((row) => (
                          <tr
                            key={row.key}
                            onClick={() => setCompareChartTab(row.key)}
                            className={`cursor-pointer transition-colors ${
                              compareChartTab === row.key ? 'bg-pen/[0.04]' : 'hover:bg-paper/70'
                            }`}
                          >
                            <td className="py-3 pl-5 pr-2 font-medium text-ink whitespace-nowrap">
                              {getPickModeLabel(row.key, row.key === 'follow' ? compareResult.followK : compareResult.fadeK)}
                              {compareChartTab === row.key && (
                                <span className="ml-2 text-[11px] font-normal text-pen">· Đang xem biểu đồ</span>
                              )}
                            </td>
                            <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold text-gain whitespace-nowrap">
                              {row.data.winRate.toFixed(1)}% ({row.data.wonCount})
                            </td>
                            <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold text-loss whitespace-nowrap">
                              {row.data.bustRate.toFixed(1)}% ({row.data.bustedCount})
                            </td>
                            <td className="py-3 px-2 text-right font-mono tabular-nums text-ink-muted whitespace-nowrap">
                              {row.data.avgRounds.toFixed(1)}
                            </td>
                            <td className="py-3 px-2 text-right font-mono tabular-nums text-ink whitespace-nowrap">
                              {formatMoney(row.data.avgFinalBalance)}
                            </td>
                            <td
                              className={`py-3 px-2 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                                row.data.avgNetProfit >= 0 ? 'text-gain' : 'text-loss'
                              }`}
                            >
                              {formatSignedMoney(row.data.avgNetProfit)}
                            </td>
                            <td className="py-3 pl-2 pr-5 text-right font-mono tabular-nums text-ink-muted whitespace-nowrap">
                              {row.data.maxLossStreakSeen}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {compareTakeaway && (
                    <div className="border-t border-rule bg-paper px-5 py-3 text-xs text-ink-muted">
                      {compareTakeaway}
                    </div>
                  )}
                </section>
              )}

              {/* Metrics Grid for Selected/Single Mode */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-xl border border-rule bg-sheet px-4 py-3.5">
                  <div className="text-xs text-ink-subtle">Đạt mục tiêu</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-gain">
                    {activeSummary.winRate.toFixed(1)}%
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-subtle">
                    {activeSummary.wonCount} / {activeSummary.totalSessions} phiên
                  </div>
                </div>

                <div className="rounded-xl border border-rule bg-sheet px-4 py-3.5">
                  <div className="text-xs text-ink-subtle">Hết vốn</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-loss">
                    {activeSummary.bustRate.toFixed(1)}%
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-subtle">
                    {activeSummary.bustedCount} / {activeSummary.totalSessions} phiên
                  </div>
                </div>

                <div className="rounded-xl border border-rule bg-sheet px-4 py-3.5">
                  <div className="text-xs text-ink-subtle">Số ván trung bình</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                    {activeSummary.avgRounds.toFixed(1)}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-subtle">
                    Chuỗi thua max: {activeSummary.maxLossStreakSeen}
                  </div>
                </div>

                <div className="rounded-xl border border-rule bg-sheet px-4 py-3.5">
                  <div className="text-xs text-ink-subtle">Lãi/lỗ TB mỗi phiên</div>
                  <div
                    className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                      activeSummary.avgNetProfit >= 0 ? 'text-gain' : 'text-loss'
                    }`}
                  >
                    {formatSignedMoney(activeSummary.avgNetProfit)}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-subtle">
                    Vốn cuối TB: {formatMoney(activeSummary.avgFinalBalance)}
                  </div>
                </div>
              </div>

              {/* Sample Equity Curves Chart */}
              <section className="rounded-xl border border-rule bg-sheet px-5 py-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-ink">
                      16 đường vốn mẫu · {getPickModeLabel(activeSummary.pickMode, activeSummary.streakThreshold)}
                    </h2>
                    <p className="text-xs text-ink-subtle">
                      Xanh lá: chốt lời · Đỏ: hết vốn · Xám: chạm giới hạn 200 ván
                    </p>
                  </div>
                </div>
                <EquityChart
                  mode="multi"
                  curves={activeSummary.sampleCurves}
                  initialCapital={activeSummary.config.initialCapital}
                  targetCapital={activeSummary.config.targetCapital}
                  height={230}
                />
              </section>

              {/* Sample Session Inspector */}
              <section className="rounded-xl border border-rule bg-sheet overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-ink">Xem chi tiết 1 phiên mẫu</h2>
                  <div className="inline-flex rounded-lg border border-rule bg-paper p-0.5">
                    <button
                      type="button"
                      onClick={() => setSampleKind('win')}
                      disabled={!activeSummary.sampleWinSession}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors disabled:opacity-40 cursor-pointer ${
                        sampleKind === 'win' ? 'bg-sheet text-ink shadow-xs' : 'text-ink-muted'
                      }`}
                    >
                      Phiên chốt lời
                    </button>
                    <button
                      type="button"
                      onClick={() => setSampleKind('bust')}
                      disabled={!activeSummary.sampleBustSession}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors disabled:opacity-40 cursor-pointer ${
                        sampleKind === 'bust' ? 'bg-sheet text-ink shadow-xs' : 'text-ink-muted'
                      }`}
                    >
                      Phiên hết vốn
                    </button>
                  </div>
                </div>

                {!inspectedSession ? (
                  <div className="px-5 py-8 text-center text-xs text-ink-subtle">
                    Không có phiên mẫu phù hợp trong tập kết quả này.
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-80">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-paper">
                        <tr className="border-b border-rule text-ink-subtle">
                          <th className="py-2 pl-5 pr-2 font-medium">#</th>
                          <th className="py-2 px-2 font-medium">Giai đoạn</th>
                          <th className="py-2 px-2 text-right font-medium">Cược</th>
                          <th className="py-2 px-2 font-medium">Kết quả</th>
                          <th className="py-2 px-2 text-right font-medium">Biến động</th>
                          <th className="py-2 px-2 text-right font-medium">Số dư sau</th>
                          <th className="py-2 pl-2 pr-5 text-right font-medium">Lần sau</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rule">
                        {inspectedSession.rounds.map((r) => (
                          <tr key={r.index} className="hover:bg-paper/60">
                            <td className="py-2 pl-5 pr-2 font-mono tabular-nums text-ink-subtle">{r.index}</td>
                            <td className={`py-2 px-2 font-medium ${r.step === 'go50' ? 'text-recover' : 'text-ink'}`}>
                              {r.stepLabel}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-ink">
                              {formatMoney(r.stake)}
                            </td>
                            <td className={`py-2 px-2 font-medium ${r.outcome === 'win' ? 'text-gain' : 'text-loss'}`}>
                              {r.outcome === 'win' ? 'Thắng' : 'Thua'}
                            </td>
                            <td
                              className={`py-2 px-2 text-right font-mono tabular-nums ${
                                r.delta >= 0 ? 'text-gain' : 'text-loss'
                              }`}
                            >
                              {formatSignedMoney(r.delta)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold text-ink">
                              {formatMoney(r.balanceAfter)}
                            </td>
                            <td className="py-2 pl-2 pr-5 text-right font-mono tabular-nums text-ink-muted">
                              {r.balanceAfter >= inspectedSession.config.targetCapital
                                ? getStatusLabel('won_target')
                                : r.balanceAfter <= 0
                                  ? getStatusLabel('busted')
                                  : formatMoney(r.nextStake)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
