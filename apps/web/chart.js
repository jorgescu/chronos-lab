/** Interactive, bounded SVG view of a completed single-CPU simulation. */
const NS = "http://www.w3.org/2000/svg";
const PALETTE = [
  "var(--color-lane-1)",
  "var(--color-lane-2)",
  "var(--color-lane-3)",
  "var(--color-lane-4)",
  "var(--color-lane-5)",
  "var(--color-lane-6)",
];
const views = new WeakMap();
const indexed = new WeakMap();
let nextId = 0;

function svg(tag, attrs = {}, text) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs))
    node.setAttribute(key, String(value));
  if (text !== undefined) node.textContent = text;
  return node;
}

function element(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function indexTrace(result) {
  if (indexed.has(result)) return indexed.get(result);
  const completed = new Map(),
    waiting = new Map(),
    blocks = [];
  let end = 0;
  for (const j of result.jobs) {
    completed.set(JSON.stringify([j.id, j.seq]), j.finish);
    end = Math.max(end, j.finish ?? 0);
  }
  for (const e of result.events) {
    const key = JSON.stringify([e.taskId, e.seq]);
    if (e.event === "block") waiting.set(key, e);
    if ((e.event === "acquire" || e.event === "unblock") && waiting.has(key)) {
      const first = waiting.get(key);
      if (e.time > first.time)
        blocks.push({
          id: first.taskId,
          seq: first.seq,
          start: first.time,
          end: e.time,
        });
      waiting.delete(key);
    }
    end = Math.max(end, e.time);
  }
  for (const [key, e] of waiting) {
    const until = completed.get(key) ?? end;
    if (until > e.time)
      blocks.push({ id: e.taskId, seq: e.seq, start: e.time, end: until });
  }
  for (const s of result.segments) end = Math.max(end, s.end);
  const times = [
    ...new Set([0, ...result.events.map((e) => e.time), end]),
  ].sort((a, b) => a - b);
  const index = { end, times, blocks };
  indexed.set(result, index);
  return index;
}

function upperBound(times, t) {
  let lo = 0,
    hi = times.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (times[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function tickStep(span, count) {
  const ideal = Math.max(1, span / count);
  const base = 10 ** Math.floor(Math.log10(ideal));
  return ([1, 2, 5, 10].find((n) => n * base >= ideal) ?? 10) * base;
}

function compact(n) {
  if (n >= 1000000) return String(Number((n / 1000000).toFixed(2))) + "M";
  if (n >= 1000) return String(Number((n / 1000).toFixed(2))) + "k";
  return String(n);
}

function legend() {
  const wrap = element("div", "chronos-chart-legend");
  for (const [mark, name] of [
    ["run", "Running"],
    ["ready", "Ready"],
    ["block", "Blocked"],
    ["release", "Release"],
    ["deadline", "Deadline"],
    ["miss", "Miss"],
  ]) {
    const key = element("span", "chronos-chart-key");
    const icon = element("i", "chronos-chart-symbol chronos-mark-" + mark);
    icon.setAttribute("aria-hidden", "true");
    key.append(icon, document.createTextNode(name));
    wrap.append(key);
  }
  return wrap;
}

function render(container, config, view) {
  const { scenario, result, onSeek } = config;
  const previous = container.querySelector('[role="slider"]');
  const restoreFocus = previous === document.activeElement;
  container.replaceChildren();
  if (!result?.jobs?.length || !scenario?.tasks?.length) {
    container.append(
      element(
        "p",
        "chronos-chart-empty",
        "No jobs were released in this window.",
      ),
    );
    return;
  }
  const { end, times, blocks } = indexTrace(result);
  // A release window can include an idle tail; response computation drains jobs beyond it.
  const extent = Math.max(1, scenario.horizon || 0, end);
  const cursor = Math.max(0, Math.min(extent, Number(config.time) || 0));
  const zoom = Math.max(1, Math.min(extent, Number(config.zoom) || 1));
  const span = Math.max(1, Math.ceil(extent / zoom));
  const first = Math.max(
    0,
    Math.min(extent - span, Math.floor(cursor - span / 2)),
  );
  const last = first + span;
  const width = Math.max(
    240,
    Math.floor(container.getBoundingClientRect().width || 720),
  );
  const left = width < 440 ? 62 : 83,
    right = 12,
    plot = width - left - right;
  const rows = scenario.tasks,
    colors = new Map(rows.map((t, i) => [t.id, PALETTE[i % PALETTE.length]]));
  const ys = new Map(rows.map((t, i) => [t.id, 80 + i * 31]));
  const height = 99 + (rows.length - 1) * 31;
  const x = (t) => left + ((t - first) * plot) / span;
  const unit = scenario.unit === "us" ? "µs" : "ticks";
  const date = (n) => Number(n).toLocaleString("en-US") + " " + unit;
  const board = svg("svg", {
    class: "chronos-chart-svg",
    viewBox: "0 0 " + width + " " + height,
    width: "100%",
    height,
    role: "slider",
    tabindex: "0",
    "aria-label": "Simulation timeline, replay time in " + unit,
    "aria-valuemin": "0",
    "aria-valuemax": extent,
    "aria-valuenow": cursor,
    "aria-valuetext": date(cursor),
    "aria-describedby": view.uid + "-help",
  });
  const help = element(
    "span",
    "chronos-chart-sr",
    "Left and right arrows move between event times. Home moves to the start and End moves to the end. Select a point to seek.",
  );
  help.id = view.uid + "-help";
  const tooltip = element("div", "chronos-chart-tip");
  tooltip.hidden = true;
  const wrapper = element("div", "chronos-chart-frame");
  wrapper.append(board, tooltip, help);
  const defs = svg("defs");
  const pattern = svg("pattern", {
    id: view.uid + "-hatch",
    width: 5,
    height: 5,
    patternUnits: "userSpaceOnUse",
  });
  pattern.append(
    svg("rect", { width: 5, height: 5, fill: "var(--color-blocked-fill)" }),
    svg("path", {
      d: "M-1 1L1 -1M0 5L5 0M4 6L6 4",
      stroke: "var(--color-blocked)",
      "stroke-width": 1.2,
    }),
  );
  defs.append(pattern);
  board.append(defs);
  const title = svg(
    "title",
    {},
    "Single-CPU schedule from " + date(first) + " to " + date(last),
  );
  board.append(title);
  const grid = svg("g"),
    bg = svg("g"),
    pending = svg("g"),
    blocked = svg("g"),
    runs = svg("g"),
    marks = svg("g");
  const step = tickStep(span, Math.max(3, Math.floor(plot / 78)));
  for (let t = Math.ceil(first / step) * step; t <= last; t += step) {
    const px = x(t);
    grid.append(
      svg("line", {
        x1: px,
        y1: 25,
        x2: px,
        y2: height - 4,
        stroke: "var(--color-line)",
        "stroke-dasharray": "2 4",
      }),
    );
    grid.append(
      svg(
        "text",
        {
          x: px,
          y: 15,
          class: "chronos-axis",
          "text-anchor":
            px > width - 27 ? "end" : px < left + 16 ? "start" : "middle",
        },
        compact(t),
      ),
    );
  }
  grid.append(svg("text", { x: 3, y: 15, class: "chronos-axis" }, unit));
  const label = (value, y, color) => {
    const text = svg(
      "text",
      { x: 3, y: y + 4, class: "chronos-lane-name", fill: color },
      value.length > 8 ? value.slice(0, 7) + "…" : value,
    );
    text.append(svg("title", {}, value));
    board.append(text);
  };
  bg.append(
    svg("rect", {
      x: left,
      y: 35,
      width: plot,
      height: 13,
      rx: 3,
      fill: "var(--color-idle)",
      "data-info": "Idle CPU where no task color is visible.",
    }),
  );
  for (const task of rows) {
    const y = ys.get(task.id);
    bg.append(
      svg("rect", {
        x: left,
        y: y - 10,
        width: plot,
        height: 20,
        rx: 3,
        fill: "var(--color-inset)",
      }),
    );
  }
  board.append(bg, grid, pending, blocked, runs, marks);
  label("CPU", 42, "var(--color-ink)");
  for (const task of rows) label(task.id, ys.get(task.id), colors.get(task.id));
  const jobs = result.jobs.filter(
    (j) =>
      j.release <= last &&
      (j.finish >= first || (j.deadline >= first && j.deadline <= last)),
  );
  const segs = result.segments.filter(
    (s) => s.id != null && s.end > first && s.start < last && ys.has(s.id),
  );
  const waits = blocks.filter(
    (b) => b.end > first && b.start < last && ys.has(b.id),
  );
  const detail = jobs.length * 3 + segs.length * 2 + waits.length < 1500;
  const pos = (start, end) => {
    const a = Math.max(start, first),
      b = Math.min(end, last);
    return b > a ? [x(a), Math.max(0.7, x(b) - x(a))] : null;
  };
  function rect(layer, start, end, y, h, fill, info, rx = 0) {
    const p = pos(start, end);
    if (!p) return;
    layer.append(
      svg("rect", {
        x: p[0],
        y,
        width: p[1],
        height: h,
        rx,
        fill,
        "data-info": info,
      }),
    );
  }
  const badge = (job, t, miss, release) => {
    if (t < first || t > last || !ys.has(job.id)) return;
    const px = Math.min(width - right - 3, Math.max(left + 3, x(t))),
      y = ys.get(job.id);
    const color = miss
      ? "var(--color-miss)"
      : release
        ? "var(--color-release)"
        : "var(--color-deadline)";
    const word = release ? "released" : miss ? "missed deadline" : "deadline";
    const d = release
      ? "M" + (px - 3) + " " + (y - 14) + "h6l-3 4z"
      : "M" + px + " " + (y + 7) + "l3.5 4-3.5 4-3.5-4z";
    marks.append(
      svg("path", {
        d,
        fill: release || miss ? color : "var(--color-panel)",
        stroke: color,
        "stroke-width": 1.2,
        "data-info": job.id + " #" + job.seq + " · " + word + " at " + date(t),
      }),
    );
  };
  if (detail) {
    for (const j of jobs) {
      if (!ys.has(j.id)) continue;
      const p = pos(j.release, j.finish);
      if (p)
        pending.append(
          svg("line", {
            x1: p[0],
            x2: p[0] + p[1],
            y1: ys.get(j.id),
            y2: ys.get(j.id),
            stroke: colors.get(j.id),
            "stroke-width": 3,
            "stroke-dasharray": "2 3",
            "data-info":
              j.id +
              " #" +
              j.seq +
              " · ready between release and finish, except while running or blocked.",
          }),
        );
      badge(j, j.release, false, true);
      badge(j, j.deadline, j.finish > j.deadline, false);
    }
    for (const b of waits)
      rect(
        blocked,
        b.start,
        b.end,
        ys.get(b.id) - 7,
        14,
        "url(#" + view.uid + "-hatch)",
        b.id +
          " #" +
          b.seq +
          " · blocked from " +
          date(b.start) +
          " to " +
          date(b.end),
        2,
      );
    for (const s of segs) {
      const info =
        s.id +
        " #" +
        s.seq +
        " · running " +
        date(s.start) +
        " – " +
        date(s.end);
      rect(runs, s.start, s.end, 35, 13, colors.get(s.id), info, 1);
      rect(
        runs,
        s.start,
        s.end,
        ys.get(s.id) - 9,
        18,
        colors.get(s.id),
        info,
        2,
      );
    }
  } else {
    // At most 72 occupied buckets per task and track. An occupancy bucket may
    // contain several states; exact events and selectable timestamps remain intact.
    const n = Math.max(16, Math.min(72, Math.floor(plot / 7)));
    const tracks = new Map(
      rows.map((t) => [
        t.id,
        {
          active: new Int32Array(n + 1),
          run: new Int32Array(n + 1),
          block: new Int32Array(n + 1),
          deadline: new Uint8Array(n),
          release: new Uint8Array(n),
        },
      ]),
    );
    const bin = (t) =>
      Math.max(0, Math.min(n - 1, Math.floor(((t - first) * n) / span)));
    function add(track, a, b) {
      a = Math.max(a, first);
      b = Math.min(b, last);
      if (a >= b) return;
      const i = bin(a),
        j = Math.max(
          i,
          Math.min(n - 1, Math.ceil(((b - first) * n) / span) - 1),
        );
      track[i]++;
      track[j + 1]--;
    }
    for (const j of jobs) {
      const tr = tracks.get(j.id);
      if (!tr) continue;
      add(tr.active, j.release, j.finish);
      if (j.release >= first && j.release <= last)
        tr.release[bin(j.release)] = 1;
      if (j.deadline >= first && j.deadline <= last)
        tr.deadline[bin(j.deadline)] = Math.max(
          tr.deadline[bin(j.deadline)],
          j.finish > j.deadline ? 2 : 1,
        );
    }
    for (const s of segs) add(tracks.get(s.id).run, s.start, s.end);
    for (const b of waits) add(tracks.get(b.id).block, b.start, b.end);
    for (const [id, tr] of tracks) {
      let a = 0,
        r = 0,
        b = 0;
      const y = ys.get(id),
        color = colors.get(id);
      for (let i = 0; i < n; i++) {
        a += tr.active[i];
        r += tr.run[i];
        b += tr.block[i];
        const start = first + (i * span) / n,
          end = first + ((i + 1) * span) / n;
        const info =
          id +
          " · bucket " +
          date(Math.floor(start)) +
          " – " +
          date(Math.ceil(end)) +
          "; zoom in for exact boundaries.";
        if (a > 0) rect(pending, start, end, y - 1, 2, color, info);
        if (b > 0)
          rect(
            blocked,
            start,
            end,
            y + 2,
            5,
            "url(#" + view.uid + "-hatch)",
            info,
          );
        if (r > 0) rect(runs, start, end, y - 8, 8, color, info);
        if (tr.deadline[i])
          marks.append(
            svg("circle", {
              cx: x((start + end) / 2),
              cy: y + 12,
              r: 2.5,
              fill:
                tr.deadline[i] === 2
                  ? "var(--color-miss)"
                  : "var(--color-deadline)",
              "data-info": info,
            }),
          );
        if (tr.release[i])
          marks.append(
            svg("circle", {
              cx: x((start + end) / 2),
              cy: y - 13,
              r: 1.6,
              fill: "var(--color-release)",
              "data-info": info,
            }),
          );
      }
    }
    // A CPU bucket is sampled at its midpoint, never assigned to multiple jobs.
    let index = 0;
    for (let i = 0; i < n; i++) {
      const start = first + (i * span) / n,
        end = first + ((i + 1) * span) / n,
        t = (start + end) / 2;
      while (index < segs.length && segs[index].end <= t) index++;
      const s = segs[index];
      if (s && s.start <= t)
        rect(
          runs,
          start,
          end,
          35,
          13,
          colors.get(s.id),
          "CPU midpoint sample · " + s.id,
        );
    }
  }
  const px = x(cursor);
  const pointer = svg("g", { "pointer-events": "none", "aria-hidden": "true" });
  pointer.append(
    svg("line", {
      x1: px,
      x2: px,
      y1: 24,
      y2: height - 3,
      stroke: "var(--color-ink)",
      "stroke-width": 1.5,
    }),
    svg("path", {
      d: "M" + (px - 4) + " 23h8l-4 6z",
      fill: "var(--color-ink)",
    }),
  );
  board.append(pointer);
  const showTip = (text, clientX) => {
    if (!text) {
      tooltip.hidden = true;
      return;
    }
    tooltip.textContent = text;
    tooltip.hidden = false;
    const bounds = wrapper.getBoundingClientRect();
    const localX =
      clientX == null ? Math.min(width - 20, px) : clientX - bounds.left;
    tooltip.style.left =
      Math.max(4, Math.min(width - tooltip.offsetWidth - 5, localX - 12)) +
      "px";
  };
  const timeFrom = (e) => {
    const box = board.getBoundingClientRect();
    return Math.max(
      first,
      Math.min(
        last,
        Math.round(
          first +
            ((((e.clientX - box.left) * width) / box.width - left) * span) /
              plot,
        ),
      ),
    );
  };
  board.addEventListener("pointermove", (e) =>
    showTip(
      e.target.closest?.("[data-info]")?.getAttribute("data-info"),
      e.clientX,
    ),
  );
  board.addEventListener("pointerleave", () => showTip(null));
  board.addEventListener("click", (e) => {
    if (e.clientX >= board.getBoundingClientRect().left + left)
      onSeek?.(timeFrom(e));
  });
  board.addEventListener("focus", () => {
    const s = segs.find((seg) => seg.start <= cursor && seg.end > cursor);
    showTip(
      date(cursor) +
        " · " +
        (s ? "running " + s.id + " #" + s.seq : "CPU idle"),
    );
  });
  board.addEventListener("blur", () => showTip(null));
  board.addEventListener("keydown", (e) => {
    let target;
    if (e.key === "Home") target = 0;
    else if (e.key === "End") target = extent;
    else if (e.key === "ArrowRight")
      target = times[upperBound(times, cursor)] ?? extent;
    else if (e.key === "ArrowLeft")
      target = times[Math.max(0, upperBound(times, cursor - 1) - 1)] ?? 0;
    else return;
    e.preventDefault();
    onSeek?.(target);
  });
  container.append(wrapper, legend());
  if (!detail)
    container.append(
      element(
        "p",
        "chronos-chart-note",
        "Dense trace · lanes show occupancy by interval. Zoom in for individual jobs.",
      ),
    );
  if (restoreFocus) board.focus({ preventScroll: true });
}

/** Draw or update the view. zoom=1 fits the entire completion horizon. */
export function drawTimeline(container, config) {
  let view = views.get(container);
  if (!view) {
    view = { uid: "chronos-timeline-" + ++nextId, config, lastWidth: 0 };
    views.set(container, view);
    if (typeof ResizeObserver !== "undefined") {
      view.resize = new ResizeObserver(() => {
        const width = Math.floor(container.getBoundingClientRect().width);
        if (width > 0 && width !== view.lastWidth) {
          view.lastWidth = width;
          render(container, view.config, view);
        }
      });
      view.resize.observe(container);
    }
  }
  view.config = config;
  view.lastWidth = Math.floor(container.getBoundingClientRect().width);
  render(container, config, view);
}
