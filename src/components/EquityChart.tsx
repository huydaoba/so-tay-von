import { useState } from 'react';
import { formatMoney } from '../lib/strategy';
import type { SimulationCurve } from '../lib/types';

interface SingleCurveProps {
  mode: 'single';
  points: number[];
  initialCapital: number;
  targetCapital: number;
  height?: number;
}

interface MultiCurveProps {
  mode: 'multi';
  curves: SimulationCurve[];
  initialCapital: number;
  targetCapital: number;
  height?: number;
}

type EquityChartProps = SingleCurveProps | MultiCurveProps;

export function EquityChart(props: EquityChartProps) {
  const height = props.height ?? 210;
  const width = 640;
  const padLeft = 56;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 26;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const allValues: number[] = [0, props.initialCapital, props.targetCapital];
  let maxLen = 1;

  if (props.mode === 'single') {
    for (const v of props.points) allValues.push(v);
    maxLen = Math.max(1, props.points.length - 1);
  } else {
    for (const c of props.curves) {
      for (const v of c.points) allValues.push(v);
      if (c.points.length - 1 > maxLen) maxLen = c.points.length - 1;
    }
  }

  const maxY = Math.max(...allValues) * 1.06;
  const minY = 0;

  const getX = (idx: number) => padLeft + (idx / maxLen) * innerW;
  const getY = (val: number) => padTop + innerH - ((val - minY) / Math.max(1, maxY - minY)) * innerH;

  const toPath = (pts: number[]) =>
    pts
      .map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(v).toFixed(1)}`)
      .join(' ');

  const targetY = getY(props.targetCapital);
  const startY = getY(props.initialCapital);
  const zeroY = getY(0);

  const singlePoints = props.mode === 'single' ? props.points : [];
  const lastVal = singlePoints.length > 0 ? singlePoints[singlePoints.length - 1] : props.initialCapital;
  const activeColor =
    lastVal >= props.targetCapital
      ? '#16A34A'
      : lastVal <= 0
        ? '#DC2626'
        : '#1D4ED8';

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Biểu đồ diễn biến vốn"
      >
        {/* Subtle notebook horizontal rules */}
        <line x1={padLeft} y1={targetY} x2={width - padRight} y2={targetY} stroke="#16A34A" strokeDasharray="4 4" strokeWidth="1" />
        <line x1={padLeft} y1={startY} x2={width - padRight} y2={startY} stroke="#94A3B8" strokeDasharray="3 4" strokeWidth="1" />
        <line x1={padLeft} y1={zeroY} x2={width - padRight} y2={zeroY} stroke="#CBD5E1" strokeWidth="1" />

        {/* Y axis labels */}
        <text x={padLeft - 8} y={targetY + 4} textAnchor="end" fontSize="11" fill="#15803D" fontFamily="IBM Plex Mono, monospace">
          {Math.round(props.targetCapital)}đ
        </text>
        <text x={padLeft - 8} y={startY + 4} textAnchor="end" fontSize="11" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
          {Math.round(props.initialCapital)}đ
        </text>
        <text x={padLeft - 8} y={zeroY + 4} textAnchor="end" fontSize="11" fill="#94A3B8" fontFamily="IBM Plex Mono, monospace">
          0đ
        </text>

        {/* X axis ticks */}
        <text x={padLeft} y={height - 6} textAnchor="start" fontSize="11" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
          V0
        </text>
        <text x={width - padRight} y={height - 6} textAnchor="end" fontSize="11" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
          V{maxLen}
        </text>

        {props.mode === 'single' ? (
          <>
            {singlePoints.length > 1 && (
              <path
                d={`${toPath(singlePoints)} L ${getX(singlePoints.length - 1).toFixed(1)} ${zeroY.toFixed(1)} L ${getX(0).toFixed(1)} ${zeroY.toFixed(1)} Z`}
                fill={activeColor}
                fillOpacity="0.06"
              />
            )}
            <path
              d={toPath(singlePoints)}
              fill="none"
              stroke={activeColor}
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {singlePoints.map((val, idx) => {
              const cx = getX(idx);
              const cy = getY(val);
              const isLast = idx === singlePoints.length - 1;
              const isHover = hoverIdx === idx;
              return (
                <g key={idx}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHover ? 5 : isLast ? 4 : singlePoints.length <= 24 ? 2.8 : 0}
                    fill={isLast || isHover ? activeColor : '#FFFFFF'}
                    stroke={activeColor}
                    strokeWidth="1.8"
                  />
                  <rect
                    x={cx - Math.max(8, innerW / Math.max(2, singlePoints.length * 2))}
                    y={padTop}
                    width={Math.max(16, innerW / Math.max(1, singlePoints.length))}
                    height={innerH}
                    fill="transparent"
                    onMouseEnter={() => setHoverIdx(idx)}
                    onMouseLeave={() => setHoverIdx(null)}
                  />
                </g>
              );
            })}
            {hoverIdx !== null && singlePoints[hoverIdx] !== undefined && (
              <g pointerEvents="none">
                <line
                  x1={getX(hoverIdx)}
                  y1={padTop}
                  x2={getX(hoverIdx)}
                  y2={zeroY}
                  stroke="#94A3B8"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <rect
                  x={Math.min(width - 134, Math.max(padLeft, getX(hoverIdx) - 56))}
                  y={Math.max(2, getY(singlePoints[hoverIdx]) - 30)}
                  width="116"
                  height="24"
                  rx="6"
                  fill="#0F172A"
                />
                <text
                  x={Math.min(width - 76, Math.max(padLeft + 58, getX(hoverIdx) + 2))}
                  y={Math.max(18, getY(singlePoints[hoverIdx]) - 14)}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#FFFFFF"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {hoverIdx === 0 ? 'Đầu' : `V${hoverIdx}`}: {formatMoney(singlePoints[hoverIdx])}
                </text>
              </g>
            )}
          </>
        ) : (
          props.curves.map((curve) => {
            const stroke =
              curve.status === 'won_target'
                ? '#16A34A'
                : curve.status === 'busted'
                  ? '#DC2626'
                  : '#64748B';
            return (
              <path
                key={curve.id}
                d={toPath(curve.points)}
                fill="none"
                stroke={stroke}
                strokeOpacity={curve.status === 'stopped' ? '0.4' : '0.68'}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            );
          })
        )}
      </svg>
    </div>
  );
}
