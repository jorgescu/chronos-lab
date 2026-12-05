import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { simulate } from "../packages/scheduler-core/src/simulate.ts";
import { validate } from "../packages/scheduler-core/src/validate.ts";
import {
  responseTime,
  analyze,
} from "../packages/scheduler-core/src/analysis.ts";
import { encodeScenario, decodeScenario } from "../apps/web/share.js";
const get = (n) =>
  JSON.parse(
    readFileSync(new URL("../fixtures/" + n + ".json", import.meta.url)),
  );
test("crossover has explicit independent RM and EDF finishes", () => {
  let s = get("crossover");
  let a = simulate(s),
    b = simulate({ ...s, policy: "EDF" });
  assert.equal(a.misses, 1);
  assert.equal(b.misses, 0);
  assert.equal(a.jobs.find((j) => j.id === "B").finish, 8);
  assert.equal(b.jobs.find((j) => j.id === "B").finish, 6);
});
test("response iteration includes explicit B and reports inconclusive matches correctly", () => {
  assert.deepEqual(responseTime(4, 10, [{ C: 2, T: 5 }], 1).steps, [5, 7, 9]);
  assert.equal(responseTime(4, 7, [{ C: 2, T: 5 }]).status, "exceeds");
  assert.equal(analyze(get("crossover")).rmTest, "inconclusive");
  assert.equal(analyze(get("blocking")).rta.length, 0);
});
test("implicit EDF test includes exact unity and refuses constrained/offset-jitter extensions", () => {
  let s = get("feasible");
  s.tasks[2].C = 8;
  assert.equal(analyze(s).edfTest, "feasible");
  assert.equal(analyze(get("deadline")).edfTest, "outside assumptions");
  assert.equal(analyze(get("jitter")).edfTest, "outside assumptions");
});
test("mutex donation and revocation move H across the deadline", () => {
  let s = get("blocking");
  for (const policy of ["FP", "EDF"])
    for (const [protocol, finish, wait, misses] of [
      ["plain", 11, 7, 1],
      ["inherit", 7, 3, 0],
    ]) {
      const r = simulate({ ...s, protocol, policy }),
        h = r.jobs.find((j) => j.id === "H");
      assert.deepEqual(
        [h.finish, h.blockedFor, r.misses],
        [finish, wait, misses],
      );
      assert.deepEqual(
        r.segments.map((x) => [x.id, x.end]),
        protocol === "plain"
          ? [
              ["L", 1],
              ["M", 6],
              ["L", 9],
              ["H", 11],
              ["L", 12],
            ]
          : [
              ["L", 1],
              ["M", 2],
              ["L", 5],
              ["H", 7],
              ["M", 11],
              ["L", 12],
            ],
      );
    }
});
test("a job can acquire partway through execution; final unlock precedes next acquisition", () => {
  const s = get("blocking");
  s.tasks = [
    {
      id: "L",
      C: 5,
      T: 20,
      D: 20,
      offset: 0,
      priority: 3,
      lock: { at: 1, length: 3 },
    },
    {
      id: "H",
      C: 2,
      T: 20,
      D: 20,
      offset: 2,
      priority: 1,
      lock: { at: 1, length: 1 },
    },
  ];
  const r = simulate(s);
  assert.deepEqual(
    r.events
      .filter((e) => ["acquire", "block", "unlock"].includes(e.event))
      .map((e) => [e.time, e.event, e.taskId]),
    [
      [1, "acquire", "L"],
      [3, "block", "H"],
      [5, "unlock", "L"],
      [5, "acquire", "H"],
      [6, "unlock", "H"],
    ],
  );
});
test("scenario link round trip covers unicode, lock and jitter; bounded untrusted inputs", () => {
  const s = { ...get("blocking"), name: "Inversión ⏱" };
  s.tasks[1].jitter = [0, 1];
  assert.deepEqual(decodeScenario(encodeScenario(s, 9)), {
    scenario: validate(s),
    index: 9,
  });
  assert.throws(() => decodeScenario("#" + "x".repeat(17000)));
  for (const edit of [
    (t) => (t.C = 0),
    (t) => (t.T = Infinity),
    (t) => (t.offset = -1),
    (t) => (t.jitter = [t.D]),
    (t) => (t.id = "<img>"),
    (t) => (t.lock = { at: 0, length: 10000 }),
  ]) {
    const c = get("blocking");
    edit(c.tasks[0]);
    assert.throws(() => simulate(c));
  }
  assert.throws(() => simulate({ ...get("feasible"), horizon: 100_000_000 }));
});
test("all fixtures serialize deterministically and conserve service per job", () => {
  for (const file of readdirSync("fixtures").filter((f) =>
    f.endsWith(".json"),
  )) {
    const s = get(file.slice(0, -5)),
      r = simulate(s);
    assert.deepEqual(r, simulate(s));
    assert.ok(
      r.events.every((e, i) => i === 0 || e.time >= r.events[i - 1].time),
    );
    assert.ok(
      r.segments.every(
        (v, i) => v.end > v.start && (!i || r.segments[i - 1].end === v.start),
      ),
    );
    for (const j of r.jobs)
      assert.equal(
        r.segments
          .filter((k) => j.id === k.id && j.seq === k.seq)
          .reduce((a, v) => a + v.end - v.start, 0),
        j.executed,
      );
    assert.equal(r.misses, r.jobs.filter((j) => j.finish > j.deadline).length);
  }
});
test("no release in window, and a pending job drains beyond horizon", () => {
  const s = get("tie");
  for (const t of s.tasks) t.offset = s.horizon;
  assert.deepEqual(simulate(s).jobs, []);
  const one = {
    ...s,
    horizon: 1,
    tasks: [{ ...s.tasks[0], offset: 0, C: 5, D: 5 }],
  };
  const r = simulate(one);
  assert.deepEqual([r.end, r.misses], [5, 0]);
});
test("large response iteration preserves the exact first exceedance", () => {
  const a = responseTime(100000000, 100000000, [{ C: 100000000, T: 1 }]);
  assert.equal(a.value, "10000000100000000");
});
test("seven independent golden traces pin each interval and miss count", () => {
  const golden = JSON.parse(
    readFileSync(new URL("./golden/schedules.json", import.meta.url)),
  );
  for (const [name, expected] of Object.entries(golden)) {
    const r = simulate(get(name));
    assert.deepEqual(
      {
        segments: r.segments.map((x) => [
          x.id === null ? null : x.id + "#" + x.seq,
          x.start,
          x.end,
        ]),
        misses: r.misses,
      },
      expected,
      name,
    );
  }
});
