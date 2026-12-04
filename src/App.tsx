import React, { useEffect, useMemo, useState } from 'react';
import {
  CacheSetState,
  ReadPolicy,
  SimulationParams,
  TestCaseType,
  TraceStepSnapshot,
  generateTestCaseSequence,
  runDualSimulation,
} from './lib/cacheSimulator';
import { formatTextLog } from './lib/readmeGenerator';

export default function App() {
  const [blockSizeWords, setBlockSizeWords] = useState<number>(16);
  const [numCacheBlocks, setNumCacheBlocks] = useState<number>(16);
  const [readPolicy, setReadPolicy] = useState<ReadPolicy>('non-load-through');
  const [testCase, setTestCase] = useState<TestCaseType>('sequential');
  const [randomSeed, setRandomSeed] = useState<number>(1);

  const [viewMode, setViewMode] = useState<'step' | 'final'>('final');
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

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

  const totalSteps = simulation.lru.steps.length;

  useEffect(() => {
    setIsPlaying(false);
    setStepIndex(viewMode === 'final' ? Math.max(0, totalSteps - 1) : 0);
  }, [sequence, params, viewMode, totalSteps]);

  useEffect(() => {
    if (!isPlaying || viewMode !== 'step') return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= totalSteps - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 350);
    return () => window.clearInterval(timer);
  }, [isPlaying, viewMode, totalSteps]);

  const activeIdx =
    viewMode === 'final'
      ? Math.max(0, totalSteps - 1)
      : Math.min(stepIndex, Math.max(0, totalSteps - 1));

  const lruStep: TraceStepSnapshot | undefined = simulation.lru.steps[activeIdx];
  const mruStep: TraceStepSnapshot | undefined = simulation.mru.steps[activeIdx];

  const lruSets: CacheSetState[] = lruStep ? lruStep.setsSnapshot : simulation.lru.finalSets;
  const mruSets: CacheSetState[] = mruStep ? mruStep.setsSnapshot : simulation.mru.finalSets;

  const textLog = useMemo(
    () => formatTextLog(simulation, testCase.toUpperCase()),
    [simulation, testCase]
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
        {' | '}
        <label>
          View:{' '}
          <select
            value={viewMode}
            onChange={(e) => setViewMode(e.target.value as 'step' | 'final')}
          >
            <option value="final">Final Memory Snapshot</option>
            <option value="step">Step-by-Step Animated Trace</option>
          </select>
        </label>
      </p>

      <p>
        <b>Block Access Sequence ({sequence.length} accesses):</b> {sequence.join(', ')}
      </p>

      {viewMode === 'step' && lruStep && mruStep && (
        <p>
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setStepIndex(0); }}
            disabled={activeIdx === 0}
          >
            First
          </button>{' '}
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setStepIndex((i) => Math.max(0, i - 1)); }}
            disabled={activeIdx === 0}
          >
            Prev
          </button>{' '}
          <button
            type="button"
            onClick={() => {
              if (activeIdx >= totalSteps - 1) {
                setStepIndex(0);
                setIsPlaying(true);
              } else {
                setIsPlaying((p) => !p);
              }
            }}
          >
            {isPlaying ? 'Pause' : activeIdx >= totalSteps - 1 ? 'Replay' : 'Play'}
          </button>{' '}
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setStepIndex((i) => Math.min(totalSteps - 1, i + 1)); }}
            disabled={activeIdx >= totalSteps - 1}
          >
            Next
          </button>{' '}
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setStepIndex(totalSteps - 1); }}
            disabled={activeIdx >= totalSteps - 1}
          >
            Last
          </button>
          {' — '}
          <b>
            Step {lruStep.stepNumber} / {totalSteps}
          </b>
          : Block {lruStep.blockNumber} (Set {lruStep.setIndex}) | LRU:{' '}
          {lruStep.isHit ? 'HIT' : 'MISS'} (Way {lruStep.wayIndex}) | MRU:{' '}
          {mruStep.isHit ? 'HIT' : 'MISS'} (Way {mruStep.wayIndex})
        </p>
      )}

      <hr />

      <h2>Visual Snapshot of Cache Memory State</h2>
      <h3>8-Way BSA + LRU</h3>
      <BareCacheTable sets={lruSets} activeStep={viewMode === 'step' ? lruStep : undefined} />

      <h3>8-Way BSA + MRU</h3>
      <BareCacheTable sets={mruSets} activeStep={viewMode === 'step' ? mruStep : undefined} />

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

      <hr />

      <h2>Cache Memory Trace Text Log</h2>
      <textarea
        readOnly
        rows={20}
        cols={110}
        value={textLog}
      />
    </div>
  );
}

function BareCacheTable({
  sets,
  activeStep,
}: {
  sets: CacheSetState[];
  activeStep?: TraceStepSnapshot;
}) {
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
            {set.ways.map((way) => {
              const isCurrent =
                activeStep &&
                activeStep.setIndex === set.setIndex &&
                activeStep.wayIndex === way.wayIndex;

              return (
                <td key={way.wayIndex}>
                  {way.valid ? (
                    <span>
                      {isCurrent ? <b>*Block {way.blockNumber}*</b> : `Block ${way.blockNumber}`}{' '}
                      (step {way.lastUsedStep})
                    </span>
                  ) : (
                    '-'
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
