import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  exportSessionsToCsv,
  formatDateTime,
  formatMoney,
  formatSignedMoney,
  getStatusLabel,
  roundMoney,
} from '../lib/strategy';
import type { SessionRecord, SessionStatus } from '../lib/types';
import { EquityChart } from './EquityChart';

interface HistoryViewProps {
  sessions: SessionRecord[];
  onDeleteSession: (id: string) => void;
  onClearAll: () => void;
  onGoToLive: () => void;
}

type HistoryFilter = 'all' | Exclude<SessionStatus, 'active'>;

export function HistoryView({
  sessions,
  onDeleteSession,
  onClearAll,
  onGoToLive,
}: HistoryViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(sessions[0]?.id ?? null);
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = sessions.filter((s) => (filter === 'all' ? true : s.status === filter));
  const selectedSession =
    filtered.find((s) => s.id === selectedId) ?? filtered[0] ?? null;

  const totalSessions = sessions.length;
  const wonCount = sessions.filter((s) => s.status === 'won_target').length;
  const totalNet = roundMoney(
    sessions.reduce((acc, s) => acc + (s.currentBalance - s.config.initialCapital), 0)
  );
  const winRate = totalSessions > 0 ? (wonCount / totalSessions) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rule bg-sheet px-5 py-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <div>
            <span className="text-ink-subtle">Tổng phiên đã lưu: </span>
            <strong className="font-mono tabular-nums text-ink">{totalSessions}</strong>
          </div>
          <div>
            <span className="text-ink-subtle">Tỷ lệ chốt lời: </span>
            <strong className="font-mono tabular-nums text-gain">
              {winRate.toFixed(1)}% ({wonCount})
            </strong>
          </div>
          <div>
            <span className="text-ink-subtle">Tổng lãi/lỗ: </span>
            <strong
              className={`font-mono tabular-nums ${
                totalNet > 0 ? 'text-gain' : totalNet < 0 ? 'text-loss' : 'text-ink'
              }`}
            >
              {formatSignedMoney(totalNet)}
            </strong>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={sessions.length === 0}
            onClick={() => exportSessionsToCsv(sessions)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule px-3 py-2 text-xs font-medium text-ink-muted transition-colors hover:border-rule-strong hover:text-ink disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất CSV
          </button>

          {confirmClear ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="rounded-lg bg-loss px-3 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Xác nhận xóa
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-rule px-2.5 py-2 text-xs text-ink-muted hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
              >
                Hủy
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={sessions.length === 0}
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rule px-3 py-2 text-xs font-medium text-ink-muted transition-colors hover:border-loss/40 hover:text-loss disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa tất cả
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-rule bg-paper p-1">
          {[
            { id: 'all' as const, label: 'Tất cả' },
            { id: 'won_target' as const, label: 'Chốt lời' },
            { id: 'busted' as const, label: 'Hết vốn' },
            { id: 'stopped' as const, label: 'Đã dừng' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id ? 'bg-sheet text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-ink-subtle font-mono tabular-nums">
          Dữ liệu lưu cục bộ trên trình duyệt · {filtered.length} phiên
        </span>
      </div>

      {filtered.length === 0 ? (
        <section className="rounded-xl border border-rule bg-sheet px-6 py-16 text-center">
          <h2 className="text-base font-semibold text-ink">
            {sessions.length === 0 ? 'Chưa có phiên nào được lưu' : 'Không có phiên khớp bộ lọc'}
          </h2>
          <p className="mt-1.5 text-sm text-ink-subtle">
            {sessions.length === 0
              ? 'Mỗi khi phiên chơi chốt lời, hết vốn hoặc kết thúc, ứng dụng sẽ tự động ghi lại tại đây.'
              : 'Thử chọn tab "Tất cả" để xem toàn bộ lịch sử.'}
          </p>
          {sessions.length === 0 && (
            <button
              type="button"
              onClick={onGoToLive}
              className="mt-5 rounded-lg bg-pen px-4 py-2 text-sm font-medium text-white hover:bg-pen-hover cursor-pointer"
            >
              Về trang Ghi phiên
            </button>
          )}
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr] items-start">
          {/* Sessions list */}
          <section className="rounded-xl border border-rule bg-sheet overflow-hidden">
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-rule">
              {filtered.map((s) => {
                const net = roundMoney(s.currentBalance - s.config.initialCapital);
                const isSelected = selectedSession?.id === s.id;
                return (
                  <div
                    key={s.id}
                    onClick={() => setSelectedId(s.id)}
                    className={`px-4 py-3.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-pen/[0.05]' : 'hover:bg-paper/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-xs font-semibold text-ink">{s.id}</div>
                        <div className="mt-0.5 text-[11px] text-ink-subtle">{formatDateTime(s.createdAt)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession(s.id);
                        }}
                        aria-label={`Xóa phiên ${s.id}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-subtle hover:bg-loss/10 hover:text-loss cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs font-mono tabular-nums">
                      <span
                        className={`font-sans font-semibold ${
                          s.status === 'won_target'
                            ? 'text-gain'
                            : s.status === 'busted'
                              ? 'text-loss'
                              : 'text-ink-muted'
                        }`}
                      >
                        {getStatusLabel(s.status)} · {s.rounds.length} ván
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="text-ink-muted">{formatMoney(s.currentBalance)}</span>
                        <span
                          className={`font-semibold ${
                            net > 0 ? 'text-gain' : net < 0 ? 'text-loss' : 'text-ink-muted'
                          }`}
                        >
                          {formatSignedMoney(net)}
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-rule bg-paper text-ink-subtle">
                    <th className="py-2.5 pl-4 pr-2 font-medium">Phiên</th>
                    <th className="py-2.5 px-2 font-medium">Kết quả</th>
                    <th className="py-2.5 px-2 text-right font-medium">Vốn</th>
                    <th className="py-2.5 px-2 text-right font-medium">Lãi/lỗ</th>
                    <th className="py-2.5 px-2 text-right font-medium">Ván</th>
                    <th className="py-2.5 pl-2 pr-4 text-right font-medium">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {filtered.map((s) => {
                    const net = roundMoney(s.currentBalance - s.config.initialCapital);
                    const isSelected = selectedSession?.id === s.id;
                    return (
                      <tr
                        key={s.id}
                        onClick={() => setSelectedId(s.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-pen/[0.05]' : 'hover:bg-paper/70'
                        }`}
                      >
                        <td className="py-3 pl-4 pr-2 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-ink">{s.id}</div>
                          <div className="text-[11px] text-ink-subtle">{formatDateTime(s.createdAt)}</div>
                        </td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span
                            className={`font-medium ${
                              s.status === 'won_target'
                                ? 'text-gain'
                                : s.status === 'busted'
                                  ? 'text-loss'
                                  : 'text-ink-muted'
                            }`}
                          >
                            {getStatusLabel(s.status)}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-ink whitespace-nowrap">
                          <div>{formatMoney(s.currentBalance)}</div>
                          <div className="text-[10px] text-ink-subtle">
                            đầu {formatMoney(s.config.initialCapital)}
                          </div>
                        </td>
                        <td
                          className={`py-3 px-2 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                            net > 0 ? 'text-gain' : net < 0 ? 'text-loss' : 'text-ink-muted'
                          }`}
                        >
                          {formatSignedMoney(net)}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-ink-muted whitespace-nowrap">
                          {s.rounds.length}
                        </td>
                        <td className="py-3 pl-2 pr-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteSession(s.id);
                            }}
                            aria-label={`Xóa phiên ${s.id}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-subtle hover:bg-loss/10 hover:text-loss cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Selected Session Detail */}
          {selectedSession && (
            <section className="rounded-xl border border-rule bg-sheet overflow-hidden min-w-0">
              <div className="border-b border-rule px-5 py-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold text-ink font-mono">{selectedSession.id}</h2>
                  <span
                    className={`text-xs font-semibold ${
                      selectedSession.status === 'won_target'
                        ? 'text-gain'
                        : selectedSession.status === 'busted'
                          ? 'text-loss'
                          : 'text-ink-muted'
                    }`}
                  >
                    {getStatusLabel(selectedSession.status)}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums text-ink-subtle">
                  <span>Vốn {formatMoney(selectedSession.config.initialCapital)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Mục tiêu {formatMoney(selectedSession.config.targetCapital)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Tay 1: {formatMoney(selectedSession.config.hand1Stake)}</span>
                  <span aria-hidden="true">·</span>
                  <span>1:{selectedSession.config.payoutRatio}</span>
                  <span aria-hidden="true">·</span>
                  <span>Thua max: {selectedSession.maxLossStreak}</span>
                </div>
              </div>

              <div className="px-5 py-4 border-b border-rule">
                <EquityChart
                  mode="single"
                  points={[
                    selectedSession.config.initialCapital,
                    ...selectedSession.rounds.map((r) => r.balanceAfter),
                  ]}
                  initialCapital={selectedSession.config.initialCapital}
                  targetCapital={selectedSession.config.targetCapital}
                  height={175}
                />
              </div>

              {selectedSession.rounds.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-ink-subtle">
                  Phiên này kết thúc trước khi ghi ván nào.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-paper">
                      <tr className="border-b border-rule text-ink-subtle">
                        <th className="py-2 pl-4 pr-2 font-medium">#</th>
                        <th className="py-2 px-2 font-medium">Tay</th>
                        <th className="py-2 px-2 text-right font-medium">Cược</th>
                        <th className="py-2 px-2 font-medium">Quẻ</th>
                        <th className="py-2 px-2 font-medium">KQ</th>
                        <th className="py-2 pl-2 pr-4 text-right font-medium">Số dư</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule">
                      {selectedSession.rounds.map((r) => (
                        <tr key={r.index}>
                          <td className="py-2 pl-4 pr-2 font-mono tabular-nums text-ink-subtle">{r.index}</td>
                          <td className="py-2 px-2 whitespace-nowrap text-ink">{r.stepLabel}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-ink">
                            {formatMoney(r.stake)}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap font-mono tabular-nums text-ink-muted">
                            {r.roll ? `${r.roll.sideLabel} ${r.roll.total} · ${r.roll.entryLabel}` : '—'}
                          </td>
                          <td
                            className={`py-2 px-2 font-medium whitespace-nowrap ${
                              r.outcome === 'win' ? 'text-gain' : 'text-loss'
                            }`}
                          >
                            {r.outcome === 'win' ? 'Thắng' : 'Thua'}
                          </td>
                          <td className="py-2 pl-2 pr-4 text-right font-mono tabular-nums font-semibold text-ink">
                            {formatMoney(r.balanceAfter)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
