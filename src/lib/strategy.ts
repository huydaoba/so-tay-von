import type {
  ComparisonSimulationResult,
  CycleStep,
  DiceRollResult,
  DiceSide,
  PickMode,
  RoundEntry,
  RoundOutcome,
  SessionRecord,
  SimulationCurve,
  SimulationSummary,
  StakeCalculation,
  StrategyConfig,
  StreakStats,
} from './types';

export const DEFAULT_STRATEGY_CONFIG: StrategyConfig = {
  initialCapital: 100,
  targetCapital: 200,
  payoutRatio: 1.98,
  stakeMode: 'auto',
  hand1Stake: 10,
  hand2Stake: 20,
  hand3Stake: 40,
  bbbMode: 'percent',
  bbbPercent: 50,
  bbbFixedStake: 35,
  roundToTenEnabled: true,
};

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundToTen(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value / 10) * 10;
}

export function getStepLabel(step: CycleStep): string {
  switch (step) {
    case 'tay1':
      return 'Tay 1';
    case 'tay2':
      return 'Tay 2';
    case 'tay3':
      return 'Tay 3';
    case 'go50':
      return 'Ván gỡ BBB';
  }
}

export function computeAutoLadder(config: StrategyConfig): {
  hand1: { raw: number; applied: number };
  hand2: { raw: number; applied: number };
  hand3: { raw: number; applied: number };
} {
  const h1Raw = roundMoney(config.hand1Stake);
  const h1Applied = config.roundToTenEnabled && h1Raw >= 10 ? roundToTen(h1Raw) : h1Raw;

  const h2Raw = roundMoney(h1Applied * config.payoutRatio);
  const h2Applied = config.roundToTenEnabled ? Math.max(10, roundToTen(h2Raw)) : h2Raw;

  const h3Raw = roundMoney(h2Applied * config.payoutRatio);
  const h3Applied = config.roundToTenEnabled ? Math.max(10, roundToTen(h3Raw)) : h3Raw;

  return {
    hand1: { raw: h1Raw, applied: h1Applied },
    hand2: { raw: h2Raw, applied: h2Applied },
    hand3: { raw: h3Raw, applied: h3Applied },
  };
}

export function calculateStakeForState(
  config: StrategyConfig,
  step: CycleStep,
  balance: number
): StakeCalculation {
  const safeBalance = Math.max(0, roundMoney(balance));
  if (safeBalance <= 0) {
    return {
      step,
      stepLabel: getStepLabel(step),
      stake: 0,
      rawStake: 0,
      isRoundedToTen: false,
      isAllInCapped: false,
    };
  }

  let rawStake = 0;
  let candidate = 0;

  if (step === 'go50') {
    if (config.bbbMode === 'percent') {
      rawStake = roundMoney((safeBalance * config.bbbPercent) / 100);
      candidate = config.roundToTenEnabled ? roundToTen(rawStake) : rawStake;
    } else {
      rawStake = roundMoney(config.bbbFixedStake);
      candidate = rawStake;
    }
  } else if (config.stakeMode === 'manual') {
    rawStake =
      step === 'tay1'
        ? roundMoney(config.hand1Stake)
        : step === 'tay2'
          ? roundMoney(config.hand2Stake)
          : roundMoney(config.hand3Stake);
    candidate = rawStake;
  } else {
    const ladder = computeAutoLadder(config);
    if (step === 'tay1') {
      rawStake = ladder.hand1.raw;
      candidate = ladder.hand1.applied;
    } else if (step === 'tay2') {
      rawStake = ladder.hand2.raw;
      candidate = ladder.hand2.applied;
    } else {
      rawStake = ladder.hand3.raw;
      candidate = ladder.hand3.applied;
    }
  }

  // If rounding produced 0 on a positive balance (e.g. balance = 8đ, 50% = 4đ -> roundToTen = 0),
  // fall back to exact unrounded value (or safeBalance if tiny).
  if (candidate <= 0 && safeBalance > 0) {
    candidate = rawStake > 0 ? rawStake : safeBalance;
  }

  const isRoundedToTen = Math.abs(candidate - rawStake) >= 0.01 && candidate % 10 === 0;
  let stake = roundMoney(candidate);
  let isAllInCapped = false;

  if (stake > safeBalance) {
    stake = safeBalance;
    isAllInCapped = true;
  }

  return {
    step,
    stepLabel: getStepLabel(step),
    stake,
    rawStake: roundMoney(rawStake),
    isRoundedToTen: isRoundedToTen && !isAllInCapped,
    isAllInCapped,
  };
}

