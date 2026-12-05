import { recipes } from "./bencho.js";
export const families = ["activity", "arrival", "waiting", "alert", "success"];
export function family(e) {
  if (
    e.severity === "critical" ||
    /rollback|collision|exhausted|failed/.test(e.type)
  )
    return "alert";
  if (
    e.severity === "warning" ||
    (/retry|preempt|block$/.test(e.type) && e.type !== "unblock")
  )
    return "waiting";
  if (/finish|deadline_met|verified|complete|SUCCEEDED|delivered/.test(e.type))
    return "success";
  if (/^(release|enqueue|unblock|unlock|QUEUED)$/.test(e.type))
    return "arrival";
  return "activity";
}
const bound = (x, l, h) =>
  Number.isFinite(x) ? Math.min(h, Math.max(l, x)) : l;
export const defaults = () => ({
  volume: 0.35,
  mutedTypes: [],
  preset: "Contour",
  channels: Object.fromEntries(families.map((f) => [f, 0])),
});
export function mapping(e, settings) {
  const group = family(e),
    st = settings.channels[group];
  const voice = {
    alert: "drift",
    activity: "pulse",
    success: "rise",
    waiting: "hush",
    arrival: "wisp",
  }[group];
  const n =
    recipes[voice] ||
    (voice === "rise"
      ? { hz: 392, to: 588, ms: 185, gain: 0.028 }
      : { hz: 440, to: 440, ms: 62, gain: 0.033 });
  const depth = bound(e.payload?.queue?.length ?? 0, 0, 12);
  const ratio =
    2 ** ((bound(st ?? 0, -12, 12) + (group === "arrival" ? depth : 0)) / 12);
  const hz = bound(n.hz * ratio, 80, 1600),
    to =
      settings.preset === "Level"
        ? hz
        : bound(
            (n.hz + (n.to - n.hz) * bound(e.payload?.errorRatio ?? 1, 0, 1)) *
              ratio,
            80,
            1600,
          );
  return {
    group,
    voice,
    hz,
    to,
    ms: n.ms,
    attack: n.atk || 6,
    cut: n.cut || 2400,
    pan: group === "arrival" ? -0.25 : group === "success" ? 0.25 : 0,
    gain:
      st == null || settings.mutedTypes?.includes(e.type)
        ? 0
        : bound(n.gain * settings.volume, 0, 0.034),
  };
}
function bus(ctx) {
  const compressor = ctx.createDynamicsCompressor(),
    scope = ctx.createAnalyser();
  scope.fftSize = 1024;
  compressor.connect(scope).connect(ctx.destination);
  return { compressor, scope };
}
function note(ctx, target, n, t, ended) {
  const osc = ctx.createOscillator(),
    g = ctx.createGain(),
    lp = ctx.createBiquadFilter(),
    p = ctx.createStereoPanner();
  const end = t + n.ms / 1000;
  lp.frequency.value = n.cut;
  lp.Q.value = -4;
  p.pan.value = n.pan;
  osc.frequency.setValueAtTime(n.hz, t);
  osc.frequency.exponentialRampToValueAtTime(n.to, end);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(n.gain, t + n.attack / 1000);
  g.gain.linearRampToValueAtTime(0, end);
  osc.connect(lp).connect(g).connect(p).connect(target);
  function clean() {
    for (const node of [osc, lp, g, p]) node.disconnect();
    ended?.(stop);
  }
  function stop() {
    osc.stop();
    clean();
  }
  osc.onended = clean;
  osc.start(t);
  osc.stop(end);
  return stop;
}
// First arrival wins per 85 ms window. No delayed backlog.
export function sound() {
  let ctx,
    output,
    last = -Infinity,
    suppressed = 0;
  const voices = new Set();
  function stop() {
    for (const fn of voices) fn();
  }
  return {
    get scope() {
      return output?.scope;
    },
    get active() {
      return ctx?.state === "running";
    },
    get suppressed() {
      return suppressed;
    },
    get voices() {
      return voices.size;
    },
    async enable() {
      if (!ctx) {
        ctx = new AudioContext();
        output = bus(ctx);
      }
      const current = ctx;
      await current.resume();
      return current === ctx && current.state === "running";
    },
    play(e, settings) {
      const n = mapping(e, settings);
      if (!this.active || !n.gain) return false;
      if (voices.size >= 3 || ctx.currentTime - last < 0.085) {
        suppressed++;
        return false;
      }
      last = ctx.currentTime;
      voices.add(
        note(ctx, output.compressor, n, last, (fn) => voices.delete(fn)),
      );
      return true;
    },
    stop,
    close() {
      stop();
      if (ctx && ctx.state !== "closed") ctx.close();
      ctx = output = null;
      last = -Infinity;
      suppressed = 0;
    },
  };
}
// Bounded offline render. No speaker connection or permission change.
export async function wav(events, settings, hz) {
  if (
    !events.length ||
    events.length > 64 ||
    !Number.isFinite(hz) ||
    hz < 1 ||
    hz > 8
  )
    throw RangeError("Export 1–64 events at 1–8 events/s");
  const sr = 32000,
    frames = Math.ceil(((events.length - 1) / hz + 0.32) * sr);
  const ctx = new OfflineAudioContext(2, frames, sr),
    out = bus(ctx);
  events.forEach((e, i) => {
    const n = mapping(e, settings);
    if (n.gain) note(ctx, out.compressor, n, i / hz);
  });
  const result = await ctx.startRendering();
  const bytes = new ArrayBuffer(44 + frames * 4),
    view = new DataView(bytes);
  const str = (i, s) =>
    new Uint8Array(bytes, i, s.length).set(new TextEncoder().encode(s));
  const u16 = (i, v) => view.setUint16(i, v, true),
    u32 = (i, v) => view.setUint32(i, v, true);
  str(0, "RIFF");
  u32(4, 36 + frames * 4);
  str(8, "WAVEfmt ");
  u32(16, 16);
  u16(20, 1);
  u16(22, 2);
  u32(24, sr);
  u32(28, sr * 4);
  u16(32, 4);
  u16(34, 16);
  str(36, "data");
  u32(40, frames * 4);
  for (let j = 0; j < 2; j++) {
    const data = result.getChannelData(j);
    for (let i = 0; i < frames; i++)
      view.setInt16(
        44 + i * 4 + j * 2,
        Math.round(bound(data[i], -1, 1) * 32767),
        true,
      );
  }
  return new Blob([bytes], { type: "audio/wav" });
}
