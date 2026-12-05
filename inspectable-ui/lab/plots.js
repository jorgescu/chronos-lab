import { el, fmt, title, meter, button } from "../lib/view.js";
import { family } from "../lib/audio.js";
const shades = ["var(--running)", "var(--waiting)", "var(--blocked)"];
const colors = {
  activity: shades[0],
  arrival: shades[1],
  alert: "var(--failed)",
  waiting: shades[2],
  success: "var(--verified)",
};
function svg(root, tag, attrs = {}, text) {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k of Object.keys(attrs)) n.setAttribute(k, attrs[k]);
  if (text != null) n.textContent = text;
  root.append(n);
  return n;
}
function surface(box, w, h, label) {
  const n = svg(box, "svg", {
    viewBox: "0 0 " + w + " " + h,
    role: "img",
    "aria-label": label,
    class: "scope",
  });
  if (box.querySelector("#warning-fill")) return n;
  const pattern = svg(svg(n, "defs"), "pattern", {
    id: "warning-fill",
    patternUnits: "userSpaceOnUse",
    width: 6,
    height: 6,
  });
  svg(pattern, "rect", { width: 6, height: 6, fill: "#512934" });
  svg(pattern, "path", {
    d: "M-1 1L1 -1 M0 6L6 0 M5 7L7 5",
    stroke: "#ffadc2",
    "stroke-width": 1.3,
  });
  return n;
}
const rect = (g, x, y, width, height, fill, r = 0) =>
  svg(g, "rect", { x, y, width, height, fill, rx: r });
const line = (g, x1, y1, x2, y2, stroke, dash = "none") =>
  svg(g, "line", { x1, x2, y1, y2, stroke, "stroke-dasharray": dash });
const label = (g, x, y, s, fill = "#b9b6b2", anchor = "middle") =>
  svg(
    g,
    "text",
    {
      x,
      y,
      fill,
      "text-anchor": anchor,
      "font-size": 12,
      "pointer-events": "none",
    },
    s,
  );
