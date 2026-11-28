import React, { useState } from 'react';

export default function App() {
  const [blockSizeWords, setBlockSizeWords] = useState<number>(16);
  const [numCacheBlocks, setNumCacheBlocks] = useState<number>(16);
  const [readPolicy, setReadPolicy] = useState<string>('non-load-through');
  const [testCase, setTestCase] = useState<string>('sequential');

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
            onChange={(e) => setReadPolicy(e.target.value)}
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
            onChange={(e) => setTestCase(e.target.value)}
          >
            <option value="sequential">a. Sequential sequence</option>
            <option value="mid-repeat">b. Mid-repeat blocks</option>
            <option value="random">c. Random sequence (64 blocks)</option>
          </select>
        </label>
      </p>

      <p>Simulator logic not connected yet.</p>
    </div>
  );
}