export function createSession(config: StrategyConfig, source: 'live' | 'simulated' = 'live'): SessionRecord {
  const initial = roundMoney(config.initialCapital);
  return {
    id: `${source === 'live' ? 'P' : 'M'}-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`,
    createdAt: new Date().toISOString(),
    source,
    status: 'active',
    config: { ...config },
    currentBalance: initial,
    currentStep: 'tay1',
    currentLossStreak: 0,
    maxLossStreak: 0,
    peakBalance: initial,
    minBalance: initial,
    pendingRoll: null,
    rounds: [],
  };
}

export function applyRoundOutcome(
  session: SessionRecord,
  outcome: RoundOutcome,
  roll?: DiceRollResult | null
): SessionRecord {
  if (session.status !== 'active') return session;

  const { config } = session;
  const stakeInfo = calculateStakeForState(config, session.currentStep, session.currentBalance);
  const balanceBefore = roundMoney(session.currentBalance);
  const netMultiplier = Math.max(0.01, config.payoutRatio - 1);

  const delta =
    outcome === 'win' ? roundMoney(stakeInfo.stake * netMultiplier) : roundMoney(-stakeInfo.stake);
  const balanceAfter = Math.max(0, roundMoney(balanceBefore + delta));

  let nextStep: CycleStep = 'tay1';
  let lossStreakAfter = 0;

  if (outcome === 'win') {
    lossStreakAfter = 0;
    if (session.currentStep === 'tay1') {
      nextStep = 'tay2';
    } else if (session.currentStep === 'tay2') {
      nextStep = 'tay3';
    } else {
      // Won tay3 or won go50 -> reset cycle to tay1
      nextStep = 'tay1';
    }
  } else {
    if (session.currentStep === 'go50') {
      // Regardless of win or loss on BBB recovery hand, reset cycle to tay1
      lossStreakAfter = 0;
      nextStep = 'tay1';
    } else {
      lossStreakAfter = session.currentLossStreak + 1;
      if (lossStreakAfter >= 3) {
        nextStep = 'go50';
      } else {
        nextStep = 'tay1';
      }
    }
  }

  let nextStatus: SessionRecord['status'] = session.status;
  let endedAt = session.endedAt;

  if (balanceAfter >= config.targetCapital) {
    nextStatus = 'won_target';
    endedAt = new Date().toISOString();
  } else if (balanceAfter <= 0.009) {
    nextStatus = 'busted';
    endedAt = new Date().toISOString();
  }

  const nextStakeCalc =
    nextStatus === 'active'
      ? calculateStakeForState(config, nextStep, balanceAfter)
      : { stake: 0, rawStake: 0 };

  const entry: RoundEntry = {
    index: session.rounds.length + 1,
    timestamp: new Date().toISOString(),
    step: stakeInfo.step,
    stepLabel: stakeInfo.stepLabel,
    stake: stakeInfo.stake,
    rawStake: stakeInfo.rawStake,
    isRoundedToTen: stakeInfo.isRoundedToTen,
    isAllInCapped: stakeInfo.isAllInCapped,
    roll: roll ?? undefined,
    outcome,
    delta,
    balanceBefore,
    balanceAfter: nextStatus === 'busted' ? 0 : balanceAfter,
    lossStreakBefore: session.currentLossStreak,
    lossStreakAfter,
    nextStep,
    nextStake: nextStakeCalc.stake,
    nextRawStake: nextStakeCalc.rawStake,
  };

  return {
    ...session,
    status: nextStatus,
    endedAt,
    currentBalance: entry.balanceAfter,
    currentStep: nextStep,
    currentLossStreak: lossStreakAfter,
    maxLossStreak: Math.max(session.maxLossStreak, lossStreakAfter),
    peakBalance: Math.max(session.peakBalance, entry.balanceAfter),
    minBalance: Math.min(session.minBalance, entry.balanceAfter),
    pendingRoll: null,
    rounds: [...session.rounds, entry],
  };
}

