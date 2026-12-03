import React, { useMemo, useState } from 'react';
import {
  CacheSetState,
  ReadPolicy,
  SimulationParams,
  TestCaseType,
  generateTestCaseSequence,
  runDualSimulation,
} from './lib/cacheSimulator';

export default function App() {
  const [blockSizeWords, setBlockSizeWords] = useState<number>(16);
  const [numCacheBlocks, setNumCacheBlocks] = useState<number>(16);
  const [readPolicy, setReadPolicy] = useState<ReadPolicy>('non-load-through');
  const [testCase, setTestCase] = useState<TestCaseType>('sequential');
  const [randomSeed, setRandomSeed] = useState<number>(1);

  const params: SimulationParams = useMemo(
    () => ({
      blockSizeWords,
      numCacheBlocks,
      mainMemoryBlocks: 1024,
      ways: 8,
      readPolicy,
      cacheAccessTimeNs: 1,
      memoryAccessTimeNs: 10,
      timingVariant: 'single-tc',
    }),
    [blockSizeWords, numCacheBlocks, readPolicy]
  );

  const sequence = useMemo(
    () => generateTestCaseSequence(testCase, numCacheBlocks, randomSeed, 'full-1024'),
    [testCase, numCacheBlocks, randomSeed]
  );

  const simulation = useMemo(
    () => runDualSimulation(sequence, params),
    [sequence, params]
  );

  return (
    <div>
      <h1>CSARCH2 Machine 9: 8-Way BSA + LRU vs. 8-Way BSA + MRU</h1>
      <p>Main Memory Size: Fixed at 1024 blocks (0-1023)</p>
      <hr />

      <h2>Parameters &amp; Controls</h2>
      <p>
        <label>
          Block Size (words):{' '}
          <select
            value={blockSizeWords}
            onChange={(e) => setBlockSizeWords(Number(e.target.value))}
          >
            {[2, 4, 8, 16, 32, 64].map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </label>
        {' | '}
        <label>
          Number of Cache Blocks (n):{' '}
          <select
            value={numCacheBlocks}
            onChange={(e) => setNumCacheBlocks(Number(e.target.value))}
          >
            {[4, 8, 16, 32, 64].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {' | '}
        <label>
          Read Policy:{' '}
          <select
            value={readPolicy}
            onChange={(e) => setReadPolicy(e.target.value as ReadPolicy)}
          >
            <option value="non-load-through">Non-load-through</option>
            <option value="load-through">Load-through</option>
          </select>
        </label>
        {' | '}
        <label>
          Test Case:{' '}
          <select
            value={testCase}
            onChange={(e) => setTestCase(e.target.value as TestCaseType)}
          >
            <option value="sequential">a. Sequential sequence</option>
            <option value="mid-repeat">b. Mid-repeat blocks</option>
            <option value="random">c. Random sequence (64 blocks)</option>
          </select>
        </label>
        {testCase === 'random' && (
          <>
            {' '}
            <button type="button" onClick={() => setRandomSeed((s) => s + 1)}>
              New Random Sequence
            </button>
          </>
        )}
      </p>

      <p>
        <b>Block Access Sequence ({sequence.length} accesses):</b> {sequence.join(', ')}
      </p>

      <hr />

      <h2>Visual Snapshot of Cache Memory State</h2>
      <h3>8-Way BSA + LRU</h3>
      <BareCacheTable sets={simulation.lru.finalSets} />

      <h3>8-Way BSA + MRU</h3>
      <BareCacheTable sets={simulation.mru.finalSets} />

      <hr />

      <h2>Statistical Outputs</h2>
      <table>
        <thead>
          <tr>
            <th>Metric</th>
            <th>8-Way BSA + LRU</th>
            <th>8-Way BSA + MRU</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>1. Total memory access count</td>
            <td>{simulation.lru.stats.totalAccesses}</td>
            <td>{simulation.mru.stats.totalAccesses}</td>
          </tr>
          <tr>
            <td>2. Cache hit count</td>
            <td>{simulation.lru.stats.hitCount}</td>
            <td>{simulation.mru.stats.hitCount}</td>
          </tr>
          <tr>
            <td>3. Cache miss count</td>
            <td>{simulation.lru.stats.missCount}</td>
            <td>{simulation.mru.stats.missCount}</td>
          </tr>
          <tr>
            <td>4. Cache hit rate</td>
            <td>{simulation.lru.stats.hitRatePercent.toFixed(2)}%</td>
            <td>{simulation.mru.stats.hitRatePercent.toFixed(2)}%</td>
          </tr>
          <tr>
            <td>5. Cache miss rate</td>
            <td>{simulation.lru.stats.missRatePercent.toFixed(2)}%</td>
            <td>{simulation.mru.stats.missRatePercent.toFixed(2)}%</td>
          </tr>
          <tr>
            <td>6. Average Memory Access Time</td>
            <td>{simulation.lru.stats.amatNs.toFixed(4)} ns</td>
            <td>{simulation.mru.stats.amatNs.toFixed(4)} ns</td>
          </tr>
          <tr>
            <td>7. Total memory access time</td>
            <td>{simulation.lru.stats.totalAccessTimeNs} ns</td>
            <td>{simulation.mru.stats.totalAccessTimeNs} ns</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function BareCacheTable({ sets }: { sets: CacheSetState[] }) {
  const numWays = sets[0]?.ways.length ?? 8;

  return (
    <table>
      <thead>
        <tr>
          <th>Set</th>
          {Array.from({ length: numWays }, (_, wIdx) => (
            <th key={wIdx}>Way {wIdx}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {sets.map((set) => (
          <tr key={set.setIndex}>
            <td>
              <b>Set {set.setIndex}</b>
            </td>
            {set.ways.map((way) => (
              <td key={way.wayIndex}>
                {way.valid ? `Block ${way.blockNumber} (step ${way.lastUsedStep})` : '-'}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
