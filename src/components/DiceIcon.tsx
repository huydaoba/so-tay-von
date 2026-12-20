interface DiceIconProps {
  value: number;
  size?: 'sm' | 'md' | 'lg';
  animate?: boolean;
}

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

export function DiceIcon({ value, size = 'md', animate = false }: DiceIconProps) {
  const safeVal = value >= 1 && value <= 6 ? value : 1;
  const pips = PIP_POSITIONS[safeVal];
  const dimension = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-14 w-14' : 'h-11 w-11';
  const radius = safeVal === 1 ? 11.5 : 8.5;
  const fill = safeVal === 1 || safeVal === 4 ? '#DC2626' : '#0F172A';

  return (
    <div
      className={`${dimension} shrink-0 rounded-lg border border-rule-strong bg-sheet shadow-[0_2px_0_rgba(15,23,42,0.06)] ${
        animate ? 'animate-dice-settle' : ''
      }`}
      aria-label={`Xúc xắc mặt ${safeVal}`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        {pips.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={radius} fill={fill} />
        ))}
      </svg>
    </div>
  );
}
