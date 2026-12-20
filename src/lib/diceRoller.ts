import pythonScriptSource from '../../dice_roller.py?raw';
import type { DiceRollResult, PythonSourceInfo } from './types';

function randomIntInclusive(min: number, max: number): number {
  const range = max - min + 1;
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    const limit = Math.floor(0xffffffff / range) * range;
    const buffer = new Uint32Array(1);
    let value = 0;
    do {
      globalThis.crypto.getRandomValues(buffer);
      value = buffer[0];
    } while (value >= limit);
    return min + (value % range);
  }
  return min + Math.floor(Math.random() * range);
}

/**
 * Gieo 3 xúc xắc Tài/Xỉu công bằng 50/50 trực tiếp trên trình duyệt
 * kèm mốc giây ngẫu nhiên 10–40 (dùng chung logic với dice_roller.py).
 */
export function rollThreeDiceInBrowser(): DiceRollResult {
  const d1 = randomIntInclusive(1, 6);
  const d2 = randomIntInclusive(1, 6);
  const d3 = randomIntInclusive(1, 6);
  const total = d1 + d2 + d3;
  const side = total >= 11 ? 'tai' : 'xiu';
  const sideLabel = side === 'tai' ? 'Tài' : 'Xỉu';
  const entrySecond = randomIntInclusive(10, 40);

  return {
    dice: [d1, d2, d3],
    total,
    side,
    sideLabel,
    entrySecond,
    entryLabel: `vào lúc ${entrySecond}s`,
    isTriple: d1 === d2 && d2 === d3,
    pythonVersion: 'Trình duyệt',
    rolledAt: new Date().toISOString(),
  };
}

export function getBundledPythonSource(): PythonSourceInfo {
  return {
    filename: 'dice_roller.py',
    pythonVersion: 'Python 3 (mã đối chiếu)',
    source: pythonScriptSource,
  };
}