function pick(node, e, seek, label) {
  svg(node, "title", {}, label);
  if (e && seek) {
    node.style.cursor = "pointer";
    node.onclick = () => seek(e.sequence);
  }
}
function cursor(g, x, top, bottom) {
  const stroke = line(g, x, top, x, bottom, "var(--signal)");
  stroke.setAttribute("pointer-events", "none");
  svg(g, "path", {
    d: "M" + (x - 5) + " " + (top - 6) + " h10 l-5 7z",
    fill: "var(--signal)",
  });
}
function lanes(box, d, e, seek, w, zoom) {
  const runs = d.other ? [d, d.other] : [d];
  const end = Math.max(...runs.map((x) => x.result.end)),
    span = end / zoom;
  const start = Math.min(end - span, Math.max(0, e.timestamp - span / 2)),
    stop = start + span;
  const inside = (t) => t >= start && t <= stop;
  const x = (t) =>
    28 + ((w - 50) * (Math.max(start, Math.min(t, stop)) - start)) / span;
  const height = 32 + runs.length * (36 + 34 * d.scenario.tasks.length);
  const g = surface(box, w, height, d.encoding);
  let n = Math.max(2, Math.floor((w - 50) / 64)),
    y = 32;
  const grid = [1, 2, 5, 10, 20, 50].find((i) => i >= span / n) || 50;
  for (let t = Math.ceil(start / grid) * grid; t <= stop; t += grid) {
    line(g, x(t), 20, x(t), height, "#434049", "3 4");
    label(g, x(t), 14, fmt(t));
  }
  const alerts = [];
  for (const data of runs) {
    const { result: r, scenario: s, trace } = data,
      main = data === d;
    const note = s.policy === "FP" ? s.protocol : s.policy;
    rect(g, 0, y - 5, w, 26, "#121217");
    label(
      g,
      7,
      y + 12,
      note.toUpperCase() + (main ? " / inspect" : " / compare"),
      main ? "#ff9cbf" : "#ccc6c9",
      "start",
    );
    label(
      g,
      w - 6,
      y + 12,
      r.misses + " miss" + (r.misses === 1 ? "" : "es"),
      r.misses ? "#ff9cbf" : "#a4dfa9",
      "end",
    );
    y += 28;
    for (const [j, task] of s.tasks.entries()) {
      const c = shades[j],
        blocks = new Map();
      label(g, 9, y + 16, task.id, c);
      line(g, x(start), y + 12, x(stop), y + 12, "#595763");
      for (const seg of r.segments) {
        if (seg.id !== task.id || seg.start >= stop || seg.end <= start)
          continue;
        const id = seg.id + "#" + seg.seq,
          width = x(seg.end) - x(seg.start);
        const bar = rect(g, x(seg.start), y, width, 24, c, 3);
        bar.setAttribute("stroke", "#101015");
        if (!main) bar.setAttribute("fill-opacity", ".9");
        const row = trace.events.find(
          (a) =>
            a.entityId === id &&
            a.timestamp === seg.start &&
            ["dispatch", "resume"].includes(a.type),
        );
        pick(
          bar,
          row,
          main && seek,
          id + " · [" + seg.start + ", " + seg.end + ")",
        );
        if (width > 30)
          label(g, x(seg.start) + width / 2, y + 16, "#" + seg.seq, "#121218");
      }
      for (const row of trace.events) {
        if (row.payload.taskId !== task.id) continue;
        if (row.type === "block") blocks.set(row.entityId, row);
        if (row.type === "unblock") {
          const b = blocks.get(row.entityId);
          if (b && b.timestamp < stop && row.timestamp > start)
            pick(
              rect(
                g,
                x(b.timestamp),
                y,
                x(row.timestamp) - x(b.timestamp),
                24,
                "url(#warning-fill)",
              ),
              b,
              main && seek,
              "Blocked · " + b.payload.reason,
            );
        }
        if (!inside(row.timestamp)) continue;
        if (row.type === "deadline_missed") {
          const marker = svg(g, "g", {
            transform: "translate(" + x(row.timestamp) + " " + (y + 12) + ")",
          });
          alerts.push(marker);
          svg(marker, "circle", { r: 9, fill: "#50152d", stroke: "#ff81a6" });
          svg(marker, "path", {
            d: "M-3.5 -3.5L3.5 3.5 M3.5 -3.5L-3.5 3.5",
            stroke: "#ffc2d6",
            "stroke-width": 2,
          });
          pick(marker, row, main && seek, "Miss · " + row.entityId);
        }
      }
      y += 34;
    }
    cursor(g, x(e.timestamp), y - 34 * s.tasks.length, y - 5);
    y += 8;
  }

  // A miss during a wait precedes unblock in the log. Paint it above the wait and cursor.
  g.append(...alerts);
  const text =
    d.scenario.policy === "FP" ? "Hatch = blocked" : "# = job number";
  box.append(
    el(
      "p",
      "Solid = on CPU   ·   " +
        text +
        "   ·   × = miss   ·   " +
        fmt((100 * d.result.busy) / d.result.end) +
        "% busy (full run)",
      "legend",
    ),
  );
}
function strip(box, d, e, seek, w) {
  const events = d.trace.events,
    dx = (w - 26) / events.length,
    x = (i) => 13 + (i + 0.5) * dx;
  const g = surface(
    box,
    w,
    104,
    "Recorded sequence and selected parent, if supplied",
  );
  line(g, 13, 60, w - 13, 60, "#aaa");
  if (e.causationId) {
    const a = x(d.trace.get(e.causationId).sequence),
      b = x(e.sequence);
    svg(g, "path", {
      d: "M" + a + " 48 V20 H" + b + " V48",
      stroke: "var(--signal)",
      fill: "none",
    });
  }
  for (const mark of events) {
    const a = x(mark.sequence),
      width = Math.min(44, dx * 0.78),
      group = family(mark),
      y = mark === e ? 34 : 47;
    const bar = rect(g, a - width / 2, y, width, 74 - y, colors[group], 3);
    pick(bar, mark, seek, title(mark));
    if (dx >= 26) label(g, a, 94, mark.timestamp);
    if (group === "alert" || group === "waiting") label(g, a, 64, "!", "#111");
  }
}
function plane(box, e, w) {
  const { x, y, area, clearance } = e.payload;
  const h = Math.max(210, Math.min(295, w * 0.57)),
    u = Math.min((w - 10) / 62, (h - 16) / 42);
  const a = w / 2,
    b = h / 2,
    l = 10 * u,
    g = surface(
      box,
      w,
      h,
      "Axis-aligned square test at " +
        x +
        ", " +
        y +
        ". Intersection area " +
        area,
    );
  for (let i = -30; i <= 30; i += 5) {
    line(g, a + i * u, 0, a + i * u, h, i ? "#303037" : "#716777");
    line(g, 0, b + i * u, w, b + i * u, i ? "#303037" : "#716777");
  }
  const ax = a - l / 2,
    ay = b - l / 2,
    bx = ax + x * u,
    by = ay - y * u;
  const margin = clearance * u;
  const env = rect(
    g,
    ax - margin,
    ay - margin,
    l + 2 * margin,
    l + 2 * margin,
    "none",
    margin,
  );
  env.setAttribute("stroke-dasharray", "5 3");
  env.setAttribute("stroke", "#ffc19d");
  rect(g, ax, ay, l, l, shades[0]);
  rect(g, bx, by, l, l, shades[1]);
  if (area)
    rect(
      g,
      Math.max(ax, bx),
      Math.max(ay, by),
      l - Math.abs(x * u),
      l - Math.abs(y * u),
      "url(#warning-fill)",
    );
  label(g, a, ay + l + 14, "A", shades[0]);
  label(g, bx + l / 2, by - 5, "B", shades[1]);
}
function queue(box, d, e, seek, w) {
  const p = e.payload,
    list = el("div", null, "slots");
  box.append(
    el("p", "FIFO · oldest first / service " + p.active, "meta"),
    list,
  );
  for (let i = 0; i < p.capacity; i++)
    list.append(el("span", p.queue[i] || "·", p.queue[i] ? "full" : "empty"));
  const g = surface(box, w, 145, "Queue occupancy by simulation time");
  const x = (r) =>
    23 + ((w - 45) * r.timestamp) / d.trace.events.at(-1).timestamp;
  const y = (i) => 120 - (i * 98) / p.capacity;
  for (let i = 0; i <= p.capacity; i++) {
    label(g, 10, y(i) + 3, i);
    line(g, 23, y(i), w - 22, y(i), "#454149", "3 4");
  }
  let path = "M23 120";
  for (const r of d.trace.events)
    path += "H" + x(r) + "V" + y(r.payload.queue.length);
  svg(g, "path", {
    d: path,
    fill: "#89d6cc25",
    stroke: "var(--running)",
    "stroke-width": 2,
  });
  cursor(g, x(e), 15, 122);
  svg(g, "circle", {
    cx: x(e),
    cy: y(p.queue.length),
    r: 5,
    fill: "var(--signal)",
  });
  label(g, 23, 141, 0);
  label(g, w - 22, 141, d.trace.events.at(-1).timestamp);
  box.append(
    el("p", "Queue depth / ticks · held offer " + p.pending, "legend"),
  );
}
export function plot(box, d, e, seek, zoom) {
  box.replaceChildren();
  const w = Math.max(240, box.clientWidth);
  if (d.kind === "schedule") return lanes(box, d, e, seek, w, zoom);
  if (d.kind === "flow") return queue(box, d, e, seek, w);
  if (d.kind === "space") return plane(box, e, w);
  if (d.kind === "assembly") {
    const p = e.payload,
      g = surface(box, w, 105, d.encoding),
      x = (v) => 18 + ((v + 2) * (w - 36)) / 10;
    line(g, x(-2), 50, x(8), 50, "#777");
    for (let a = -2; a <= 8; a++) {
      line(g, x(a), 36, x(a), 62, "#999");
      label(g, x(a), 87, a);
    }
    rect(
      g,
      x(Math.min(0, p.measured)),
      37,
      Math.abs(x(p.measured) - x(0)),
      26,
      colors[family(e)],
    );
    line(g, x(p.minimum), 17, x(p.minimum), 70, "var(--signal)", "4 3");
    box.append(
      el(
        "p",
        "Directional gap / mm · dashed line = minimum · " + p.kind,
        "legend",
      ),
    );
  }
  if (d.kind === "agent") {
    const run = d.run;
    meter(
      box,
      "Token budget · " + e.payload.tokens + " of " + run.budget.tokens,
      e.payload.tokens,
      run.budget.tokens,
    );
    const link = el("p", null, "edge");
    box.append(link);
    const parent = d.trace.get(e.causationId);
    link.textContent = (parent ? title(parent) + " → " : "") + title(e);
  }
  if (d.kind === "cavity")
    meter(
      box,
      "Error / coarse error · " + fmt(e.payload.errorRatio * 100) + "%",
      e.payload.errorRatio,
      1,
    );
  if (d.kind === "science") box.append(el("p", e.payload.operation, "edge"));
  if (d.kind === "journal")
    box.append(el("p", "Lease " + e.payload.token + " / " + title(e), "edge"));
  if (d.kind === "locks") {
    const slots = el("div", null, "slots");
    box.append(slots);
    for (const [k, v] of Object.entries(e.payload.pools))
      slots.append(
        el(
          "span",
          k + " · " + (v.join(", ") || "free"),
          v.length ? "full" : "empty",
        ),
      );
  }
  strip(box, d, e, seek, w);
  box.append(
    el(
      "p",
      "One mark per record · tall = selected · ! = waiting or alert",
      "legend",
    ),
  );
}