export function undoLastRound(session: SessionRecord): SessionRecord {
  if (session.rounds.length === 0) return session;
  const remaining = session.rounds.slice(0, -1);

  if (remaining.length === 0) {
    const initial = roundMoney(session.config.initialCapital);
    return {
      ...session,
      status: 'active',
      endedAt: undefined,
      currentBalance: initial,
      currentStep: 'tay1',
      currentLossStreak: 0,
      maxLossStreak: 0,
      peakBalance: initial,
      minBalance: initial,
      pendingRoll: null,
      rounds: [],
    };
  }

  const last = remaining[remaining.length - 1];
  let maxStreak = 0;
  let peak = session.config.initialCapital;
  let min = session.config.initialCapital;
  for (const r of remaining) {
    if (r.lossStreakAfter > maxStreak) maxStreak = r.lossStreakAfter;
    if (r.balanceAfter > peak) peak = r.balanceAfter;
    if (r.balanceAfter < min) min = r.balanceAfter;
  }

  return {
    ...session,
    status: 'active',
    endedAt: undefined,
    currentBalance: last.balanceAfter,
    currentStep: last.nextStep,
    currentLossStreak: last.lossStreakAfter,
    maxLossStreak: maxStreak,
    peakBalance: peak,
    minBalance: min,
    pendingRoll: null,
    rounds: remaining,
  };
}

export function stopSession(session: SessionRecord): SessionRecord {
  if (session.status !== 'active') return session;
  return {
    ...session,
    status: 'stopped',
    endedAt: new Date().toISOString(),
    pendingRoll: null,
  };
}

export function validateConfig(config: StrategyConfig): string | null {
  if (!Number.isFinite(config.initialCapital) || config.initialCapital <= 0) {
    return 'Vốn khởi đầu phải lớn hơn 0đ.';
  }
  if (!Number.isFinite(config.targetCapital) || config.targetCapital <= config.initialCapital) {
    return 'Mục tiêu chốt lời phải lớn hơn vốn khởi đầu.';
  }
  if (!Number.isFinite(config.payoutRatio) || config.payoutRatio <= 1) {
    return 'Tỷ lệ trả thưởng phải lớn hơn 1 (mặc định 1.98).';
  }
  if (!Number.isFinite(config.hand1Stake) || config.hand1Stake <= 0) {
    return 'Tiền cược Tay 1 phải lớn hơn 0đ.';
  }
  if (config.hand1Stake > config.initialCapital) {
    return 'Tiền cược Tay 1 không được lớn hơn vốn khởi đầu.';
  }
  if (config.stakeMode === 'manual') {
    if (!Number.isFinite(config.hand2Stake) || config.hand2Stake <= 0) {
      return 'Tiền cược Tay 2 phải lớn hơn 0đ.';
    }
    if (!Number.isFinite(config.hand3Stake) || config.hand3Stake <= 0) {
      return 'Tiền cược Tay 3 phải lớn hơn 0đ.';
    }
  }
  if (config.bbbMode === 'percent') {
    if (!Number.isFinite(config.bbbPercent) || config.bbbPercent <= 0 || config.bbbPercent > 100) {
      return 'Tỷ lệ ván gỡ BBB phải nằm trong khoảng 1% – 100%.';
    }
  } else {
    if (!Number.isFinite(config.bbbFixedStake) || config.bbbFixedStake <= 0) {
      return 'Số tiền gỡ BBB cố định phải lớn hơn 0đ.';
    }
  }
  return null;
}

export function computeStreakStats(rounds: RoundEntry[]): StreakStats {
  const rolled = rounds.filter((r) => r.roll !== undefined);
  let taiCount = 0;
  let xiuCount = 0;
  let currentSide: DiceSide | null = null;
  let currentLength = 0;
  let maxTaiStreak = 0;
  let maxXiuStreak = 0;

  for (const r of rolled) {
    const side = r.roll!.side;
    if (side === 'tai') {
      taiCount++;
    } else {
      xiuCount++;
    }

    if (side === currentSide) {
      currentLength++;
    } else {
      currentSide = side;
      currentLength = 1;
    }

    if (side === 'tai' && currentLength > maxTaiStreak) maxTaiStreak = currentLength;
    if (side === 'xiu' && currentLength > maxXiuStreak) maxXiuStreak = currentLength;
  }

  const totalRolls = rolled.length;
  return {
    totalRolls,
    taiCount,
    xiuCount,
    taiPct: totalRolls > 0 ? (taiCount / totalRolls) * 100 : 0,
    xiuPct: totalRolls > 0 ? (xiuCount / totalRolls) * 100 : 0,
    currentSide,
    currentLength,
    maxTaiStreak,
    maxXiuStreak,
    recentSides: rolled.slice(-24).map((r) => ({
      index: r.index,
      side: r.roll!.side,
      total: r.roll!.total,
      entryLabel: r.roll!.entryLabel,
    })),
  };
}

function generateSingleDiceSide(): DiceSide {
  const d1 = 1 + Math.floor(Math.random() * 6);
  const d2 = 1 + Math.floor(Math.random() * 6);
  const d3 = 1 + Math.floor(Math.random() * 6);
  return d1 + d2 + d3 >= 11 ? 'tai' : 'xiu';
}

