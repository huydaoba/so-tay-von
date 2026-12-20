export type StakeMode = 'auto' | 'manual';
export type BbbMode = 'percent' | 'fixed';
export type CycleStep = 'tay1' | 'tay2' | 'tay3' | 'go50';
export type DiceSide = 'tai' | 'xiu';
export type RoundOutcome = 'win' | 'loss';
export type SessionStatus = 'active' | 'won_target' | 'busted' | 'stopped';
export type AppTab = 'live' | 'simulate' | 'history' | 'rules';
export type PickMode = 'random' | 'follow' | 'fade';

export interface StreakStats {
  totalRolls: number;
  taiCount: number;
  xiuCount: number;
  taiPct: number;
  xiuPct: number;
  currentSide: DiceSide | null;
  currentLength: number;
  maxTaiStreak: number;
  maxXiuStreak: number;
  recentSides: Array<{ index: number; side: DiceSide; total: number; entryLabel: string }>;
}

export interface StrategyConfig {
  initialCapital: number;
  targetCapital: number;
  payoutRatio: number; // e.g. 1.98 (net profit multiplier = 0.98)
  stakeMode: StakeMode;
  hand1Stake: number;
  hand2Stake: number; // used only in manual mode
  hand3Stake: number; // used only in manual mode
  bbbMode: BbbMode;
  bbbPercent: number; // default 50 (%)
  bbbFixedStake: number; // used only when bbbMode === 'fixed'
  roundToTenEnabled: boolean; // true by default per user rule
}

export interface DiceRollResult {
  dice: [number, number, number];
  total: number;
  side: DiceSide;
  sideLabel: string;
  entrySecond: number;
  entryLabel: string; // "vào lúc 26s"
  isTriple: boolean;
  pythonVersion: string;
  rolledAt: string;
}

export interface StakeCalculation {
  step: CycleStep;
  stepLabel: string;
  stake: number; // actual stake applied (rounded to 10 if enabled, capped at balance)
  rawStake: number; // unrounded exact stake from formula
  isRoundedToTen: boolean;
  isAllInCapped: boolean;
}

export interface RoundEntry {
  index: number; // 1-based
  timestamp: string;
  step: CycleStep;
  stepLabel: string;
  stake: number;
  rawStake: number;
  isRoundedToTen: boolean;
  isAllInCapped: boolean;
  roll?: DiceRollResult;
  outcome: RoundOutcome;
  delta: number; // net change in balance (+win profit or -stake)
  balanceBefore: number;
  balanceAfter: number;
  lossStreakBefore: number;
  lossStreakAfter: number;
  nextStep: CycleStep;
  nextStake: number;
  nextRawStake: number;
}

export interface SessionRecord {
  id: string;
  createdAt: string;
  endedAt?: string;
  source: 'live' | 'simulated';
  status: SessionStatus;
  config: StrategyConfig;
  currentBalance: number;
  currentStep: CycleStep;
  currentLossStreak: number;
  maxLossStreak: number;
  peakBalance: number;
  minBalance: number;
  pendingRoll?: DiceRollResult | null;
  rounds: RoundEntry[];
}

export interface SimulationCurve {
  id: number;
  status: Exclude<SessionStatus, 'active'>;
  finalBalance: number;
  roundCount: number;
  points: number[];
}

export interface SimulationSummary {
  config: StrategyConfig;
  pickMode: PickMode;
  streakThreshold: number;
  totalSessions: number;
  wonCount: number;
  bustedCount: number;
  stoppedCount: number;
  winRate: number;
  bustRate: number;
  avgRounds: number;
  avgFinalBalance: number;
  avgNetProfit: number;
  maxLossStreakSeen: number;
  sampleCurves: SimulationCurve[];
  sampleWinSession?: SessionRecord;
  sampleBustSession?: SessionRecord;
  ranAt: string;
}

export interface ComparisonSimulationResult {
  config: StrategyConfig;
  totalSessions: number;
  followK: number;
  fadeK: number;
  random: SimulationSummary;
  follow: SimulationSummary;
  fade: SimulationSummary;
  ranAt: string;
}

export interface PythonSourceInfo {
  filename: string;
  pythonVersion: string;
  source: string;
}
