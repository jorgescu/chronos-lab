import { transport } from "../lib/core.js";
import {
  title,
  el,
  range,
  button,
  select,
  check,
  meter,
  ruler,
  inspector,
  audioPanel,
} from "../lib/view.js";
import { mapping, wav, family } from "../lib/audio.js";
import * as model from "./models.js";
import { plot } from "./plots.js";
import measurements from "./metrics.json" with { type: "json" };

const $ = (id) => document.getElementById(id);
const stations = [
  "Time",
  "Scheduling",
  "Flow",
  "Contention",
  "Agents",
  "Space",
  "Sound",
  "Compare",
];
const names = [
  "Deadline crossover",
  "Processor overload",
  "Bounded FIFO",
  "Priority inversion",
  "Tool authority",
  "Clearance test",
  "Sound of computation",
  "Perceptual comparison",
];
const questions = [
  "Does B#1 finish by tick 7? Select an upper span, then follow the job back.",
  "Can changing the dispatch rule prevent misses under overload?",
  "Which parameter makes the producer stall?",
  "When can the low-priority owner release its lock?",
  "Does the proposed write reach dispatch? Follow the parent link.",
  "How far must B shift to clear A at every sampled pose?",
  "How does each event change the signal? Enable sound, then play or audition one row.",
  "Keep the same recording and switch how you inspect it.",
];
const sources = [
  "Scheduling",
  "FIFO",
  "Locks",
  "Agent",
  "Geometry",
  "Journal",
  "Science",
  "Assembly",
  "Cavity",
];
const modes = [
  "Interactive",
  "Raw log",
  "Static",
  "Animated",
  "Sound + text",
  "Audiovisual",
];
let current,
  data,
  player,
  audio,
  zoom,
  mode = "Interactive",
  layer = 0,
  filter,
  logRows = [],
  parameters;
const pref = matchMedia("(prefers-reduced-motion: reduce)");
const still = check($("prefs"), "Static mode", pref.matches, () => {
  player.pause();
  paint();
});
pref.addEventListener("change", () => {
  still.checked = pref.matches;
  still.onchange();
});
const isStatic = () => still.checked || mode === "Static";
const silent = () =>
  current === 7 && !["Sound + text", "Audiovisual"].includes(mode);
const present = button("Present", () => {
  document.body.classList.add("present");
  window.scrollTo(0, 0);
  leave.focus();
});
const leave = button("Exit presentation", () => {
  if (document.fullscreenElement) document.exitFullscreen();
  document.body.classList.remove("present");
  present.focus();
});
$("prefs").append(present);
$("capture").append("Perception Lab", leave);
if (document.fullscreenEnabled)
  $("capture").append(
    button("Fullscreen", () =>
      document.documentElement.requestFullscreen().catch(() => {}),
    ),
  );
function download(blob, name) {
  const a = el("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function seek(index) {
  player.seek(index);
}
const inspect = inspector($("detail"), seek),
  dial = ruler($("dial"), seek);
const back = button("←", () => player.seek(player.index - 1, "step")),
  next = button("→", () => player.seek(player.index + 1, "step"));
back.setAttribute("aria-label", "Previous event");
next.setAttribute("aria-label", "Next event");
const reverse = button("Reverse", () => player.play(-1, +rate.value));
const play = button("Play", () =>
  player.direction ? player.pause() : player.play(1, +rate.value),
);
play.id = "play";
const jump = button("Next !", () => {
  const marks = data.trace.filter((e) =>
    ["waiting", "alert"].includes(family(e)),
  );
  seek((marks.find((e) => e.sequence > player.index) || marks[0]).sequence);
});
jump.title = "Next waiting or alert event, wrapping at the end";
const actions = $("actions"),
  counter = el("span", null, "meta");
counter.id = "counter";
actions.append(back, play, next, reverse, jump);
const rate = select(actions, "events/s", [1, 2, 4, 8, 16], 2, () =>
  player.pause(),
);
actions.append(counter);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) player?.pause();
});
window.addEventListener("pagehide", () => player?.pause());