function generateDiceStreams(totalSessions: number, maxRoundsPerSession: number): DiceSide[][] {
  const streams: DiceSide[][] = [];
  for (let i = 0; i < totalSessions; i++) {
    const sides: DiceSide[] = [];
    for (let r = 0; r < maxRoundsPerSession; r++) {
      sides.push(generateSingleDiceSide());
    }
    streams.push(sides);
  }
  return streams;
}

function pickSideForMode(
  pickMode: PickMode,
  streakThreshold: number,
  lastSide: DiceSide | null,
  lastStreakLen: number
): DiceSide {
  if (pickMode === 'random' || !lastSide || lastStreakLen < streakThreshold) {
    return Math.random() < 0.5 ? 'tai' : 'xiu';
  }
  if (pickMode === 'follow') {
    return lastSide;
  }
  // fade
  return lastSide === 'tai' ? 'xiu' : 'tai';
}

export function getPickModeLabel(mode: PickMode, streakThreshold?: number): string {
  if (mode === 'follow') {
    return streakThreshold ? `Theo cầu (bệt ≥${streakThreshold})` : 'Theo cầu';
  }
  if (mode === 'fade') {
    return streakThreshold ? `Bẻ cầu (bệt ≥${streakThreshold})` : 'Bẻ cầu';
  }
  return 'Ngẫu nhiên 50/50';
}

function runSimulationWithStreams(
  config: StrategyConfig,
  streams: DiceSide[][],
  pickMode: PickMode,
  streakThreshold: number
): SimulationSummary {
  const totalSessions = streams.length;
  let wonCount = 0;
  let bustedCount = 0;
  let stoppedCount = 0;
  let totalRounds = 0;
  let totalFinalBalance = 0;
  let maxLossStreakSeen = 0;

  const sampleCurves: SimulationCurve[] = [];
  let sampleWinSession: SessionRecord | undefined;
  let sampleBustSession: SessionRecord | undefined;
  const maxCurves = 16;

  for (let i = 0; i < totalSessions; i++) {
    const diceStream = streams[i];
    let sim = createSession(config, 'simulated');
    const points: number[] = [sim.currentBalance];
    let lastSide: DiceSide | null = null;
    let lastStreakLen = 0;

    for (let r = 0; r < diceStream.length && sim.status === 'active'; r++) {
      const actualSide = diceStream[r];
      const chosenSide = pickSideForMode(pickMode, streakThreshold, lastSide, lastStreakLen);
      const outcome: RoundOutcome = chosenSide === actualSide ? 'win' : 'loss';
      sim = applyRoundOutcome(sim, outcome);
      points.push(sim.currentBalance);

      if (actualSide === lastSide) {
        lastStreakLen++;
      } else {
        lastSide = actualSide;
        lastStreakLen = 1;
      }
    }

    if (sim.status === 'active') {
      sim = stopSession(sim);
    }

    if (sim.status === 'won_target') {
      wonCount++;
      if (!sampleWinSession && sim.rounds.length >= 4) sampleWinSession = sim;
    } else if (sim.status === 'busted') {
      bustedCount++;
      if (!sampleBustSession && sim.rounds.length >= 3) sampleBustSession = sim;
    } else {
      stoppedCount++;
    }

    totalRounds += sim.rounds.length;
    totalFinalBalance += sim.currentBalance;
    if (sim.maxLossStreak > maxLossStreakSeen) maxLossStreakSeen = sim.maxLossStreak;

    if (sampleCurves.length < maxCurves) {
      const curveStatus = sim.status === 'active' ? 'stopped' : sim.status;
      sampleCurves.push({
        id: i + 1,
        status: curveStatus,
        finalBalance: sim.currentBalance,
        roundCount: sim.rounds.length,
        points,
      });
    }
  }

  const avgFinalBalance = totalSessions > 0 ? roundMoney(totalFinalBalance / totalSessions) : config.initialCapital;

  return {
    config: { ...config },
    pickMode,
    streakThreshold,
    totalSessions,
    wonCount,
    bustedCount,
    stoppedCount,
    winRate: totalSessions > 0 ? (wonCount / totalSessions) * 100 : 0,
    bustRate: totalSessions > 0 ? (bustedCount / totalSessions) * 100 : 0,
    avgRounds: totalSessions > 0 ? totalRounds / totalSessions : 0,
    avgFinalBalance,
    avgNetProfit: roundMoney(avgFinalBalance - config.initialCapital),
    maxLossStreakSeen,
    sampleCurves,
    sampleWinSession,
    sampleBustSession,
    ranAt: new Date().toISOString(),
  };
}

