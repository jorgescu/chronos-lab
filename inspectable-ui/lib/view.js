import { ticks, ownersFor } from "./bencho.js";
import { family, families, mapping, defaults, sound } from "./audio.js";
export function el(tag, content, cls) {
  const n = document.createElement(tag);
  if (content != null) n.textContent = String(content);
  if (cls) n.className = cls;
  return n;
}
export function button(s, fn) {
  const b = el("button", s);
  b.type = "button";
  b.onclick = fn;
  return b;
}
export function select(box, title, options, value, fn) {
  const label = el("label", title + " "),
    input = el("select");
  for (const op of options) input.add(new Option(op, op));
  input.value = value;
  input.onchange = () => fn(input.value);
  label.append(input);
  box.append(label);
  return input;
}
export function range(box, title, lo, hi, value, fn) {
  const wrap = el("label", null, "row"),
    v = el("span", title + " " + value),
    input = el("input");
  input.type = "range";
  input.min = lo;
  input.max = hi;
  input.value = value;
  input.setAttribute("aria-label", title);
  input.oninput = () => {
    v.textContent = title + " " + input.value;
    fn(+input.value);
  };
  wrap.append(v, input);
  box.append(wrap);
  return input;
}
export function check(box, title, value, fn) {
  const label = el("label"),
    c = el("input");
  c.type = "checkbox";
  c.checked = value;
  c.onchange = () => fn(c.checked);
  label.append(c, " " + title);
  box.append(label);
  return c;
}
export function meter(box, label, used, max, count = 40) {
  const field = el("div", null, "measure");
  field.setAttribute("aria-hidden", "true");
  for (const owner of ownersFor([max ? (used / max) * count : 0], count))
    field.append(el("i", null, owner === 0 ? "fill" : ""));
  box.append(el("div", label, "meta"), field);
}
export const title = (e) => e.type.toLowerCase().replaceAll("_", " ");
export const fmt = (x) => Number(x.toFixed(2));
const preview = (set) =>
  Array.from(set).slice(0, 6).join(", ") +
    (set.size > 6 ? " +" + (set.size - 6) : "") || "—";
