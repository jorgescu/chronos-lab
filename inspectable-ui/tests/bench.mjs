import { performance as perf } from "node:perf_hooks";
import { chromium } from "@playwright/test";
import { record, event, chronos } from "../lib/index.js";
import { simulate } from "../../packages/scheduler-core/src/simulate.ts";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
const ms = (x) => +x.toFixed(3);
const sizes = {};
for (const file of [
  "perception.html",
  "inspectable-ui.js",
  "app.js",
  "app.css",
]) {
  const b = await readFile(new URL("../../dist/" + file, import.meta.url));
  sizes[file] = [b.length, gzipSync(b).length];
}
const rows = [];
for (const size of [1000, 10000, 60000]) {
  const input = Array.from({ length: size }, (_, i) =>
    event("Synthetic bench", "simulation:bench:tick", i, i, "signal", "probe", {
      i,
    }),
  );
  global.gc?.();
  const before = process.memoryUsage().heapUsed;
  const start = perf.now(),
    r = record(input),
    elapsed = perf.now() - start;
  global.gc?.();
  rows.push({
    n: r.events.length,
    ms: ms(elapsed),
    eventsPerS: Math.round((size * 1000) / elapsed),
    heapDelta: process.memoryUsage().heapUsed - before,
  });
  if (r.events.length !== input.length) throw Error("Loss");
}
const schedule = JSON.parse(
  await readFile(new URL("../../fixtures/crossover.json", import.meta.url)),
);
schedule.horizon = 3000;
const before = perf.now(),
  r = simulate(schedule),
  middle = perf.now(),
  d = chronos(r, schedule),
  after = perf.now();
for (let i = 0; i < 1000; i++) d.state((i * 117) % r.events.length);
const scheduling = {
  n: r.events.length,
  engineMs: ms(middle - before),
  adaptMs: ms(after - middle),
  seeks1000Ms: ms(perf.now() - after),
};
const browser = await chromium.launch({
  executablePath: process.env.CHRONOS_CHROMIUM,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  await page.goto(new URL("../../dist/perception.html", import.meta.url).href);
  const audio = await page.evaluate(
    async (bundle) => {
      const api = await import(
        URL.createObjectURL(new Blob([bundle], { type: "text/javascript" }))
      );
      const cloud = Array.from({ length: 64 }, () => ({
          type: "deadline_missed",
          severity: "critical",
        })),
        settings = api.defaults();
      settings.volume = 1;
      const start = performance.now(),
        wav = await api.wav(cloud, settings, 8);
      const offlineMs = performance.now() - start;
      return { offlineMs, bytes: wav.size };
    },
    String(
      await readFile(new URL("../../dist/inspectable-ui.js", import.meta.url)),
    ),
  );
  const ui = await page.evaluate(
    async (n) => {
      const d = [],
        jobs = [],
        long = [];
      const observer = new PerformanceObserver((list) =>
        long.push(...list.getEntries().map((e) => e.duration)),
      );
      observer.observe({ type: "longtask", buffered: true });
      const s = document.querySelector(".iu-position"),
        nodes0 = document.querySelectorAll("*").length;
      let prev,
        wrong = 0;
      for (let i = 0; i < n; i++) {
        const t = await new Promise(requestAnimationFrame);
        if (i) d.push(t - prev);
        prev = t;
        const start = performance.now();
        const target = i % (+s.max + 1);
        s.value = target;
        s.dispatchEvent(new Event("input"));
        if (
          !document
            .querySelector("#detail p.meta")
            .textContent.startsWith("e" + target + " ")
        )
          wrong++;
        document.querySelector("#plot").getBoundingClientRect();
        jobs.push(performance.now() - start);
      }
      observer.disconnect();
      const q = (x) =>
        +x.sort((a, b) => a - b)[Math.floor(0.95 * x.length)].toFixed(2);
      return {
        n,
        domMs:
          performance.getEntriesByType("navigation")[0]
            .domContentLoadedEventEnd,
        p95SeekLayoutMs: q(jobs),
        p95FrameMs: q(d),
        gapsOver25ms: d.filter((x) => x > 25).length,
        longTasks: long.length,
        wrong,
        nodes0,
        nodes1: document.querySelectorAll("*").length,
      };
    },
    +(process.env.FRAMES || 360),
  );
  console.log(
    JSON.stringify(
      {
        node: process.version,
        chromium: browser.version(),
        sizes,
        rows,
        scheduling,
        audio,
        ui,
      },
      null,
      2,
    ),
  );
  if (
    ui.wrong ||
    sizes["perception.html"][1] > 32768 ||
    sizes["inspectable-ui.js"][1] > 10240
  )
    throw Error("Budget or selection failure");
} finally {
  await browser.close();
}
