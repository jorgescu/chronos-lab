// Sequence is authoritative. Timestamps are comparable only inside one recording.
const text = (s) => typeof s === "string" && !!s.trim();
function freezeJSON(x, seen = new Set()) {
  if (
    x === null ||
    ["string", "boolean"].includes(typeof x) ||
    Number.isFinite(x)
  )
    return x;
  if (
    typeof x !== "object" ||
    seen.has(x) ||
    !(Array.isArray(x) || Object.getPrototypeOf(x) === Object.prototype)
  )
    throw Error("Payload must be JSON data");
  seen.add(x);
  for (const v of Array.isArray(x) ? x : Object.values(x)) freezeJSON(v, seen);
  seen.delete(x);
  return Object.freeze(x);
}
export function record(rows) {
  const ids = new Map(),
    counts = new Map();
  const events = [];
  let domain,
    prev = -Infinity;
  for (const input of rows) {
    const e = freezeJSON(structuredClone(input));
    if (
      e.schemaVersion !== "1.0" ||
      e.sequence !== events.length ||
      ![e.id, e.type, e.source, e.clockDomain].every(text) ||
      !Object.hasOwn(e, "payload") ||
      !Number.isFinite(e.timestamp) ||
      e.timestamp < prev ||
      ids.has(e.id) ||
      !/^(simulation|ordinal|monotonic|utc):.+:.+$/.test(e.clockDomain) ||
      (domain && domain !== e.clockDomain) ||
      (e.severity !== undefined &&
        !["info", "warning", "critical"].includes(e.severity)) ||
      ["entityId", "correlationId", "causationId"].some(
        (k) => k in e && !text(e[k]),
      ) ||
      (e.causationId && !ids.has(e.causationId))
    )
      throw Error("Invalid event at " + events.length);
    domain = e.clockDomain;
    prev = e.timestamp;
    ids.set(e.id, e);
    counts.set(e.type, (counts.get(e.type) || 0) + 1);
    events.push(e);
  }
  return Object.freeze({
    events: Object.freeze(events),
    counts: Object.freeze(Object.fromEntries(counts)),
    get: (id) => ids.get(id),
    filter: (fn) => events.filter(fn),
    related: (id) => events.filter((e) => id && e.correlationId === id),
    reconstruct(index, reduce, initial) {
      if (!Number.isInteger(index) || index < -1 || index >= events.length)
        throw RangeError("Index outside trace");
      let state = initial;
      for (let i = 0; i <= index; i++) state = reduce(state, events[i]);
      return state;
    },
  });
}

export function event(
  source,
  clockDomain,
  sequence,
  timestamp,
  type,
  entityId,
  payload,
  extra = {},
) {
  return {
    schemaVersion: "1.0",
    id: "e" + sequence,
    source,
    clockDomain,
    sequence,
    timestamp,
    type,
    entityId,
    payload,
    ...extra,
  };
}

// One move per timer. A slow frame delays playback instead of discarding events.
export function transport(trace, clock = globalThis) {
  let index = 0,
    direction = 0,
    timer,
    rate = 2,
    generation = 0,
    disposed = false;
  const last = trace.events.length - 1,
    listeners = new Set();
  const cancel = () => {
    generation++;
    clock.clearTimeout(timer);
    direction = 0;
  };
  const emit = (kind) => {
    for (const fn of listeners)
      fn({ index, direction, kind, event: trace.events[index] });
  };
  function schedule() {
    const g = generation;
    timer = clock.setTimeout(() => {
      if (g !== generation) return;
      index += direction;
      if (index === 0 || index === last) cancel();
      else schedule();
      emit("tick");
    }, 1000 / rate);
  }
  return {
    get index() {
      return index;
    },
    get direction() {
      return direction;
    },
    subscribe(fn) {
      if (!disposed) listeners.add(fn);
      return () => listeners.delete(fn);
    },
    seek(i, kind = "seek") {
      if (!Number.isInteger(i)) throw RangeError("Integer index required");
      if (disposed || last < 0) return;
      cancel();
      index = Math.max(0, Math.min(last, i));
      emit(kind);
    },
    pause() {
      cancel();
      emit("pause");
    },
    play(d = 1, hz = 2) {
      if (
        ![-1, 1].includes(d) ||
        !(Number.isFinite(hz) && hz >= 0.5 && hz <= 20)
      )
        throw RangeError("Invalid playback");
      if (disposed || last < 1) return;
      cancel();
      direction = d;
      rate = hz;
      if (index === (d === 1 ? last : 0)) index = d === 1 ? 0 : last;
      schedule();
      emit("play");
    },
    dispose() {
      disposed = true;
      cancel();
      listeners.clear();
    },
  };
}
