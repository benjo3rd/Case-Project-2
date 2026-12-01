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

    const revFirstHalf = [...firstHalf].reverse();
    const revFull2n = [...full2n].reverse();

    return [
      ...firstHalf,
      ...full2n,
      ...full2n,
      ...revFirstHalf,
      ...revFull2n,
      ...revFull2n,
    ];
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

function cloneAndAnnotateSets(
  rawSets: CacheSetState[],
  setBits: number
): CacheSetState[] {
  return rawSets.map((set) => {
    const validWays = set.ways
      .filter((w) => w.valid && w.lastUsedStep !== null)
      .slice()
      .sort((a, b) => (a.lastUsedStep as number) - (b.lastUsedStep as number));

    const rankMap = new Map<number, number>();
    validWays.forEach((w, idx) => {
      rankMap.set(w.wayIndex, idx + 1);
    });

    const isSetFull = validWays.length === set.ways.length;
    const lruWayIndex = validWays.length > 0 ? validWays[0].wayIndex : -1;
    const mruWayIndex =
      validWays.length > 0 ? validWays[validWays.length - 1].wayIndex : -1;

    return {
      setIndex: set.setIndex,
      setBinary: toBinaryString(set.setIndex, setBits),
      ways: set.ways.map((w) => ({
        ...w,
        recencyRank: rankMap.get(w.wayIndex) ?? null,
        isLruVictimNext: isSetFull && w.wayIndex === lruWayIndex,
        isMruVictimNext: isSetFull && w.wayIndex === mruWayIndex,
      })),
    };
  });
}