export function cpu(data, i) {
  const s = data.state(i),
    task = data.scenario.tasks.find(
      (t) => t.id === data.trace.events[i].payload.taskId,
    );
  const job = data.result.jobs.find(
    (j) => j.id === task.id && j.seq === data.trace.events[i].payload.seq,
  );
  const details = {
    "On CPU": s.cpu || "—",
    Ready: preview(s.ready),
    "CPU so far": s.time ? fmt((s.busy / s.time) * 100) + "%" : "—",
    Switches: s.switches,
    Misses: s.misses,
    "Base rank":
      data.scenario.policy === "FP"
        ? task.priority
        : data.scenario.policy === "RM"
          ? task.T
          : task.offset +
            (data.trace.events[i].payload.seq - 1) * task.T +
            task.D,
  };
  if (data.scenario.tasks.some((t) => t.lock)) {
    details.Mutex = s.owner || "free";
    details.Blocked = preview(s.blocked);
  }
  details["Job deadline"] = job.deadline;
  details["Finish (run)"] = job.finish;
  if (data.other) {
    const other = data.other.result.jobs.find(
      (j) => j.id === task.id && j.seq === job.seq,
    );
    details[
      "Finish (" +
        (data.scenario.policy === "FP"
          ? data.other.scenario.protocol
          : data.other.scenario.policy) +
        ")"
    ] = other.finish;
  }
  return details;
}
export function ruler(box, seek) {
  const dial = el("div", null, "ruler"),
    slider = el("input", null, "iu-position");
  dial.setAttribute("aria-hidden", "true");
  slider.type = "range";
  slider.min = 0;
  slider.step = 1;
  slider.setAttribute("aria-label", "Inspect event index");
  slider.oninput = () => seek(+slider.value);
  let anchor;
  dial.onpointerdown = (e) => {
    dial.setPointerCapture(e.pointerId);
    anchor = [+slider.value, e.clientX];
    seek(+slider.value);
  };
  dial.onpointermove = (e) => {
    if (dial.hasPointerCapture(e.pointerId))
      seek(
        Math.max(
          0,
          Math.min(
            +slider.max,
            anchor[0] +
              Math.round((30 * (anchor[1] - e.clientX)) / dial.clientWidth),
          ),
        ),
      );
  };
  box.append(dial, slider);
  return (e, last) => {
    slider.max = last;
    slider.value = e.sequence;
    slider.setAttribute(
      "aria-valuetext",
      e.id + " · " + e.timestamp + " · " + e.entityId + " · " + title(e),
    );
    dial.replaceChildren(
      ...ticks(e.sequence, last).map((t) => {
        const n = el("i", null, t.m === e.sequence ? "current" : "");
        Object.assign(n.style, {
          left: t.x + "%",
          height:
            t.scale * (t.m === e.sequence ? 26 : t.m % 5 ? 12 : 19) + "px",
          opacity: t.opacity,
        });
        return n;
      }),
    );
  };
}
export function inspector(box, seek) {
  box.classList.add("inspector");
  const name = el("div", null, "evname"),
    id = el("p", null, "meta"),
    why = el("p", null, "inspect-reason"),
    dl = el("dl");
  const more = el("details"),
    fields = el("pre"),
    raw = el("pre"),
    parent = button("", () => {});
  const related = button("", () => {});
  box.append(
    el("h2", "Perceptual Inspector", "meta"),
    id,
    name,
    why,
    parent,
    related,
    dl,
    more,
  );
  more.append(el("summary", "Encoding & source record"), fields, raw);
  return (data, i, audio, playing = false) => {
    const e = data.trace.events[i],
      n = mapping(e, audio.settings);
    name.setAttribute("aria-live", playing ? "off" : "polite");
    id.textContent =
      e.id + "   /   " + e.entityId + "   /   " + e.timestamp + " " + data.unit;
    name.textContent = title(e);
    name.dataset.group = n.group;
    why.textContent = e.payload?.reason || data.explain?.(e) || e.source;
    const prev = data.scenario
      ? data.trace.events.findLast(
          (a) => a.sequence < i && a.entityId === e.entityId,
        )
      : null;
    related.hidden = !prev;
    if (prev) {
      related.textContent = "Previous for job · " + title(prev);
      related.onclick = () => seek(prev.sequence);
    }
    parent.hidden = !e.causationId;
    if (!parent.hidden) {
      const origin = data.trace.get(e.causationId);
      parent.textContent = "Parent " + origin.id + " · " + title(origin);
      parent.onclick = () => seek(origin.sequence);
    }
    dl.replaceChildren();
    for (const [label, value] of Object.entries(
      data.details ? data.details(e) : cpu(data, i),
    )) {
      const line = el("div");
      line.append(el("dt", label), el("dd", value));
      dl.append(line);
    }
    const voice =
      n.voice + " · " + fmt(n.hz) + " → " + fmt(n.to) + " Hz · " + n.ms + " ms";
    fields.textContent = [
      e.source,
      e.clockDomain,
      "Parent · " + (e.causationId || "No causal edge supplied"),
      "Group · " + (e.correlationId || "none"),
      data.encoding,
      "Event ruler · one mark per event, ±15. Semantic class · " + n.group,
      "Sound · " +
        (audio.engine.active && n.gain ? "enabled" : "muted") +
        " · " +
        voice,
      "Gain " +
        n.gain.toFixed(4) +
        " / attack " +
        n.attack +
        " ms / lowpass " +
        n.cut +
        " Hz / pan " +
        n.pan,
      "Suppressed by rate or voice limits · " + audio.engine.suppressed,
      data.limit ||
        "No hardware timing. Ready and blocked lists show six jobs each.",
    ].join("\n");
    raw.textContent = JSON.stringify(e, null, 2);
  };
}

