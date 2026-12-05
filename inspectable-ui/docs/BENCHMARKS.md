# Cost of inspection

[Raw measurement](benchmark.json) · Linux, Node 24.22.3, headless Chromium 158, 1280 × 900. One run on a shared host. From the root, build both applications, install Playwright Chromium or set CHRONOS_CHROMIUM, then run:

```sh
FRAMES=7200 node --expose-gc inspectable-ui/tests/bench.mjs
```

| Synthetic rows | Clone, validate and index | Rows/s | Heap delta after GC |
|---|---:|---:|---:|
| 1,000 | 3.76 ms | 266,239 | 0.21 MB |
| 10,000 | 30.74 ms | 325,264 | 3.59 MB |
| 60,000 | 160.11 ms | 374,754 | 19.07 MB |

Input generation is excluded. Heap deltas are process-level estimates. On the 3000-tick crossover, 4,971 emitted events cost 2.58 ms to simulate and 18.40 ms more to adapt and checkpoint. One thousand indexed reconstructions took 3.82 ms. Opening the workbench panel incurs this indexing cost synchronously.

| Browser measurement | Result |
|---|---:|
| Local navigation to DOMContentLoaded end | 38.7 ms |
| 7,200 synthetic slider inputs with forced layout, p95 | 3.0 ms |
| rAF interval, p95 | 16.8 ms |
| Frame intervals over 25 ms | 52 / 7,199 |
| Long tasks in the observed page | 8 |
| Wrong selected records | 0 |
| DOM element count at start / end | 437 / 442 |
| Offline render plus PCM encoding, 64 alerts at 8 events/s | 148 ms |

This stress run spans about two minutes. Frame gaps are a proxy for missed refreshes. The variable ruler length affects node counts. The page observer includes startup and offline audio work. Physical dropped frames, hardware input latency, live audio callback load, underruns and multi-hour stability are unmeasured.

The measured lab was 31,596 bytes gzip before inserting these results into its benchmark panel. After the benchmark panel update and moving deadline glyphs above waits, final lab HTML is 81,577 bytes or 31,741 gzip. The ESM bundle is 8,713 bytes gzip. Chronos JS + CSS grew from 245,128 to 263,143 uncompressed bytes (+7.35%). The worker is unchanged.

Enforced budgets are ≤32 KiB lab and ≤10 KiB module gzip, plus zero selection mismatches. Diagnostic targets for this environment are p95 seek below 8 ms and p95 frame interval below 20 ms. These targets leave headroom under a 60 Hz refresh budget and are not guarantees across devices.
