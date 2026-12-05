import { event, record } from "./core.js";

export function schedulerState() {
  return {
    cpu: null,
    ready: new Set(),
    blocked: new Set(),
    owner: null,
    misses: 0,
    switches: 0,
    lastJob: null,
    busy: 0,
    time: 0,
  };
}
// The reducer owns its mutable accumulator. It never writes to source events.
export function schedulerStep(s, e) {
  const id = e.entityId;
  if (s.cpu) s.busy += e.timestamp - s.time;
  s.time = e.timestamp;
  switch (e.type) {
    case "preempt":
      s.cpu = null;
      s.ready.add(id);
      break;
    case "release":
      s.ready.add(id);
      break;
    case "unblock":
      s.blocked.delete(id);
      s.ready.add(id);
      break;
    case "dispatch":
    case "resume":
      if (s.lastJob && s.lastJob !== id) s.switches++;
      s.lastJob = id;
      s.cpu = id;
      s.ready.delete(id);
      break;
    case "finish":
      s.cpu = null;
      s.ready.delete(id);
      break;
    case "acquire":
      s.owner = id;
      break;
    case "unlock":
      s.owner = null;
      break;
    case "block":
      if (s.cpu === id) s.cpu = null;
      s.blocked.add(id);
      s.ready.delete(id);
      break;
    case "deadline_missed":
      s.misses++;
      break;
  }
  return s;
}
export function chronos(result, scenario) {
  const domain = "simulation:chronos:" + scenario.unit;
  let lock, unlock, block;
  const trace = record(
    result.events.map((p, i) => {
      const id = p.taskId + "#" + p.seq,
        key = "e" + i;
      const extra = { correlationId: id };
      if (p.event === "deadline_missed") extra.severity = "critical";
      if (p.event === "acquire") lock = key;
      if (p.event === "block") {
        block = key;
        extra.causationId = lock;
        extra.severity = "warning";
      }
      if (p.event === "unlock") {
        lock = null;
        unlock = key;
      }
      if (p.event === "unblock") extra.causationId = unlock;
      if (p.event === "donation") extra.causationId = block;
      return event(
        "Chronos / " + scenario.policy + " / " + (scenario.protocol || "plain"),
        domain,
        i,
        p.time,
        p.event,
        id,
        p,
        extra,
      );
    }),
  );
  // Bounded number of checkpoints regardless of backlog. Seek cost includes cloning two sets.
  const stride = Math.max(32, Math.ceil(trace.events.length / 64)),
    checkpoints = [];
  const s = schedulerState();
  for (const e of trace.events) {
    if (e.sequence % stride === 0) checkpoints.push(structuredClone(s));
    schedulerStep(s, e);
  }
  return {
    trace,
    scenario,
    result,
    unit: scenario.unit,
    state(i) {
      if (!trace.events[i]) throw RangeError("No such scheduling event");
      const k = Math.floor(i / stride),
        copy = structuredClone(checkpoints[k]);
      for (let j = k * stride; j <= i; j++)
        schedulerStep(copy, trace.events[j]);
      return copy;
    },
  };
}

export function agentTrace(run) {
  if (run.provider !== "fake" || run.schema !== 1)
    throw Error("Only synthetic v1 recordings");
  const ids = new Map();
  return record(
    run.events.map(
      ({ seq, stage, code, parent, tokens, tool, calls, state, hash }, i) => {
        if (
          !Number.isSafeInteger(seq) ||
          ids.has(seq) ||
          (parent !== null && !ids.has(parent))
        )
          throw Error("Invalid agent recording");
        ids.set(seq, "e" + i);
        return event(
          "Agent Trace Lab / " + run.fixture,
          "ordinal:executor:step",
          i,
          seq,
          code,
          stage,
          { seq, stage, code, parent, tokens, tool, calls, state, hash },
          {
            correlationId: run.fixture,
            ...(parent === null ? {} : { causationId: ids.get(parent) }),
            severity:
              state === "FAILED"
                ? "critical"
                : /deny|retry|error/.test(code)
                  ? "warning"
                  : "info",
          },
        );
      },
    ),
  );
}
export function journal(run) {
  return record(
    run.events.map(({ seq, at, kind, token }, i) =>
      event(
        "Faultline Queue / " + run.fault,
        "ordinal:journal:sequence",
        i,
        seq,
        kind,
        "lease " + token,
        { at, seq, kind, token },
        {
          severity:
            kind === "DEAD_LETTER"
              ? "critical"
              : /CRASH|EXPIRED|RETRY|TIMEOUT|DISCONNECT/.test(kind)
                ? "warning"
                : "info",
        },
      ),
    ),
  );
}
export function scienceTrace(trace, study) {
  if (trace.schema !== "science-trace/1") throw Error("Unsupported trace");
  const ids = new Map();
  return record(
    trace.events.map((p, i) => {
      if (
        !Number.isSafeInteger(p.seq) ||
        ids.has(p.seq) ||
        (p.parent !== null && !ids.has(p.parent))
      )
        throw Error("Invalid science row");
      ids.set(p.seq, "e" + i);
      return event(
        "Paper & Field Lab / " + study,
        "ordinal:science:step",
        i,
        p.seq,
        p.code,
        p.stage,
        p,
        {
          correlationId: trace.input,
          ...(p.parent == null ? {} : { causationId: ids.get(p.parent) }),
        },
      );
    }),
  );
}
export function spatial(rows) {
  return record(
    rows.map((p, i) => {
      if (
        !["Valid", "Invalid", "Inconclusive"].includes(p.decision) ||
        !Number.isFinite(p.distance_mm)
      )
        throw Error("Invalid paired evidence");
      const type =
        p.decision === "Valid"
          ? "verified"
          : p.decision === "Inconclusive"
            ? "inconclusive"
            : p.penetrating
              ? "collision"
              : "constraint_failed";
      return event(
        "Geometry Lab / Forma + Runout",
        "ordinal:spatial:case",
        i,
        i + 1,
        type,
        p.subject,
        p,
        {
          severity:
            type === "verified"
              ? "info"
              : type === "inconclusive"
                ? "warning"
                : "critical",
        },
      );
    }),
  );
}
