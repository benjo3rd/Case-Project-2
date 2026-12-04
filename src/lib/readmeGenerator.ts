import {
  DualSimulationComparison,
  PolicySimulationResult,
  computeTimings,
} from './cacheSimulator';

export function formatTextLog(
  comparison: DualSimulationComparison,
  testCaseLabel: string
): string {
  const { lru, mru, sequence } = comparison;
  const { params } = lru;
  const { hitTimeNs, missTimeNs, hitFormulaDesc, missFormulaDesc } = computeTimings(params);

  const lines: string[] = [];
  lines.push('========================================================================================');
  lines.push('CSARCH2 SIMULATION PROJECT - MACHINE 9: 8-WAY BSA (LRU vs. MRU) CACHE MEMORY TRACE LOG');
  lines.push('========================================================================================');
  lines.push(`Test Case             : ${testCaseLabel}`);
  lines.push(`Main Memory Size      : ${params.mainMemoryBlocks} blocks (Fixed, 10-bit block address)`);
  lines.push(`Cache Size (n)        : ${params.numCacheBlocks} blocks`);
  lines.push(`Associativity (k)     : ${lru.effectiveWays}-Way Block-Set Associative (${lru.numSets} Sets x ${lru.effectiveWays} Ways/Set)`);
  lines.push(`Block Size (B)        : ${params.blockSizeWords} words/block`);
  lines.push(`Address Bit Format    : [ Tag: ${lru.tagBits} bits | Set: ${lru.setBits} bits | Word: ${lru.wordBits} bits ]`);
  lines.push(`Read Policy           : ${params.readPolicy === 'load-through' ? 'Load-Through' : 'Non-Load-Through'}`);
  lines.push(`Hit Access Time       : ${hitFormulaDesc}`);
  lines.push(`Miss Penalty Time     : ${missFormulaDesc}`);
  lines.push(`Input Block Sequence  : (${sequence.length} accesses) ${sequence.join(', ')}`);
  lines.push('----------------------------------------------------------------------------------------');
  lines.push('STEP-BY-STEP COMPARATIVE TRACE (8-WAY BSA + LRU vs. 8-WAY BSA + MRU)');
  lines.push('----------------------------------------------------------------------------------------');
  lines.push(
    'Step | Block | Set | Tag(Bin)   | LRU Outcome       | LRU Way | LRU Evicted | MRU Outcome       | MRU Way | MRU Evicted'
  );
  lines.push(
    '-----+-------+-----+------------+-------------------+---------+-------------+-------------------+---------+------------'
  );

  for (let i = 0; i < lru.steps.length; i++) {
    const sLru = lru.steps[i];
    const sMru = mru.steps[i];
    const stepStr = String(sLru.stepNumber).padStart(4, ' ');
    const blkStr = String(sLru.blockNumber).padStart(5, ' ');
    const setStr = String(sLru.setIndex).padStart(3, ' ');
    const tagStr = sLru.tagBinary.padEnd(10, ' ');

    const lruOut = (sLru.isHit ? 'HIT' : sLru.isColdMiss ? 'MISS (Cold)' : 'MISS (Conflict)').padEnd(17, ' ');
    const lruWay = `Way ${sLru.wayIndex}`.padEnd(7, ' ');
    const lruEvict = (sLru.evictedBlock !== null ? `Blk ${sLru.evictedBlock}` : '-').padEnd(11, ' ');

    const mruOut = (sMru.isHit ? 'HIT' : sMru.isColdMiss ? 'MISS (Cold)' : 'MISS (Conflict)').padEnd(17, ' ');
    const mruWay = `Way ${sMru.wayIndex}`.padEnd(7, ' ');
    const mruEvict = (sMru.evictedBlock !== null ? `Blk ${sMru.evictedBlock}` : '-').padEnd(11, ' ');

    lines.push(
      `${stepStr} | ${blkStr} | ${setStr} | ${tagStr} | ${lruOut} | ${lruWay} | ${lruEvict} | ${mruOut} | ${mruWay} | ${mruEvict}`
    );
  }

  lines.push('');
  lines.push('----------------------------------------------------------------------------------------');
  lines.push('FINAL CACHE SNAPSHOT SUMMARY');
  lines.push('----------------------------------------------------------------------------------------');

  const formatSnapshotTable = (res: PolicySimulationResult) => {
    lines.push(`[8-Way BSA + ${res.policy}] Final Cache State:`);
    for (const set of res.finalSets) {
      const waysSummary = set.ways
        .map((w) =>
          w.valid
            ? `W${w.wayIndex}:Blk ${String(w.blockNumber).padStart(3, ' ')}(T=${w.tagBinary},Last=#${w.lastUsedStep})`
            : `W${w.wayIndex}:[EMPTY]`
        )
        .join(' | ');
      lines.push(`  Set ${set.setIndex} (${set.setBinary}): ${waysSummary}`);
    }
    lines.push('');
  };

  formatSnapshotTable(lru);
  formatSnapshotTable(mru);

  lines.push('----------------------------------------------------------------------------------------');
  lines.push('STATISTICAL OUTPUTS');
  lines.push('----------------------------------------------------------------------------------------');
  lines.push(`1. Total Memory Access Count : ${lru.stats.totalAccesses} accesses`);
  lines.push(`2. Cache Hit Count           : LRU = ${lru.stats.hitCount} hits | MRU = ${mru.stats.hitCount} hits`);
  lines.push(
    `3. Cache Miss Count          : LRU = ${lru.stats.missCount} misses (${lru.stats.coldMissCount} cold, ${lru.stats.conflictMissCount} conflict) | MRU = ${mru.stats.missCount} misses (${mru.stats.coldMissCount} cold, ${mru.stats.conflictMissCount} conflict)`
  );
  lines.push(
    `4. Cache Hit Rate            : LRU = ${lru.stats.hitRatePercent.toFixed(2)}% | MRU = ${mru.stats.hitRatePercent.toFixed(2)}%`
  );
  lines.push(
    `5. Cache Miss Rate           : LRU = ${lru.stats.missRatePercent.toFixed(2)}% | MRU = ${mru.stats.missRatePercent.toFixed(2)}%`
  );
  lines.push(
    `6. Average Memory Access Time: LRU = ${lru.stats.amatNs.toFixed(4)} ns | MRU = ${mru.stats.amatNs.toFixed(4)} ns (Hit=${hitTimeNs}ns, Miss=${missTimeNs}ns)`
  );
  lines.push(
    `7. Total Memory Access Time  : LRU = ${lru.stats.totalAccessTimeNs} ns | MRU = ${mru.stats.totalAccessTimeNs} ns`
  );
  lines.push('========================================================================================');

  return lines.join('\n');
}
