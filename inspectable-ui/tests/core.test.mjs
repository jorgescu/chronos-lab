import test from "node:test";
import a from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import * as api from "../lib/index.js";
import * as m from "../lab/models.js";
import { simulate } from "../../packages/scheduler-core/src/simulate.ts";
import { ticks, ownersFor } from "../lib/bencho.js";

test("schema, immutable recording, tied timestamps and invalid clocks", () => {
  const x = api.event("test", "monotonic:x:ms", 0, 1, "tool", "A", { v: [1] });
  const y = { ...x, id: "e1", sequence: 1, causationId: "e0" };
  const t = api.record([x, y]);
  x.payload.v.pop();
  a.equal(t.get("e0").payload.v[0], 1);
  a.equal(t.counts.tool, 2);
  a.throws(() => t.events[1].payload.v.push(2));
  for (const change of [
    { timestamp: 0 },
    { clockDomain: "utc:x:ms" },
    { id: "e0" },
    { sequence: 4 },
    { timestamp: NaN },
    { schemaVersion: "2" },
    { payload: undefined },
    { causationId: "e1" },
    { source: "" },
    { severity: "red" },
  ])
    a.throws(() => api.record([x, { ...y, ...change }]));
});
test("transport pauses, cancels stale callbacks, wraps and reverses", () => {
  let callback;
  const p = api.transport(m.space(0, 0).trace, {
    clearTimeout() {},
    setTimeout(f) {
      callback = f;
    },
  });
  const seen = [];
  const off = p.subscribe((x) => seen.push(x.index));
  p.play();
  callback();
  const stale = callback;
  p.seek(0);
  stale();
  p.play(-1);
  callback();
  p.pause();
  callback();
  a.deepEqual(seen, [0, 1, 0, 48, 47, 47]);
  off();
  p.play();
  p.dispose();
  callback();
  a.equal(p.index, 47);
  a.throws(() => p.play(1, Infinity));
  a.throws(() => p.seek(NaN));
});
test("30 fixture results match pre-integration digest and reconstructed states", () => {
  const dir = new URL("../../fixtures/", import.meta.url);
  const hash = createHash("sha256");
  for (const file of readdirSync(dir)
    .filter((x) => x.endsWith("json"))
    .sort()) {
    for (const policy of ["RM", "EDF", "FP"]) {
      const scenario = {
        ...JSON.parse(readFileSync(new URL(file, dir))),
        policy,
      };
      const r = simulate(scenario),
        d = api.chronos(r, scenario);
      const linear = api.schedulerState();
      for (const e of d.trace.events) {
        api.schedulerStep(linear, e);
        if (e.sequence % 19 === 0) a.deepEqual(d.state(e.sequence), linear);
      }
      a.equal(linear.busy, r.busy);
      a.equal(linear.misses, r.misses);
      a.equal(linear.ready.size + linear.blocked.size, 0);
      a.equal(linear.owner, null);
      hash.update(JSON.stringify(r));
    }
  }
  a.equal(
    hash.digest("hex"),
    "655b014b9c5007ce780358b8420f47e9adcebade6843867b9ea49f796686dd55",
  );
});
test("crossover, donation, correlation and reverse reconstruction", () => {
  const d = m.schedule("FP", "inherit"),
    t = d.trace;
  const e = t.filter((e) => e.type === "donation")[0];
  a.equal(t.get(e.causationId).type, "block");
  for (let i = t.events.length - 1; i >= 0; i--)
    a.deepEqual(
      d.state(i),
      t.reconstruct(i, api.schedulerStep, api.schedulerState()),
    );
  a.equal(m.schedule("RM").result.misses, 1);
  a.equal(m.schedule("EDF").result.misses, 0);
  a.ok(t.related("H#1").length > 2);
});
test("bounded offers and permit interventions", () => {
  for (const [rate, service, cap] of [
    [1, 4, 2],
    [4, 1, 3],
    [1, 5, 1],
  ]) {
    const d = m.flow(rate, service, cap);
    a.equal(d.trace.counts.delivered, 12);
    a.equal(!!d.trace.counts.retry, rate < service);
    for (const e of d.trace.events) a.ok(e.payload.queue.length <= cap);
  }
  for (const pair of [true, false]) {
    a.equal(m.locks(pair, true).trace.events.at(-1).type, "verified");
    a.equal(
      m.locks(pair, false).trace.events.at(-1).type,
      pair ? "deadlock" : "lost_update",
    );
  }
});
test("area, contact, diagonal clearance and failed constraints", () => {
  a.equal(m.space(0, 0).trace.events[24].payload.area, 100);
  a.equal(m.space(10, 0).trace.events[24].type, "contact");
  a.equal(m.space(10, 1).trace.events[24].type, "constraint_failed");
  a.equal(m.space(14, 1).trace.events[37].payload.gap, 5);
});
test("public recordings preserve order, parent and study scope", () => {
  for (const d of [
    ...m.agents.map(m.agent),
    ...m.journals.map(m.database),
    m.science(),
  ])
    a.ok(d.trace.events.length);
  const t = m.agent("authority").trace;
  a.equal(t.get("e10").causationId, "e9");
  a.ok(
    !t.events.some(
      (e) => e.type === "dispatch" && e.payload.tool === "calendar.reserve",
    ),
  );
  a.equal(
    m.database("crash_after_commit_before_ack").trace.counts.OUTBOX_REUSED,
    1,
  );
  a.equal(
    m.science().details(m.science().trace.events[0])["Study verdict"],
    "PARTIALLY REPRODUCED",
  );
});
test("finite scrub window and fixed meter", () => {
  a.equal(ticks(100, 999).length, 31);
  a.equal(ticks(0, 0)[0].opacity, 1);
  a.deepEqual(ownersFor([1, 1], 4), [0, 1, null, null]);
});
test("sound starts inert, channels mute and parameters saturate", () => {
  const engine = api.sound(),
    s = api.defaults();
  for (const e of [
    ...m.flow(1, 5, 1).trace.events,
    ...m.schedule("FP").trace.events,
  ]) {
    a.equal(engine.play(e, s), false);
    const group = api.family(e);
    s.channels[group] = null;
    a.equal(api.mapping(e, s).gain, 0);
    for (const st of [-100, 100, NaN]) {
      s.volume = 100;
      s.channels[group] = st;
      const n = api.mapping(e, s);
      a.ok(n.hz >= 80 && n.to <= 1600 && n.gain <= 0.034 && n.attack < n.ms);
    }
  }
  engine.close();
});
test("assembly distinguishes contact, overlap and failed positive clearance", () => {
  const t = m.assembly().trace;
  a.equal(t.counts.inconclusive, 2);
  a.equal(t.get("e2").type, "collision");
  a.equal(t.get("e5").type, "constraint_failed");
  a.equal(t.get("e5").payload.distance_mm, 1.5);
});
test("recorded cavity refinement reduces excursion", () => {
  const rows = m.cavity().trace.events;
  const [a0, a1] = rows.map((e) => api.mapping(e, api.defaults()));
  a.ok(a0.to > a1.to);
  a.ok(rows[1].payload.errorRatio < 1);
});