export function audioPanel(
  box,
  onUpdate,
  { scope = false, staticMode = () => false } = {},
) {
  const settings = defaults(),
    engine = sound(),
    row = el("div", null, "row");
  let event,
    frame,
    disposed = false;
  const toggle = button("Enable sound", async () => {
    if (engine.active) {
      close();
      return;
    }
    toggle.disabled = true;
    try {
      await engine.enable();
    } catch {
      message.textContent =
        "Audio unavailable. Visual inspection remains active.";
    } finally {
      toggle.disabled = false;
      if (!disposed) update();
    }
  });
  const sample = button("Hear event", () => play(event)),
    message = el("span", null, "meta");
  sample.disabled = true;
  toggle.setAttribute("aria-pressed", "false");
  message.setAttribute("role", "status");
  const canvas = el("canvas", null, "analyser");
  canvas.width = 720;
  canvas.height = 100;
  canvas.setAttribute(
    "aria-label",
    "Last observed mono waveform, vertical gain ×20",
  );
  row.append(toggle, sample, message);
  box.append(row);
  const controls = el("details", null, "sound-options");
  box.append(controls);
  controls.append(el("summary", "Sound mapping"));
  const edit = () => {
    engine.stop();
    update();
  };
  const typeButton = button("", () => {
    const i = settings.mutedTypes.indexOf(event.type);
    if (i < 0) settings.mutedTypes.push(event.type);
    else settings.mutedTypes.splice(i, 1);
    edit();
  });
  controls.append(typeButton);
  range(controls, "Volume %", 0, 100, 35, (v) => {
    settings.volume = v / 100;
    edit();
  });
  select(controls, "Pitch", ["Contour", "Level"], "Contour", (v) => {
    settings.preset = v;
    edit();
  });
  for (const f of families) {
    const r = el("div", null, "row");
    controls.append(r);
    const active = check(r, f, true, (b) => {
      settings.channels[f] = b ? +pitch.value : null;
      edit();
    });
    const pitch = range(r, f + " semitones", -12, 12, 0, (v) => {
      if (active.checked) settings.channels[f] = v;
      edit();
    });
  }
  const target = scope ? box : controls;
  const caption = el("p", "Signal capture · silent", "meta");
  target.append(caption, canvas);
  function draw() {
    const analyser = engine.scope;
    if (!analyser) return;
    const values = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(values);
    if (!values.some((v) => Math.abs(v) > 0.0001)) return;
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, 720, 100);
    c.beginPath();
    c.strokeStyle = "#89d6cc";
    c.lineWidth = 2;
    values.forEach((v, i) =>
      c.lineTo((i * 720) / values.length, 50 - 1000 * v),
    );
    c.stroke();
  }
  function update() {
    toggle.textContent = engine.active ? "Mute" : "Enable sound";
    toggle.setAttribute("aria-pressed", String(!!engine.active));
    sample.disabled = !engine.active;
    onUpdate();
  }
  function play(e) {
    if (!engine.play(e, settings)) return;
    if (!scope && !controls.open) return;
    cancelAnimationFrame(frame);
    canvas.width = 720;
    caption.textContent = "Last bus sample · " + e.id + " / mono ×20";
    const start = performance.now();
    function poll(now) {
      if (now - start >= 32) draw();
      if (now - start < (staticMode() ? 32 : mapping(e, settings).ms))
        frame = requestAnimationFrame(poll);
    }
    frame = requestAnimationFrame(poll);
  }
  function close() {
    engine.close();
    cancelAnimationFrame(frame);
    if (!disposed) update();
  }
  function hide() {
    if (document.hidden) close();
  }
  document.addEventListener("visibilitychange", hide);
  window.addEventListener("pagehide", close);
  return {
    settings,
    engine,
    play,
    close,
    set(e) {
      event = e;
      typeButton.textContent =
        (settings.mutedTypes.includes(e.type) ? "Unmute " : "Mute ") + title(e);
      sample.disabled = !engine.active || !mapping(e, settings).gain;
    },
    dispose() {
      disposed = true;
      close();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", close);
    },
  };
}
