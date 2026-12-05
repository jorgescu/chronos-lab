import { performance } from "node:perf_hooks";
import os from "node:os";
import { simulate } from "../packages/scheduler-core/src/simulate.ts";
const taskCount = 12;
const s = {
  version: 1,
  unit: "ticks",
  horizon: 100000,
  policy: "EDF",
  tasks: Array.from({ length: taskCount }, (_, i) => ({
    id: "T" + i,
    T: 1000,
    C: 110,
    D: 1000,
    offset: i,
    priority: i,
  })),
};
simulate(s);
const times = [];
let result;
for (let i = 0; i < 7; i++) {
  const start = performance.now();
  result = simulate(s);
  times.push(performance.now() - start);
}
times.sort((a, b) => a - b);
console.log(
  JSON.stringify(
    {
      os: os.platform(),
      arch: os.arch(),
      node: process.version,
      cpu: os.cpus()[0].model,
      taskCount,
      jobs: result.jobs.length,
      events: result.events.length,
      runs: 7,
      median_ms: times[3],
      max_ms: times[6],
      trace_bytes: Buffer.byteLength(JSON.stringify(result)),
      peak_process_rss_kib: process.resourceUsage().maxRSS,
    },
    null,
    2,
  ),
);