export function simulateCachePolicy(
  sequence: number[],
  params: SimulationParams,
  policy: ReplacementPolicy
): PolicySimulationResult {
  const effectiveWays = Math.min(params.ways, params.numCacheBlocks);
  const numSets = Math.max(1, Math.floor(params.numCacheBlocks / effectiveWays));

  const totalBlockBits = Math.round(Math.log2(params.mainMemoryBlocks));
  const setBits = Math.round(Math.log2(numSets));
  const tagBits = Math.max(1, totalBlockBits - setBits);
  const wordBits = Math.round(Math.log2(params.blockSizeWords));

  const { hitTimeNs, missTimeNs } = computeTimings(params);

  const currentSets: CacheSetState[] = Array.from({ length: numSets }, (_, sIdx) => ({
    setIndex: sIdx,
    setBinary: toBinaryString(sIdx, setBits),
    ways: Array.from({ length: effectiveWays }, (_, wIdx) => ({
      wayIndex: wIdx,
      valid: false,
      blockNumber: null,
      tag: null,
      tagBinary: '-'.repeat(tagBits),
      wordRange: '-',
      lastUsedStep: null,
      loadedAtStep: null,
      accessCountInSlot: 0,
      recencyRank: null,
      isLruVictimNext: false,
      isMruVictimNext: false,
    })),
  }));

  const steps: TraceStepSnapshot[] = [];
  let hitCount = 0;
  let missCount = 0;
  let coldMissCount = 0;
  let conflictMissCount = 0;
  let cumulativeTimeNs = 0;

  for (let i = 0; i < sequence.length; i++) {
    const stepNumber = i + 1;
    const rawBlock = sequence[i];
    const blockNumber =
      ((rawBlock % params.mainMemoryBlocks) + params.mainMemoryBlocks) %
      params.mainMemoryBlocks;

    const setIndex = blockNumber % numSets;
    const tag = Math.floor(blockNumber / numSets);
    const setBinary = toBinaryString(setIndex, setBits);
    const tagBinary = toBinaryString(tag, tagBits);
    const wordStart = blockNumber * params.blockSizeWords;
    const wordEnd = wordStart + params.blockSizeWords - 1;
    const wordRange = `W${wordStart}-W${wordEnd}`;

    const setObj = currentSets[setIndex];
    const hitWay = setObj.ways.find((w) => w.valid && w.blockNumber === blockNumber);

    let targetWayIndex = 0;
    let isHit = false;
    let isColdMiss = false;
    let evictedBlock: number | null = null;
    let evictedTag: number | null = null;
    let reason = '';

    if (hitWay) {
      isHit = true;
      hitCount++;
      targetWayIndex = hitWay.wayIndex;
      hitWay.lastUsedStep = stepNumber;
      hitWay.accessCountInSlot += 1;
      reason = `Cache HIT in Set ${setIndex}, Way ${targetWayIndex} (Block ${blockNumber}, Tag ${tagBinary}).`;
    } else {
      isHit = false;
      missCount++;

      const emptyWay = setObj.ways.find((w) => !w.valid);

      if (emptyWay) {
        isColdMiss = true;
        coldMissCount++;
        targetWayIndex = emptyWay.wayIndex;
        emptyWay.valid = true;
        emptyWay.blockNumber = blockNumber;
        emptyWay.tag = tag;
        emptyWay.tagBinary = tagBinary;
        emptyWay.wordRange = wordRange;
        emptyWay.lastUsedStep = stepNumber;
        emptyWay.loadedAtStep = stepNumber;
        emptyWay.accessCountInSlot = 1;
        reason = `Cold MISS in Set ${setIndex}. Loaded Block ${blockNumber} into Way ${targetWayIndex}.`;
      } else {
        conflictMissCount++;
        let victimWay = setObj.ways[0];

        if (policy === 'LRU') {
          for (const w of setObj.ways) {
            if ((w.lastUsedStep as number) < (victimWay.lastUsedStep as number)) {
              victimWay = w;
            }
          }
        } else {
          for (const w of setObj.ways) {
            if ((w.lastUsedStep as number) > (victimWay.lastUsedStep as number)) {
              victimWay = w;
            }
          }
        }

        targetWayIndex = victimWay.wayIndex;
        evictedBlock = victimWay.blockNumber;
        evictedTag = victimWay.tag;
        const victimLastUsed = victimWay.lastUsedStep;

        victimWay.valid = true;
        victimWay.blockNumber = blockNumber;
        victimWay.tag = tag;
        victimWay.tagBinary = tagBinary;
        victimWay.wordRange = wordRange;
        victimWay.lastUsedStep = stepNumber;
        victimWay.loadedAtStep = stepNumber;
        victimWay.accessCountInSlot = 1;

        reason = `Conflict MISS in Set ${setIndex}. ${policy} evicted Block ${evictedBlock} (last used #${victimLastUsed}) in Way ${targetWayIndex} and loaded Block ${blockNumber}.`;
      }
    }

    const stepAccessTimeNs = isHit ? hitTimeNs : missTimeNs;
    cumulativeTimeNs += stepAccessTimeNs;

    const annotatedSets = cloneAndAnnotateSets(currentSets, setBits);

    steps.push({
      stepNumber,
      blockNumber,
      setIndex,
      setBinary,
      tag,
      tagBinary,
      wordOffsetBits: wordBits,
      addressBreakdownBinary: `${tagBinary}${numSets > 1 ? ` | ${setBinary}` : ''} | ${'x'.repeat(wordBits)}`,
      wayIndex: targetWayIndex,
      isHit,
      isColdMiss,
      evictedBlock,
      evictedTag,
      reason,
      stepAccessTimeNs,
      cumulativeHits: hitCount,
      cumulativeMisses: missCount,
      cumulativeHitRate: (hitCount / stepNumber) * 100,
      cumulativeTimeNs,
      setsSnapshot: annotatedSets,
    });
  }

  const totalAccesses = sequence.length;
  const hitRatePercent = totalAccesses > 0 ? (hitCount / totalAccesses) * 100 : 0;
  const missRatePercent = totalAccesses > 0 ? (missCount / totalAccesses) * 100 : 0;
  const amatNs =
    totalAccesses > 0
      ? (hitCount / totalAccesses) * hitTimeNs + (missCount / totalAccesses) * missTimeNs
      : 0;
  const totalAccessTimeNs = hitCount * hitTimeNs + missCount * missTimeNs;

  const finalSets =
    steps.length > 0
      ? steps[steps.length - 1].setsSnapshot
      : cloneAndAnnotateSets(currentSets, setBits);

  const amatFormulaString = `(${hitCount}/${totalAccesses} x ${hitTimeNs} ns) + (${missCount}/${totalAccesses} x ${missTimeNs} ns) = ${amatNs.toFixed(4)} ns`;
  const totalTimeFormulaString = `(${hitCount} hits x ${hitTimeNs} ns) + (${missCount} misses x ${missTimeNs} ns) = ${totalAccessTimeNs} ns`;

  return {
    policy,
    params,
    effectiveWays,
    numSets,
    tagBits,
    setBits,
    wordBits,
    steps,
    finalSets,
    stats: {
      totalAccesses,
      hitCount,
      missCount,
      coldMissCount,
      conflictMissCount,
      hitRatePercent,
      missRatePercent,
      hitTimeNs,
      missTimeNs,
      amatNs,
      totalAccessTimeNs,
      amatFormulaString,
      totalTimeFormulaString,
    },
  };
}

export function runDualSimulation(
  sequence: number[],
  params: SimulationParams
): DualSimulationComparison {
  return {
    sequence,
    lru: simulateCachePolicy(sequence, params, 'LRU'),
    mru: simulateCachePolicy(sequence, params, 'MRU'),
  };
}