function log() {
  const box = $("events");
  box.replaceChildren();
  logRows = [];
  for (const e of data.trace.events) {
    if (filter.value !== "All" && e.type !== filter.value) continue;
    const b = button(
      [e.id, e.timestamp + " " + data.unit, e.entityId, title(e)].join("  ·  "),
      () => seek(e.sequence),
    );
    logRows.push([e.sequence, b]);
    box.append(b);
  }
  paint();
}
function setData(d, start = 0) {
  player?.dispose();
  audio?.dispose();
  data = d;
  player = transport(d.trace);
  if (current === 7) trial();
  const box = $("audio");
  box.replaceChildren();
  audio = audioPanel(box, () => paint(), {
    scope: current === 6,
    staticMode: isStatic,
  });
  if (current === 6) {
    box.querySelector("details").open = true;
    const result = el("p", null, "meta");
    result.setAttribute("role", "status");
    const save = button("Export WAV from here", async () => {
      const rows = data.trace.events.slice(player.index, player.index + 64),
        speed = +rate.value;
      save.disabled = true;
      try {
        download(await wav(rows, audio.settings, speed), "perception.wav");
        result.textContent =
          rows.length + " events · " + speed + " events/s · forward";
      } catch (err) {
        result.textContent = err.message;
      } finally {
        save.disabled = false;
      }
    });
    box.append(save, result);
  }
  const list = $("filter");
  list.replaceChildren();
  filter = select(
    list,
    "Type",
    ["All", ...Object.keys(d.trace.counts)],
    "All",
    log,
  );
  list.append(
    button("Save all events", () =>
      download(
        new Blob([JSON.stringify(d.trace.events, null, 2)], {
          type: "application/json",
        }),
        "trace.json",
      ),
    ),
  );
  jump.disabled = !d.trace.events.some((e) =>
    ["alert", "waiting"].includes(family(e)),
  );
  $("unit").textContent = d.unit;
  log();
  player.subscribe(({ kind, event: e }) => {
    if (kind === "pause" || kind === "seek") audio.engine.stop();
    if (kind === "tick" || kind === "step" || kind === "play") audio.play(e);
    paint();
  });
  seek(Math.max(0, start));
}
function renderLayer(e) {
  const out = $("layer");
  out.replaceChildren();
  if (layer === 0)
    out.append(
      el("p", e.source + " · " + e.clockDomain),
      el(
        "p",
        data.limit ||
          "Finite simulated schedule. Job correlation does not imply causality.",
      ),
    );
  if (layer === 1) out.append(el("pre", JSON.stringify(e, null, 2)));
  if (layer === 2) {
    out.append(el("p", data.encoding));
    meter(
      out,
      "Bencho meter · selected ordinal " +
        (e.sequence + 1) +
        " / " +
        data.trace.events.length +
        " rounded to 40 cells",
      e.sequence + 1,
      data.trace.events.length,
    );
  }
  if (layer === 3)
    out.append(
      el("pre", JSON.stringify(mapping(e, audio.settings), null, 2)),
      el(
        "p",
        "Computed parameters. An enabled channel and a user gesture are required for playback.",
      ),
    );
  if (layer === 4)
    out.append(
      el("pre", measurements.summary),
      el("p", "See the benchmark guide for methods, budgets and limits."),
    );
}
function draw() {
  const out = $("plot"),
    e = data.trace.events[player.index];
  if (mode === "Raw log") {
    out.replaceChildren(el("pre", JSON.stringify(e, null, 2)));
    return;
  }
  if (mode === "Sound + text") {
    out.replaceChildren(el("p", title(e), "edge"));
    return;
  }
  plot(
    out,
    data,
    e,
    mode === "Animated" || mode === "Static" ? null : seek,
    zoom,
  );
}
function paint() {
  const i = player.index,
    e = data.trace.events[i],
    last = data.trace.events.length - 1;
  document.body.dataset.static = isStatic();
  const provenance =
    data.kind === "agent"
      ? "Recorded fixture"
      : ["journal", "science", "assembly", "cavity"].includes(data.kind)
        ? "Recorded experiment"
        : "Simulation";
  $("origin").textContent = provenance + "  /  " + e.source;
  $("mobile-event").textContent = e.entityId + " / " + title(e);
  $("stamp").textContent = String(e.timestamp).padStart(2, "0");
  play.disabled = reverse.disabled = isStatic();
  back.disabled = !i;
  next.disabled = i === last;
  play.textContent = player.direction ? "Pause" : "Play";
  reverse.setAttribute("aria-pressed", String(player.direction === -1));
  counter.textContent = i + 1 + " / " + (last + 1);
  $("audio").hidden = silent();
  audio.set(e);
  inspect(data, i, audio, !!player.direction);
  dial(e, last);
  draw();
  renderLayer(e);
  for (const [j, b] of logRows)
    if (j === i) b.setAttribute("aria-current", "step");
    else b.removeAttribute("aria-current");
}
let lastWidth = 0;
new ResizeObserver((entries) => {
  const w = entries[0].contentRect.width;
  if (data && lastWidth !== w) draw();
  lastWidth = w;
}).observe($("plot"));
function pressed(id, index) {
  [...$(id).children].forEach((n, i) =>
    n.setAttribute("aria-pressed", String(index === i)),
  );
}
["01  Engine", "02  Record", "03  Visual", "04  Audio", "Benchmarks"].forEach(
  (s, i) => {
    $("layers").append(
      button(s, () => {
        layer = i;
        pressed("layers", i);
        renderLayer(data.trace.events[player.index]);
      }),
    );
  },
);
pressed("layers", 0);

