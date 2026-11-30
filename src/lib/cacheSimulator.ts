export type ReplacementPolicy = 'LRU' | 'MRU';
export type ReadPolicy = 'non-load-through' | 'load-through';
export type TestCaseType = 'sequential' | 'mid-repeat' | 'random' | 'custom';
export type TimingFormulaVariant = 'single-tc' | 'double-tc';

export interface SimulationParams {
  blockSizeWords: number;
  numCacheBlocks: number;
  mainMemoryBlocks: number;
  ways: number;
  readPolicy: ReadPolicy;
  cacheAccessTimeNs: number;
  memoryAccessTimeNs: number;
  timingVariant: TimingFormulaVariant;
}

export interface CacheWayState {
  wayIndex: number;
  valid: boolean;
  blockNumber: number | null;
  tag: number | null;
  tagBinary: string;
  wordRange: string;
  lastUsedStep: number | null;
  loadedAtStep: number | null;
  accessCountInSlot: number;
  recencyRank: number | null;
  isLruVictimNext: boolean;
  isMruVictimNext: boolean;
}

export interface CacheSetState {
  setIndex: number;
  setBinary: string;
  ways: CacheWayState[];
}

export interface TraceStepSnapshot {
  stepNumber: number;
  blockNumber: number;
  setIndex: number;
  setBinary: string;
  tag: number;
  tagBinary: string;
  wordOffsetBits: number;
  addressBreakdownBinary: string;
  wayIndex: number;
  isHit: boolean;
  isColdMiss: boolean;
  evictedBlock: number | null;
  evictedTag: number | null;
  reason: string;
  stepAccessTimeNs: number;
  cumulativeHits: number;
  cumulativeMisses: number;
  cumulativeHitRate: number;
  cumulativeTimeNs: number;
  setsSnapshot: CacheSetState[];
}

export interface PolicySimulationResult {
  policy: ReplacementPolicy;
  params: SimulationParams;
  effectiveWays: number;
  numSets: number;
  tagBits: number;
  setBits: number;
  wordBits: number;
  steps: TraceStepSnapshot[];
  finalSets: CacheSetState[];
  stats: {
    totalAccesses: number;
    hitCount: number;
    missCount: number;
    coldMissCount: number;
    conflictMissCount: number;
    hitRatePercent: number;
    missRatePercent: number;
    hitTimeNs: number;
    missTimeNs: number;
    amatNs: number;
    totalAccessTimeNs: number;
    amatFormulaString: string;
    totalTimeFormulaString: string;
  };
}

export interface DualSimulationComparison {
  sequence: number[];
  lru: PolicySimulationResult;
  mru: PolicySimulationResult;
}

export function toBinaryString(value: number, bits: number): string {
  if (bits <= 0) return '0';
  return (value >>> 0).toString(2).padStart(bits, '0');
}

export function generateTestCaseSequence(
  type: TestCaseType,
  numCacheBlocks: number,
  seed: number = 42,
  randomMode: 'full-1024' | 'working-set-locality' = 'full-1024'
): number[] {
  const n = Math.max(4, numCacheBlocks);

  if (type === 'sequential') {
    const limit = 2 * n;
    const onePass: number[] = [];
    for (let i = 0; i < limit; i++) {
      onePass.push(i % 1024);
    }
    return [...onePass, ...onePass];
  }

  if (type === 'mid-repeat') {
    const firstHalf: number[] = [];
    for (let i = 0; i < n; i++) firstHalf.push(i % 1024);

    const full2n: number[] = [];
    for (let i = 0; i < 2 * n; i++) full2n.push(i % 1024);

    // TODO: reverse pattern still needs to be added
    return [...firstHalf, ...full2n, ...full2n];
  }

  if (type === 'random') {
    let a = seed >>> 0;
    const nextRand = () => {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const seq: number[] = [];
    const count = 64;
    if (randomMode === 'full-1024') {
      for (let i = 0; i < count; i++) {
        seq.push(Math.floor(nextRand() * 1024));
      }
    } else {
      for (let i = 0; i < count; i++) {
        seq.push(Math.floor(nextRand() * 1024));
      }
    }
    return seq;
  }

  return [0, 1, 2, 3, 4, 5, 6, 7];
}

export function computeTimings(params: SimulationParams): {
  hitTimeNs: number;
  missTimeNs: number;
  hitFormulaDesc: string;
  missFormulaDesc: string;
} {
  const Tc = params.cacheAccessTimeNs;
  const Tm = params.memoryAccessTimeNs;

  const hitTimeNs = Tc;
  const hitFormulaDesc = `Tc = ${Tc} ns`;

  let missTimeNs = Tc + Tm;
  let missFormulaDesc = `Tc + Tm = ${Tc} + ${Tm} = ${missTimeNs} ns`;

  if (params.readPolicy === 'load-through') {
    missTimeNs = Tc + Tm;
    missFormulaDesc = `Tc + Tm = ${Tc} + ${Tm} = ${missTimeNs} ns`;
  } else {
    missTimeNs = Tc + Tm;
    missFormulaDesc = `Tc + Tm = ${Tc} + ${Tm} = ${missTimeNs} ns`;
  }

  return { hitTimeNs, missTimeNs, hitFormulaDesc, missFormulaDesc };
}
