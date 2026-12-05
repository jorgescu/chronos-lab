import { record, event } from "../lib/core.js";
import { chronos, agentTrace, journal } from "../lib/adapters.js";
import { simulate } from "../../packages/scheduler-core/src/simulate.ts";
import crossover from "../../fixtures/crossover.json" with { type: "json" };
import overload from "../../fixtures/overload.json" with { type: "json" };
import blocking from "../../fixtures/blocking.json" with { type: "json" };
import recordings from "./recordings.json" with { type: "json" };

export const agents = Object.keys(recordings.agents),
  journals = Object.keys(recordings.queue);
export function schedule(policy, protocol = "plain", cost = 4, stress = false) {
  const scenario = structuredClone(
    policy === "FP" ? blocking : stress ? overload : crossover,
  );
  Object.assign(scenario, { policy, protocol });
  if (!stress && policy !== "FP") scenario.tasks[1].C = cost;
  return {
    ...chronos(simulate(scenario), scenario),
    kind: "schedule",
    encoding:
      "Lane plot · x is model time. Solid spans show execution, hatching shows blocking, × marks a miss. Vertical line marks selected time, not event order. Inspector state is after this row. Lower base rank wins before donation.",
  };
}
function recorder(name, unit = "tick") {
  const rows = [];
  return {
    rows,
    emit(time, type, id, payload, parent, severity = "info") {
      const e = event(
        "Synthetic / " + name,
        "simulation:" + name + ":" + unit,
        rows.length,
        time,
        type,
        id,
        structuredClone(payload),
        {
          severity,
          correlationId: id,
          ...(parent ? { causationId: parent } : {}),
        },
      );
      rows.push(e);
      return e.id;
    },
  };
}
// Discrete FIFO. An item retries on the next tick; producer stalls until admitted.
export function flow(interval, service, capacity) {
  if (
    ![interval, service, capacity].every(
      (x) => Number.isInteger(x) && x >= 1 && x <= 12,
    )
  )
    throw RangeError("Flow parameters");
  const { rows, emit } = recorder("bounded FIFO");
  let count = 0,
    delivered = 0,
    next = 0,
    total = 0,
    retries = 0,
    pending,
    active;
  const queue = [];
  for (let t = 0; delivered < 12; t++) {
    function append(item, type, reason, parent, warning = false) {
      item.edge = emit(
        t,
        type,
        item.id,
        {
          reason,
          queue: queue.map((x) => x.id),
          active: active?.id || "—",
          pending: pending?.id || "—",
          delivered,
          retries,
          total,
          capacity,
        },
        parent,
        warning ? "warning" : "info",
      );
    }
    if (active && active.end === t) {
      const item = active;
      active = null;
      total += t - item.created;
      delivered++;
      append(
        item,
        "delivered",
        "Service complete after " +
          (t - item.created) +
          " ticks since first offer.",
        item.edge,
      );
    }
    function start() {
      if (!active && queue.length) {
        active = queue.shift();
        active.end = t + service;
        append(
          active,
          "dequeue",
          "The oldest waiting item enters service.",
          active.edge,
        );
      }
    }
    start();
    if (t >= next && count < 12) {
      pending ??= { id: "J" + (count + 1), created: t };
      if (queue.length === capacity) {
        retries++;
        append(
          pending,
          "retry",
          "No free slot. Producer holds this item and retries next tick.",
          pending.edge,
          true,
        );
      } else {
        const item = pending;
        pending = null;
        queue.push(item);
        count++;
        next = t + interval;
        append(
          item,
          "enqueue",
          "Producer admitted one item to the FIFO.",
          item.edge,
        );
        start();
      }
    }
  }
  return {
    trace: record(rows),
    kind: "flow",
    unit: "ticks",
    encoding:
      "FIFO view · one cell per waiting slot. Order runs left to right from oldest to newest. Height on the depth plot is occupancy after each row.",
    limit:
      "Single producer and consumer. Latency includes blocked offers. No network delays.",
    details: ({ payload: p, timestamp: t }) => ({
      Waiting: p.queue.length + "/" + capacity,
      "In service": p.active,
      Retries: p.retries,
      Delivered: p.delivered,
      "Items / tick": t ? (p.delivered / t).toFixed(2) : "—",
      "Mean latency": p.delivered
        ? (p.total / p.delivered).toFixed(2) + " ticks"
        : "—",
    }),
  };
}

