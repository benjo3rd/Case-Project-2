# CSARCH2 Simulation Project — Machine 9: 8-Way BSA + LRU vs. 8-Way BSA + MRU

Website: https://case-project-2-xi.vercel.app
**Video Walkthrough:** https://youtu.be/ktjtoRUUPV8

## 1. System Specifications & Parameters

- **Machine Configuration:** Machine 9 — 8-Way Block-Set Associative (BSA) + LRU vs. 8-Way BSA + MRU
- **Main Memory Size:** Fixed at `1024` blocks (block indices `0` to `1023`, 10-bit block address)
- **Number of Cache Blocks (`n`):** Parameterized power of 2 (`4`, `8`, `16`, `32`, `64`). Default tested below: **`n = 16` blocks** (`2` sets x `8` ways per set)
- **Block Size (`B`):** Parameterized power of 2 (`2`, `4`, `8`, `16`, `32`, `64` words). Default tested below: **`B = 16` words**
- **Address Mapping (8-Way BSA):**
  - Number of Sets: `S = n / 8` (for `n = 16`, `S = 2` sets)
  - Set Index: `blockNumber mod S`
  - Tag: `floor(blockNumber / S)`
  - Bit Split (for `n = 16`, `B = 16`): `9` Tag bits | `1` Set bit | `4` Word offset bits
- **Read Policy:** Parameterized (`Non-load-through` or `Load-through`). Default tested below: **`Non-load-through`**
- **Memory Timing Assumptions:**
  - Cache access time (`Tc`) = `1 ns`
  - Main memory access time (`Tm`) = `10 ns` per word
  - Hit access time = `Tc` = `1 ns`
  - Miss time (Non-load-through) = `Tc + (B x Tm)` = `1 + (16 x 10)` = `161 ns`
  - Miss time (Load-through) = `Tc + Tm` = `1 + 10` = `11 ns`

---

## 2. Test Case Results Summary (`n = 16`, `B = 16 words`, Non-load-through)

| Test Case | Accesses | Policy | Hits | Misses | Hit Rate | Miss Rate | AMAT (ns) | Total Access Time (ns) |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **a. Sequential (`0..31` x 2)** | 64 | 8-Way BSA + LRU | 0 | 64 | 0.00% | 100.00% | 161.0000 ns | 10,304 ns |
| **a. Sequential (`0..31` x 2)** | 64 | 8-Way BSA + MRU | 16 | 48 | 25.00% | 75.00% | 121.0000 ns | 7,744 ns |
| **b. Mid-Repeat Blocks** | 160 | 8-Way BSA + LRU | 16 | 144 | 10.00% | 90.00% | 145.0000 ns | 23,200 ns |
| **b. Mid-Repeat Blocks** | 160 | 8-Way BSA + MRU | 74 | 86 | 46.25% | 53.75% | 87.0000 ns | 13,920 ns |
| **c. Random Sequence (64 blocks)** | 64 | 8-Way BSA + LRU | 1 | 63 | 1.56% | 98.44% | 158.5000 ns | 10,144 ns |
| **c. Random Sequence (64 blocks)** | 64 | 8-Way BSA + MRU | 2 | 62 | 3.13% | 96.88% | 156.0000 ns | 9,984 ns |

---

## 3. Analysis of the Three Test Cases (LRU vs. MRU)

### a. Sequential Sequence (`0..2n-1` repeated twice)
- **LRU (0 hits, 0.00% hit rate):** In the first pass, blocks `0..15` fill all 8 ways of Set 0 and Set 1. When blocks `16..31` arrive, LRU keeps evicting the oldest blocks (`0..15`). By the time the second pass starts back at block `0`, every block from `0..15` has already been evicted, resulting in classic cyclic loop thrashing with 0 hits and a total access time of `10,304 ns`.
- **MRU (16 hits, 25.00% hit rate):** Once all 8 ways in each set are filled after block `15`, MRU repeatedly replaces only the most recently used slot (Way 7) for incoming blocks `16..31`, leaving Ways 0 through 6 intact with blocks `0..13`. When the second pass restarts, those preserved blocks hit immediately (plus blocks `30` and `31` sitting in Way 7), saving `2,560 ns` compared to LRU.

### b. Mid-Repeat Blocks (`0..n-1`, `0..2n-1` x 2, then reversed)
- **LRU (16 hits, 10.00% hit rate):** LRU gets 16 hits right after the initial `0..15` fill because the sequence immediately repeats `0..15` while all 16 blocks are still in cache. However, during the longer `0..31` sweeps and their reversed counterparts (`31..0`), the working set (`32` blocks) is twice the cache size (`16` blocks), causing LRU to thrash on the repeated passes.
- **MRU (74 hits, 46.25% hit rate):** MRU performs significantly better here because it sacrifices only 1 way per set to absorb the overflow blocks while keeping 7 ways per set pinned across both the forward and reversed sweeps. This cuts AMAT from `145.0000 ns` (LRU) down to `87.0000 ns` (MRU) and cuts total access time from `23,200 ns` to `13,920 ns`.

### c. Random Sequence (64 block accesses in `0..1023`)
- **Sequence used (Seed 1):** `642, 2, 540, 1004, 991, 287, 627, 738, 436, 1018, 466, 500, 142, 413, 253, 158, 500, 68, 404, 785, 292, 195, 43, 437, 604, 817, 301, 210, 673, 559, 776, 197, 738, 465, 788, 1018, 245, 775, 156, 331, 423, 255, 155, 743, 590, 130, 271, 49, 637, 886, 244, 1013, 735, 411, 309, 693, 975, 945, 709, 940, 854, 956, 117, 40`
- **Comparison:** Because 64 blocks are randomly sampled from a large 1024-block main memory, most accesses are compulsory (cold) misses for both policies, so hit rates are very low for both LRU (`1.56%`) and MRU (`3.13%`). Even when a block repeats (like `500`, `738`, or `1018`), MRU occasionally retains older blocks longer while LRU favors blocks re-accessed within a short window of fewer than 8 other blocks mapping to the same set.

### Overall Conclusion
In an 8-Way BSA cache where a looping workload exceeds cache capacity (such as the Sequential and Mid-Repeat test cases), **MRU outperforms LRU** because it prevents full-cache thrashing by keeping 7 of the 8 ways per set populated with reusable blocks. On purely uniform random accesses across 1024 blocks, both policies perform similarly due to the dominance of cold misses.

---

## 4. How to Run Locally
```bash
npm install
npm run dev
```