function trial() {
  const box = $("research");
  box.replaceChildren();
  const question = el(
    "p",
    "Self-test · which event index first carries a critical severity? Use −1 if none. Timing includes navigation. Nothing is sent.",
  );
  const label = el("label", "Index (e) "),
    input = el("input");
  input.type = "number";
  input.min = -1;
  label.append(input);
  let start;
  const result = el("p");
  result.setAttribute("role", "status");
  const submit = button("Check", () => {
    if (!Number.isInteger(input.valueAsNumber)) return;
    const target = data.trace.events.findIndex(
      (e) => e.severity === "critical",
    );
    const elapsed = ((performance.now() - start) / 1000).toFixed(2);
    result.textContent =
      (target === +input.value ? "Correct" : "Incorrect") +
      " · " +
      elapsed +
      " s · expected " +
      target +
      " · " +
      mode +
      ". Exploratory self-test only.";
    submit.disabled = true;
  });
  submit.disabled = true;
  box.append(
    question,
    button("Start trial", () => {
      input.value = "";
      result.textContent = "Trial running";
      seek(0);
      start = performance.now();
      submit.disabled = false;
    }),
    label,
    submit,
    result,
  );
}
function configure(index) {
  current = index;
  mode = "Interactive";
  zoom = 1;
  pressed("stations", index);
  const options = $("options");
  options.replaceChildren();
  $("research").replaceChildren();
  $("topic").textContent = names[index];
  $("question").textContent = questions[index];
  parameters = el("div", null, "row");
  function build(kind) {
    parameters.replaceChildren();
    const add = (s, choices, init, run) =>
      select(parameters, s, choices, init, run);
    if (kind === "Scheduling" || kind === "Locks") {
      const lock = kind === "Locks",
        choices = lock ? ["plain", "inherit"] : ["RM", "EDF"];
      let cost = 4,
        choice = choices[0];
      const run = () => {
        const make = (c) =>
          lock
            ? model.schedule("FP", c)
            : model.schedule(c, "plain", cost, index === 1);
        const d = make(choice);
        d.other = make(choices.find((x) => x !== choice));
        const pos = d.trace.events.findIndex(
          (e) => e.type === (lock ? "block" : "deadline_missed"),
        );
        setData(
          d,
          index >= 6
            ? 0
            : pos >= 0
              ? pos
              : d.trace.events.findIndex((e) => e.timestamp >= 5),
        );
      };
      add(lock ? "Protocol" : "Policy", choices, choice, (v) => {
        choice = v;
        run();
      });
      if (index === 0)
        add("B cost", [2, 3, 4, 5, 6], cost, (v) => {
          cost = +v;
          run();
        });
      add("Zoom", ["1×", "2×", "4×", "8×"], zoom + "×", (s) => {
        zoom = parseInt(s);
        draw();
      });
      run();
    }
    if (kind === "FIFO") {
      let period = 1,
        service = 4,
        cap = 3;
      const run = () => {
        const d = model.flow(period, service, cap);
        setData(
          d,
          index === 2 ? d.trace.events.findIndex((e) => e.type === "retry") : 0,
        );
      };
      add("Offer ticks", [1, 2, 3, 4, 5], period, (v) => {
        period = +v;
        run();
      });
      add("Service ticks", [1, 2, 3, 4, 5], service, (v) => {
        service = +v;
        run();
      });
      add("Slots", [1, 2, 3, 4, 5, 6], cap, (v) => {
        cap = +v;
        run();
      });
      run();
    }
    if (kind === "Assembly") setData(model.assembly(), index === 5 ? 2 : 0);
    if (kind === "Science") setData(model.science());
    if (kind === "Cavity") setData(model.cavity());
    if (kind === "Geometry") {
      let y = 5,
        c = 1;
      const run = (i) => setData(model.space(y, c), i);
      range(parameters, "B offset", -14, 14, y, (v) => {
        y = v;
        run(player.index);
      });
      add("Clearance", [0, 1, 2, 3], c, (v) => {
        c = +v;
        run(player.index);
      });
      run(index === 5 ? 18 : 0);
    }
    if (kind === "Journal" || kind === "Agent") {
      const agent = kind === "Agent";
      const list = agent ? model.agents : model.journals;
      const initial = list[agent ? 0 : 2];
      const run = (v) => {
        const d = agent ? model.agent(v) : model.database(v);
        setData(
          d,
          index === 4
            ? d.trace.events.findIndex((e) => e.type === "deny_capability")
            : 0,
        );
      };
      add("Recording", list, initial, run);
      run(initial);
    }
    if (kind === "Two locks" || kind === "Shared counter") {
      const pair = kind === "Two locks";
      const choices = pair
        ? ["Opposite order", "Same order"]
        : ["2 permits", "1 permit"];
      const run = (c) => setData(model.locks(pair, c === choices[1]));
      add("Rule", choices, choices[0], run);
      run(choices[0]);
    }
  }
  const start = [
    "Scheduling",
    "Scheduling",
    "FIFO",
    "Locks",
    "Agent",
    "Geometry",
    "Scheduling",
    "Scheduling",
  ][index];
  if (index === 2 || index === 3 || index >= 5) {
    select(
      options,
      "Source",
      index === 2
        ? ["FIFO", "Journal"]
        : index === 3
          ? ["Locks", "Two locks", "Shared counter"]
          : index === 5
            ? ["Geometry", "Assembly"]
            : sources,
      start,
      (kind) => {
        if (index === 5)
          $("question").textContent =
            kind === "Assembly"
              ? "Does positive separation always satisfy the mounting rule?"
              : questions[index];
        if (index === 2 || index === 3) {
          $("topic").textContent =
            kind === start
              ? names[index]
              : kind === "Journal"
                ? "Faultline Queue"
                : kind;
          $("question").textContent =
            kind === start
              ? questions[index]
              : kind === "Journal"
                ? "Does a retry repeat the recorded effect?"
                : "Can changing the rule prevent failure?";
        }
        build(kind);
      },
    );
  }
  if (index === 7)
    select(options, "Representation", modes, mode, (s) => {
      player.pause();
      mode = s;
      audio.close();
      trial();
      paint();
    });
  options.append(parameters);
  build(start);
}
stations.forEach((name, i) => {
  const b = button(name, () => {
    history.replaceState(null, "", "#" + name.toLowerCase());
    configure(i);
  });
  b.prepend(el("span", "0" + (i + 1)));
  $("stations").append(b);
});
function route() {
  const index = stations.findIndex(
    (s) => "#" + s.toLowerCase() === location.hash,
  );
  if (index !== -1 || !data) configure(Math.max(index, 0));
}
window.addEventListener("hashchange", route);
route();