export function agent(name) {
  const run = recordings.agents[name];
  return {
    trace: agentTrace(run),
    kind: "agent",
    unit: "step",
    run,
    encoding:
      "Step strip · each mark is one recorded executor row. Link follows the recorded parent. Meter rounds token budget used to 40 cells.",
    limit:
      "Rule-based fixture. No internal reasoning, context-window occupancy, memory contents or provider billing is available.",
    explain: (e) =>
      e.payload.stage +
      " · " +
      (e.payload.tool || "no tool") +
      " · " +
      e.payload.state,
    details: ({ payload: p }) => ({
      State: p.state,
      Tool: p.tool || "—",
      Calls: p.calls + "/" + run.budget.calls,
      "Budget tokens": p.tokens + "/" + run.budget.tokens,
      "Final effects": run.effects,
      Seed: run.seed,
    }),
  };
}
export function database(name) {
  const run = recordings.queue[name];
  return {
    trace: journal(run),
    kind: "journal",
    unit: "seq",
    encoding:
      "Step strip · one mark per journal row. Database sequence orders rows. The original wall clock is retained in the payload.",
    limit:
      "Recorded database lab run with synthetic recipient. No parent links recorded.",
    details: ({ payload: p }) => ({
      Token: p.token,
      Recorded: p.at,
      "Total attempts": run.check.attempt,
      "Final effects": run.check.effects,
      "Final outbox": run.check.outbox,
    }),
  };
}
// Discrete samples of a rigid square moving horizontally past a fixed square.
export function space(y, clearance) {
  const { rows, emit } = recorder("rectangle test", "sample");
  for (let i = 0; i <= 48; i++) {
    const x = i - 24,
      dx = Math.abs(x) - 10,
      dy = Math.abs(y) - 10;
    const area = Math.max(0, -dx) * Math.max(0, -dy);
    const gap = Math.hypot(Math.max(0, dx), Math.max(0, dy));
    const type =
      area > 0
        ? "collision"
        : gap < clearance
          ? "constraint_failed"
          : gap === 0
            ? "contact"
            : "verified";
    const reason = area
      ? "Interiors overlap."
      : gap < clearance
        ? "Separation is below the required clearance."
        : "Separation meets the constraint.";
    emit(
      i,
      type,
      "B",
      { reason, x, y, gap, area, clearance },
      null,
      area || gap < clearance ? "critical" : "info",
    );
  }
  return {
    trace: record(rows),
    kind: "space",
    unit: "sample",
    encoding:
      "Plane · A at origin. B at (x,y). Each square is 10 × 10. Hatching covers positive intersection area. Dashed perimeter marks minimum separation from A.",
    limit:
      "2D axis-aligned squares. Contact passes at zero clearance. Only sampled poses are tested. No CAD or swept-volume verification.",
    details: ({ payload: p }) => ({
      "B centre": p.x + ", " + p.y,
      Gap: +p.gap.toFixed(3),
      Area: p.area,
      Required: p.clearance,
      Pose: p.area || p.gap < clearance ? "fail" : "pass",
    }),
  };
}
// Two alternating actors. Their programs are interpreted, with a bounded permit pool.
export function locks(pair, fix) {
  const { rows, emit } = recorder("interleaving", "turn"),
    actors = ["P", "Q"];
  const pools = pair ? { X: [], Y: [] } : { S: [] },
    limit = pair || fix ? 1 : 2;
  const programs = actors.map((_, i) =>
    pair
      ? i && !fix
        ? ["Y", "X", "exit"]
        : ["X", "Y", "exit"]
      : ["S", "read", "write", "exit"],
  );
  const pc = [0, 0],
    local = [null, null];
  let shared = 0,
    stalled = 0;
  function log(id, type, reason, sev) {
    emit(
      rows.length,
      type,
      id,
      { reason, pc, local, shared, pools, limit },
      null,
      sev,
    );
  }
  while (pc.some((n, i) => n < programs[i].length)) {
    for (const [i, id] of actors.entries()) {
      const op = programs[i][pc[i]];
      if (!op) continue;
      if (op in pools && pools[op].length === limit) {
        stalled++;
        log(
          id,
          "block",
          "Waiting for " + op + " held by " + pools[op].join(", ") + ".",
          "warning",
        );
        continue;
      }
      stalled = 0;
      pc[i]++;
      if (op in pools) {
        pools[op].push(id);
        log(id, "acquire", "Permit granted on " + op + ".");
      }
      if (op === "read") {
        local[i] = shared;
        log(id, op, "Copied the shared value into a local register.");
      }
      if (op === "write") {
        shared = local[i] + 1;
        log(id, op, "Stored local register + 1.");
      }
      if (op === "exit") {
        for (const k of Object.keys(pools))
          pools[k] = pools[k].filter((x) => x !== id);
        log(id, "unlock", "Released all permits.");
      }
    }
    if (stalled >= 2) {
      log(
        "pool",
        "deadlock",
        "Neither actor can obtain the second lock.",
        "critical",
      );
      break;
    }
  }
  if (stalled < 2) {
    if (!pair && shared !== 2)
      log(
        "counter",
        "lost_update",
        "Two increments produced " + shared + ".",
        "critical",
      );
    else
      log(
        "pool",
        "verified",
        pair ? "Both actors finished." : "Both increments survived.",
      );
  }
  return {
    trace: record(rows),
    kind: "locks",
    unit: "turn",
    pair,
    encoding:
      "Permit view · each row shows current owners. Step strip marks one attempted instruction or final check.",
    limit: "One round-robin interleaving. No exhaustive concurrency proof.",
    details: ({ payload: p }) => ({
      "P / Q steps": p.pc.join(" / "),
      Permits: p.limit,
      ...(pair
        ? {}
        : {
            "P local": p.local[0] ?? "—",
            "Q local": p.local[1] ?? "—",
            Counter: p.shared,
          }),
    }),
  };
}

