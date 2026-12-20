import { Check, Copy, Dices } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatRollText } from '../lib/strategy';
import type { DiceRollResult, PythonSourceInfo } from '../lib/types';
import { DiceIcon } from './DiceIcon';

export function RulesView() {
  const [sourceInfo, setSourceInfo] = useState<PythonSourceInfo | null>(null);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [testRoll, setTestRoll] = useState<DiceRollResult | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/python-source')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || 'Không đọc được mã Python.');
        setSourceInfo(data as PythonSourceInfo);
      })
      .catch((err) => {
        setSourceError(err instanceof Error ? err.message : 'Lỗi tải mã Python.');
      });
  }, []);

  const handleCopyCode = async () => {
    if (!sourceInfo) return;
    try {
      await navigator.clipboard.writeText(sourceInfo.source);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleTestRoll = async () => {
    setIsTesting(true);
    setTestError(null);
    try {
      const res = await fetch('/api/roll', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Không thể chạy Python.');
      setTestRoll(data as DiceRollResult);
    } catch (err) {
      setTestError(err instanceof Error ? err.message : 'Lỗi chạy thử Python.');
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-xl border border-rule bg-sheet px-4 py-5 sm:px-6 sm:py-6 space-y-5">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-ink">Bộ quy tắc quản lý vốn</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Mặc định mục tiêu chốt lời +100% (từ 100đ lên 200đ), xác suất 50/50, trả thưởng 1:1.98.
          </p>
        </div>

        <ol className="space-y-3 text-sm text-ink list-decimal pl-5 leading-relaxed">
          <li>
            <strong>Khóa cấu hình từ đầu phiên</strong>: Nhập vốn khởi đầu, mục tiêu chốt lời và tiền mỗi tay (đ) trước khi bắt đầu. Muốn đổi giữa chừng phải bấm <em>Kết thúc phiên</em> (tự lưu lịch sử) rồi mở phiên mới.
          </li>
          <li>
            <strong>Anti-Martingale 3 tay</strong>: Bắt đầu ở Tay 1 (mặc định 10đ). Thắng liên tiếp sẽ đẩy lên Tay 2 và Tay 3; ăn đủ 3 tay tự động quay về Tay 1.
          </li>
          <li>
            <strong>Làm tròn tiền cược lần sau đến chục đ</strong>: Sau mỗi ván, vốn cộng/trừ chính xác theo tỷ lệ trả thưởng, còn mức cược cho lần sau được làm tròn đến bội số của 10đ (nếu số dư nhỏ hơn mức cược thì giới hạn bằng số dư còn lại).
          </li>
          <li>
            <strong>Quy tắc gỡ BBB</strong>: Nếu thua liên tiếp 3 ván (BBB), ván thứ 4 đánh 50% tổng số dư hiện tại (làm tròn chục đ; hoặc số cố định nếu đặt khi mở phiên). Dù thắng hay thua ở ván gỡ đều reset chu kỳ về Tay 1.
          </li>
          <li>
            <strong>Gieo quẻ Python & kiểm tra sau random</strong>: Mỗi lần gieo gọi mã Python 3 thật trả 3 xúc xắc (3–10 Xỉu, 11–18 Tài) kèm mốc <code>vào lúc 10s–40s</code>. Sau khi random, bạn tự kiểm tra và bấm xác nhận Thắng/Thua rồi ứng dụng mới cộng/trừ vốn.
          </li>
        </ol>

        <div className="overflow-x-auto rounded-lg border border-rule">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-rule bg-paper text-ink-subtle">
                <th className="py-2.5 px-4 font-medium">Trường hợp minh họa (gốc 100đ, 1:1.98)</th>
                <th className="py-2.5 px-4 text-right font-medium">Công thức gốc</th>
                <th className="py-2.5 px-4 text-right font-medium">Làm tròn chục đ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule font-mono tabular-nums">
              <tr>
                <td className="py-2.5 px-4 font-sans text-ink">Tay 1 (khởi điểm)</td>
                <td className="py-2.5 px-4 text-right text-ink-muted">10,00đ</td>
                <td className="py-2.5 px-4 text-right font-semibold text-ink">10đ</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-sans text-ink">Tay 2 (thắng Tay 1)</td>
                <td className="py-2.5 px-4 text-right text-ink-muted">10 × 1.98 = 19,80đ</td>
                <td className="py-2.5 px-4 text-right font-semibold text-ink">20đ</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-sans text-ink">Tay 3 (thắng Tay 2)</td>
                <td className="py-2.5 px-4 text-right text-ink-muted">20 × 1.98 = 39,60đ</td>
                <td className="py-2.5 px-4 text-right font-semibold text-ink">40đ</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-sans text-ink">Ván gỡ BBB (sau 3 ván thua: còn 70đ)</td>
                <td className="py-2.5 px-4 text-right text-ink-muted">70 × 50% = 35,00đ</td>
                <td className="py-2.5 px-4 text-right font-semibold text-recover">40đ</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="rounded-lg border border-rule bg-paper px-4 py-3 text-xs text-ink-muted leading-relaxed">
          <strong className="text-ink">Về việc dùng kết quả các tay trước để chọn cửa:</strong> Với 3 xúc xắc công bằng (3–10 Xỉu, 11–18 Tài), mỗi ván độc lập hoàn toàn ở tỷ lệ 50/50. Dữ liệu lịch sử Thắng/Thua chỉ nên dùng để tính <em>số tiền cược</em> theo quy tắc vốn; dải T/X chỉ dùng để tham khảo và bạn có thể kiểm chứng trực tiếp bằng tab <strong>Mô phỏng</strong> (so sánh <em>Ngẫu nhiên</em>, <em>Theo cầu</em> và <em>Bẻ cầu</em> trên cùng tập dữ liệu).
        </div>
      </section>

      {/* Live Python source panel */}
      <section className="rounded-xl border border-rule bg-sheet overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Mã nguồn Python đang chạy trên máy chủ
            </h2>
            <p className="text-xs text-ink-subtle font-mono">
              {sourceInfo ? `${sourceInfo.filename} · ${sourceInfo.pythonVersion}` : 'dice_roller.py'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTestRoll}
              disabled={isTesting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rule px-3 py-1.5 text-xs font-medium text-ink hover:border-rule-strong disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Dices className="h-3.5 w-3.5" />
              {isTesting ? 'Đang chạy...' : 'Chạy thử'}
            </button>
            <button
              type="button"
              onClick={handleCopyCode}
              disabled={!sourceInfo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rule px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-rule-strong hover:text-ink disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5 text-gain" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedCode ? 'Đã sao chép' : 'Sao chép mã'}
            </button>
          </div>
        </div>

        {(testRoll || testError) && (
          <div className="border-b border-rule bg-paper px-5 py-3">
            {testError ? (
              <div className="text-xs text-loss">{testError}</div>
            ) : (
              testRoll && (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    {testRoll.dice.map((d, i) => (
                      <DiceIcon key={i} value={d} size="sm" animate />
                    ))}
                  </div>
                  <div className="font-mono text-xs text-ink tabular-nums">
                    {formatRollText(testRoll)}
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {sourceError ? (
          <div className="px-5 py-6 text-xs text-loss">{sourceError}</div>
        ) : !sourceInfo ? (
          <div className="px-5 py-6 text-xs text-ink-subtle">Đang tải mã nguồn Python...</div>
        ) : (
          <pre className="overflow-x-auto bg-[#0F172A] px-4 sm:px-5 py-4 text-[11px] sm:text-xs leading-relaxed text-slate-100 font-mono">
            <code>{sourceInfo.source}</code>
          </pre>
        )}
      </section>
    </div>
  );
}