export function runBatchSimulation(
  config: StrategyConfig,
  totalSessions: number,
  options?: { pickMode?: PickMode; streakThreshold?: number; maxRoundsPerSession?: number }
): SimulationSummary {
  const pickMode = options?.pickMode ?? 'random';
  const streakThreshold = options?.streakThreshold ?? 2;
  const maxRoundsPerSession = options?.maxRoundsPerSession ?? 200;
  const streams = generateDiceStreams(totalSessions, maxRoundsPerSession);
  return runSimulationWithStreams(config, streams, pickMode, streakThreshold);
}

export function runComparisonSimulation(
  config: StrategyConfig,
  totalSessions: number,
  followK = 1,
  fadeK = 2,
  maxRoundsPerSession = 200
): ComparisonSimulationResult {
  const streams = generateDiceStreams(totalSessions, maxRoundsPerSession);
  return {
    config: { ...config },
    totalSessions,
    followK,
    fadeK,
    random: runSimulationWithStreams(config, streams, 'random', 1),
    follow: runSimulationWithStreams(config, streams, 'follow', followK),
    fade: runSimulationWithStreams(config, streams, 'fade', fadeK),
    ranAt: new Date().toISOString(),
  };
}

export function formatMoney(value: number): string {
  const isInt = Math.abs(value - Math.round(value)) < 0.005;
  return (
    value.toLocaleString('vi-VN', {
      minimumFractionDigits: isInt ? 0 : 2,
      maximumFractionDigits: isInt ? 0 : 2,
    }) + 'đ'
  );
}

export function formatSignedMoney(value: number): string {
  if (value > 0) return `+${formatMoney(value)}`;
  if (value < 0) return `-${formatMoney(Math.abs(value))}`;
  return formatMoney(0);
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatTimeOnly(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function getStatusLabel(status: SessionRecord['status']): string {
  switch (status) {
    case 'active':
      return 'Đang chạy';
    case 'won_target':
      return 'Chốt lời';
    case 'busted':
      return 'Hết vốn';
    case 'stopped':
      return 'Đã dừng';
  }
}

export function formatRollText(roll: DiceRollResult): string {
  return `${roll.sideLabel} (${roll.dice.join('+')} = ${roll.total}) · ${roll.entryLabel}`;
}

export function exportSessionsToCsv(sessions: SessionRecord[]): void {
  const headers = [
    'MaPhien',
    'TrangThai',
    'BatDau',
    'KetThuc',
    'VonDau',
    'MucTieu',
    'TyLe',
    'CheDoTay',
    'VonCuoi',
    'LaiLo',
    'SoVan',
    'ChuoiThuaMax',
    'VanSo',
    'GiaiDoan',
    'CuocThucTe',
    'CuocGoc',
    'XucXac',
    'TongDiem',
    'TaiXiu',
    'MocGiay',
    'KetQuaVan',
    'BienDong',
    'SoDuSau',
    'CuocLanSau',
  ];

  const rows: string[] = [headers.join(',')];

  for (const s of sessions) {
    const net = roundMoney(s.currentBalance - s.config.initialCapital);
    if (s.rounds.length === 0) {
      rows.push(
        [
          s.id,
          getStatusLabel(s.status),
          s.createdAt,
          s.endedAt || '',
          s.config.initialCapital,
          s.config.targetCapital,
          s.config.payoutRatio,
          s.config.stakeMode,
          s.currentBalance,
          net,
          0,
          s.maxLossStreak,
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',')
      );
      continue;
    }

    for (const r of s.rounds) {
      rows.push(
        [
          s.id,
          getStatusLabel(s.status),
          s.createdAt,
          s.endedAt || '',
          s.config.initialCapital,
          s.config.targetCapital,
          s.config.payoutRatio,
          s.config.stakeMode,
          s.currentBalance,
          net,
          s.rounds.length,
          s.maxLossStreak,
          r.index,
          r.stepLabel,
          r.stake,
          r.rawStake,
          r.roll ? r.roll.dice.join('-') : '',
          r.roll ? r.roll.total : '',
          r.roll ? r.roll.sideLabel : '',
          r.roll ? r.roll.entryLabel : '',
          r.outcome === 'win' ? 'Thắng' : 'Thua',
          r.delta,
          r.balanceAfter,
          r.nextStake,
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',')
      );
    }
  }

  const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `so-tay-von-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