import { scienceTrace } from "../lib/adapters.js";
import evidence from "./science.json" with { type: "json" };
export function science() {
  return {
    trace: scienceTrace(evidence.trace, "Schneider"),
    kind: "science",
    unit: "step",
    encoding:
      "Step strip · ordinal execution rows. The line follows a recorded parent.",
    limit:
      "Execution success describes the workflow. The study verdict applies to the full experiment. Field evolution and individual discrepancies are in Field Lab and Paper Lab.",
    explain: (e) => e.payload.operation,
    details: ({ payload: p }) => ({
      Stage: p.stage,
      Workflow: p.state,
      "Study verdict": evidence.status,
      "Total discrepancies": evidence.discrepancies,
    }),
  };
}
import { spatial } from "../lib/adapters.js";
import pairs from "./pairs.json" with { type: "json" };
export function assembly() {
  return {
    trace: spatial(pairs),
    kind: "assembly",
    unit: "case",
    encoding:
      "Gap view · origin at contact. Signed directional gap extends left for overlap, right for separation. Dotted line is required clearance. Step strip orders independent cases.",
    limit:
      "Nine recorded pair checks. No live 3D solver or temporal path. Contact near tolerance can be inconclusive. Penetration flag and unsigned distance are independent.",
    explain: ({ payload: p }) =>
      p.kind + " · " + p.subject + " / " + p.side + " · " + p.decision,
    details: ({ payload: p }) => ({
      Width: p.w + " mm",
      "Signed gap": p.measured + " mm",
      Minimum: p.minimum + " mm",
      "Runout distance": +p.distance_mm.toPrecision(5) + " mm",
      Penetrating: String(p.penetrating),
      Tolerance: p.eps + " mm",
    }),
  };
}
import field from "./field.json" with { type: "json" };
export function cavity() {
  const trace = record(
    field.map((row, i) =>
      event(
        "Field Lab / Meep 1.25",
        "ordinal:cavity:mesh",
        i,
        i + 1,
        row.relative <= row.tolerance ? "verified" : "verification_failed",
        "N" + row.n,
        { ...row, errorRatio: row.relative / field[0].relative },
        { correlationId: "square" },
      ),
    ),
  );
  return {
    trace,
    kind: "cavity",
    unit: "mesh",
    encoding:
      "Error meter · relative frequency error divided by coarse-grid error, rounded to 40 cells. Contour excursion scales with that fraction.",
    limit:
      "Two independent mesh resolutions. This sequence alone cannot establish asymptotic convergence or empirical validity.",
    explain: (e) =>
      "Error relative to the analytical frequency of the square cavity.",
    details: ({ payload: p }) => ({
      "Mesh n": p.n,
      Frequency: p.frequency.toPrecision(7),
      Reference: p.reference.toPrecision(7),
      "Rel. error": p.relative.toExponential(3),
      Tolerance: p.tolerance,
    }),
  };
}
