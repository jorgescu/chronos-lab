import {usePlayback} from "./vendor/labs-ui/react.js";
import {ReplayControls, EventRows} from "./labs-adapter.jsx";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { presets } from "./presets.js";
import { validate } from "../../packages/scheduler-core/src/validate.ts";
import { encodeScenario, decodeScenario } from "./share.js";
import { drawTimeline } from "./chart.js";
import "./style.css";
import "./chart.css";

const policies = {
  RM: "Rate monotonic",
  FP: "Fixed priority",
  EDF: "Earliest deadline first",
};
const unit = (s) => (s.unit === "us" ? "µs" : "ticks");
const fmt = (n) => n.toLocaleString("en-US");
const copy = (o) => structuredClone(o);
const paths = {
  wave: "M2 14h4V6h5v12h5V9h6",
  layer: "m3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5",
  clock: "M12 3a9 9 0 1 0 .1 0M12 7v5l3 2",
  book: "M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1V5Zm9 1v14",
  link: "m10 14 4-4M7 15l-1 1a3 3 0 1 0 4 4l4-4m3-7 1-1a3 3 0 1 0-4-4l-4 4",
  prev: "m15 6-7 6 7 6",
  next: "m9 6 7 6-7 6",
  play: "m8 5 11 7-11 7Z",
  pause: "M8 5v14m8-14v14",
  grid: "M4 5h16M4 12h16M4 19h16M9 3v18",
  check: "m4 12 5 5L20 6",
};
function Icon({ name }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
function Action({ name, label, onClick, disabled }) {
  return (
    <button
      type="button"
      className="iconbtn"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon name={name} />
    </button>
  );
}
function save(name, data) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function initial() {
  try {
    return decodeScenario(location.hash) ?? { scenario: presets[0], index: 0 };
  } catch (e) {
    return {
      scenario: presets[0],
      index: 0,
      error: "Invalid scenario link. " + e.message,
    };
  }
}
const boot = initial();
function Chart({ scenario, result, time, zoom, onSeek }) {
  const target = useRef(null);
  useEffect(() => {
    drawTimeline(target.current, { scenario, result, time, zoom, onSeek });
  }, [scenario, result, time, zoom, onSeek]);
  return <div ref={target} />;
}
function JobInspector({ s, r, job, choose }) {
  if (!job) return <p>No jobs were released inside this horizon.</p>;
  const response = job.finish - job.nominal,
    delay = job.release - job.nominal,
    wait = job.finish - job.release - job.executed,
    late = job.finish - job.deadline;
  const by = {};
  for (const seg of r.segments) {
    if (
      seg.end <= job.release ||
      seg.start >= job.finish ||
      seg.id === null ||
      (seg.id === job.id && seg.seq === job.seq)
    )
      continue;
    by[seg.id] =
      (by[seg.id] ?? 0) +
      Math.min(job.finish, seg.end) -
      Math.max(job.release, seg.start);
  }
  return (
    <>
      <div className="sectionline">
        <select
          aria-label="Inspect job"
          value={job.id + "#" + job.seq}
          onChange={(e) => choose(e.target.value)}
        >
          {r.jobs.map((j) => (
            <option key={j.id + "#" + j.seq}>
              {j.id}#{j.seq}
            </option>
          ))}
        </select>
        <span className={"status " + (late > 0 ? "late" : "ok")}>
          {late > 0
            ? fmt(late) +
              " " +
              (late === 1 && s.unit === "ticks" ? "tick" : unit(s)) +
              " late"
            : "Met deadline"}
        </span>
      </div>
      <p className="explain">
        <b>
          {job.id}#{job.seq}
        </b>{" "}
        {late > 0 ? "missed" : "met"} its deadline at <b>{fmt(job.deadline)}</b>
        . It completed at <b>{fmt(job.finish)}</b>
        {Object.keys(by).length
          ? " after sharing the CPU with " +
            Object.entries(by)
              .map(([id, t]) => id + " (" + fmt(t) + " " + unit(s) + ")")
              .join(", ")
          : ""}
        .
      </p>
      <div className="formula">
        {fmt(response)} = {fmt(delay)} + {fmt(job.executed)} + {fmt(wait)}
      </div>
      <p className="mini">
        Response = release delay + execution + waiting, in {unit(s)}.{" "}
        {job.blockedFor > 0
          ? fmt(job.blockedFor) +
            " of the waiting units were spent blocked on the mutex."
          : ""}
      </p>
    </>
  );
}
function Editor({ s, onApply, onPreset, onImport, onExport, report }) {
  const [draft, set] = useState(copy(s)),
    [err, setErr] = useState("");
  const picker = useRef(null);
  useEffect(() => {
    set(copy(s));
    setErr("");
  }, [s]);
  const change = (i, k, v) => {
    const tasks = draft.tasks.map((t, n) => (n === i ? { ...t, [k]: v } : t));
    set({ ...draft, tasks });
  };
  function submit(e) {
    e.preventDefault();
    try {
      onApply(validate(draft));
      setErr("");
    } catch (e) {
      setErr(e.message);
    }
  }
  const json = async (e) => {
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 5_000_000) throw Error("Choose a file under 5 MB.");
      const o = JSON.parse(await file.text());
      onImport(validate(o.kind === "chronos-trace" ? o.scenario : o));
      report("Scenario imported and recomputed.");
    } catch (ex) {
      setErr(ex.message);
    } finally {
      e.target.value = "";
    }
  };
  return (
    <aside>
      <div className="asideHead">
        <Icon name="layer" />
        <h2>Scenario setup</h2>
        <button
          className="jump"
          onClick={() => document.getElementById("policy-" + s.policy).focus()}
        >
          Back to results
        </button>
      </div>
      <label className="field">
        Scenario
        <select
          id="scenario"
          value={
            presets.some(
              (p) =>
                JSON.stringify(validate(p)) === JSON.stringify(validate(s)),
            )
              ? s.name
              : ""
          }
          onChange={(e) => {
            const p = presets.find((x) => x.name === e.target.value);
            if (p) onPreset(p);
          }}
        >
          <option value="" disabled>
            Custom configuration
          </option>
          {presets.map((p) => (
            <option key={p.name}>{p.name}</option>
          ))}
        </select>
      </label>
      <form onSubmit={submit}>
        <div className="formrow">
          <label className="field">
            Release horizon
            <input
              type="number"
              step="1"
              value={draft.horizon}
              onChange={(e) =>
                set({
                  ...draft,
                  horizon: e.target.value === "" ? "" : Number(e.target.value),
                })
              }
            />
          </label>
          <label className="field">
            Unit
            <select
              value={draft.unit}
              onChange={(e) => set({ ...draft, unit: e.target.value })}
            >
              <option value="ticks">Ticks</option>
              <option value="us">µs</option>
            </select>
          </label>
        </div>
        <div className="sectionline taskhead">
          <h3>Task set</h3>
          <span>{draft.tasks.length} tasks</span>
        </div>
        <div className="taskedit">
          {draft.tasks.map((t, i) => (
            <fieldset key={i}>
              <legend>
                <span className={"swatch c" + (i % 6)} />
                {t.id || "Task " + (i + 1)}
              </legend>
              <div className="paramrow">
                {[
                  ["T", "Period"],
                  ["C", "Cost"],
                  ["D", "Deadline"],
                ].map(([k, label]) => (
                  <label key={k}>
                    {label}
                    <input
                      aria-label={label + " for task " + (i + 1)}
                      type="number"
                      step="1"
                      value={t[k]}
                      onChange={(e) =>
                        change(
                          i,
                          k,
                          e.target.value === "" ? "" : Number(e.target.value),
                        )
                      }
                    />
                  </label>
                ))}
              </div>
              <details>
                <summary>Task settings</summary>
                <div className="paramrow">
                  <label>
                    ID
                    <input
                      aria-label={"ID for task " + (i + 1)}
                      value={t.id}
                      maxLength="12"
                      onChange={(e) => change(i, "id", e.target.value)}
                    />
                  </label>
                  {[
                    ["offset", "Offset"],
                    ["priority", "Priority"],
                  ].map(([k, l]) => (
                    <label key={k}>
                      {l}
                      <input
                        type="number"
                        aria-label={l + " for task " + (i + 1)}
                        value={t[k]}
                        onChange={(e) =>
                          change(
                            i,
                            k,
                            e.target.value === "" ? "" : Number(e.target.value),
                          )
                        }
                      />
                    </label>
                  ))}
                </div>
                <label className="field tiny">
                  Release delays (comma-separated)
                  <input
                    aria-label={"Release delays for task " + (i + 1)}
                    defaultValue={(t.jitter ?? []).join(",")}
                    key={JSON.stringify(s)}
                    onBlur={(e) =>
                      change(
                        i,
                        "jitter",
                        e.target.value.trim()
                          ? e.target.value.split(",").map(Number)
                          : undefined,
                      )
                    }
                  />
                </label>
                <label className="tiny">
                  <input
                    type="checkbox"
                    checked={!!t.lock}
                    onChange={(e) =>
                      change(
                        i,
                        "lock",
                        e.target.checked ? { at: 0, length: 1 } : undefined,
                      )
                    }
                  />{" "}
                  Uses mutex
                </label>
                {t.lock && (
                  <div className="formrow">
                    {[
                      ["at", "Entry"],
                      ["length", "Length"],
                    ].map(([k, l]) => (
                      <label className="field tiny" key={k}>
                        {l}
                        <input
                          aria-label={l + " for task " + (i + 1)}
                          type="number"
                          value={t.lock[k]}
                          onChange={(e) =>
                            change(i, "lock", {
                              ...t.lock,
                              [k]: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  className="textbtn"
                  disabled={draft.tasks.length === 1}
                  onClick={() =>
                    set({
                      ...draft,
                      tasks: draft.tasks.filter((_, n) => n !== i),
                    })
                  }
                >
                  Remove task
                </button>
              </details>
            </fieldset>
          ))}
        </div>
        <button
          type="button"
          className="add"
          disabled={draft.tasks.length >= 12}
          onClick={() => {
            let i = draft.tasks.length + 1;
            while (draft.tasks.some((t) => t.id === "T" + i)) i++;
            set({
              ...draft,
              tasks: [
                ...draft.tasks,
                { id: "T" + i, T: 10, C: 1, D: 10, offset: 0, priority: i },
              ],
            });
          }}
        >
          + Add task
        </button>
        {draft.tasks.some((t) => t.lock) && (
          <label className="field">
            Mutex protocol
            <select
              value={draft.protocol ?? "plain"}
              onChange={(e) => set({ ...draft, protocol: e.target.value })}
            >
              <option value="plain">Plain mutex</option>
              <option value="inherit">Inherit dispatch rank</option>
            </select>
          </label>
        )}
        {err && (
          <p role="alert" className="error">
            {err}
          </p>
        )}
        <button type="submit" className="primary full">
          Apply scenario
        </button>
      </form>
      <div className="tools">
        <button onClick={() => picker.current.click()}>Import JSON</button>
        <button onClick={onExport}>Export scenario</button>
        <input
          ref={picker}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={json}
        />
      </div>
    </aside>
  );
}
function Analysis({ s, r }) {
  const a = r.analysis,
    pc = (v) => (v * 100).toFixed(1) + "%";
  return (
    <div className="analysis">
      <h2>Schedulability analysis</h2>
      <dl>
        <div>
          <dt>Utilization ∑ C/T</dt>
          <dd>{pc(a.utilization)}</dd>
        </div>
        <div>
          <dt>EDF implicit-deadline test</dt>
          <dd>{a.edfTest}</dd>
        </div>
        <div>
          <dt>RM sufficient bound · {pc(a.rmBound)}</dt>
          <dd>{a.rmTest}</dd>
        </div>
      </dl>
      <h3>Fixed-priority response time</h3>
      <p className="formula">Rᵢ = Cᵢ + Bᵢ + ∑ ⌈Rᵢ / Tⱼ⌉ Cⱼ</p>
      <p>{a.rtaNote} The independent-task test here uses Bᵢ = 0.</p>
      {a.rta.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Task</th>
              <th>Iterations ({unit(s)})</th>
              <th>Deadline</th>
              <th>Bound</th>
            </tr>
          </thead>
          <tbody>
            {a.rta.map((t) => (
              <tr key={t.id}>
                <td>{t.id}</td>
                <td>{t.steps.join(" → ")}</td>
                <td>{t.D}</td>
                <td>{t.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mini">
        Utilization and analytical tests describe a repeating task model. The
        trace shows jobs admitted within the finite release horizon.
      </p>
    </div>
  );
}
function App() {
  const {player,state:playback}=usePlayback();
  const [s, setS] = useState(boot.scenario),
    [all, setAll] = useState(null),
    [error, setError] = useState(boot.error ?? ""),
    [msg, setMsg] = useState(""),
    [shared, setShared] = useState(""),
    [tab, setTab] = useState("Workbench"),
    [zoom, setZoom] = useState(1),
    [compare, setCompare] = useState(false),
    [chosen, setChosen] = useState(""),
    [view, setView] = useState("Guided"),
    [logPage, setLogPage] = useState(0);
  const desired = useRef(boot.index);
  const apply = (config, index = 0) => {
    desired.current = index;
    setS(copy(config));
    setAll(null);
    player.dispatch({type:"load",length:0});
    setChosen("");
    setError("");
    setMsg("");
    setShared("");
    setZoom(1);
    setLogPage(0);
  };
  useEffect(() => {
    const w = new Worker(window.CHRONOS_WORKER_URL || "./worker.js");
    w.onmessage = (e) => {
      if (e.data.error) {
        setError(e.data.error);
        return;
      }
      setAll(e.data.results);
      const r = e.data.results[s.policy];
      player.dispatch({type:"load",length:r.events.length,index:desired.current});
    };
    w.onerror = () => setError("The simulation worker could not start.");
    w.postMessage(s);
    return () => w.terminate();
  }, [s]);
  useEffect(() => {
    const change = () => {
      try {
        const x = decodeScenario(location.hash);
        if (x) apply(x.scenario, x.index);
      } catch (e) {
        setError(e.message);
      }
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const r = all?.[s.policy],
    alt = s.policy === "EDF" ? "RM" : "EDF",
    events = r?.events ?? [],
    idx = Math.min(playback.index, Math.max(0, events.length - 1)),
    now = events[idx]?.time ?? 0;
  const seek = (time) => {
    if (!events.length) return;
    let lo = 0,
      hi = events.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (events[m].time < time) lo = m + 1;
      else hi = m;
    }
    player.dispatch({type:"seek",index:lo});
  };
  const job =
    r &&
    (r.jobs.find((j) => j.id + "#" + j.seq === chosen) ??
      r.jobs.find((j) => j.finish > j.deadline) ??
      r.jobs[0]);
  const share = async () => {
    const hash = encodeScenario(s, idx);
    const url = location.href.split("#")[0] + hash;
    try {
      history.replaceState(null, "", hash);
    } catch {}
    setShared(url);
    try {
      await navigator.clipboard.writeText(url);
      setMsg("Scenario link copied.");
    } catch {
      setMsg("Select and copy the scenario link.");
    }
  };
  return (
    <>
      <header>
        <div className="brand">
          <span className="brandmark">
            <Icon name="wave" />
          </span>
          Chronos <b>Lab</b>
        </div>
        <nav aria-label="Main views">
          {["Workbench", "Model notes"].map((x, i) => (
            <button
              key={x}
              className={x === tab ? "active" : ""}
              aria-current={x === tab ? "page" : undefined}
              onClick={() => {player.dispatch({type:"pause"});setTab(x);}}
            >
              <Icon name={i ? "book" : "grid"} />
              {x}
            </button>
          ))}
        </nav>
      </header>
      <main>
        <div className="mast">
          <div>
            <div className="kicker">
              <i /> REAL-TIME SYSTEMS
            </div>
            <h1>Scheduling workbench</h1>
            <p>
              Explore how one processor chooses between competing deadlines.
            </p>
          </div>
          <button className="share" onClick={share}>
            <Icon name="link" />
            Share scenario
          </button>
        </div>
        {msg && (
          <div className="notice" role="status">
            {msg}
            {shared && (
              <input
                aria-label="Scenario link"
                readOnly
                value={shared}
                onFocus={(e) => e.target.select()}
              />
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {tab === "Model notes" ? (
          <article className="notes">
            <h2>Reading the model</h2>
            <p>
              One preemptive CPU runs periodic jobs in integer time. A job that
              finishes exactly at its deadline meets it. New releases stop at
              the horizon, then admitted work drains to completion.
            </p>
            <h3>Three dispatch policies</h3>
            <p>
              Rate monotonic gives shorter periods higher priority. Fixed
              priority uses the smaller priority number. Earliest deadline first
              selects the smallest absolute deadline. Equal ranks use ready time
              at release, ASCII task ID, then job number.
            </p>
            <h3>Jitter and mutual exclusion</h3>
            <p>
              Release delays repeat in a deterministic cycle. Deadlines stay
              anchored to nominal release. Each job may enter one non-nested
              critical section. A blocked job can donate its dispatch rank to
              the owner when inheritance is enabled.
            </p>
            <h3>What a guarantee covers</h3>
            <p>
              The Liu–Layland utilization bound is sufficient under RM with
              independent implicit-deadline tasks. EDF’s utilization test has
              the same task-model assumptions. Fixed-priority response-time
              iteration checks distinct ranks and constrained deadlines.
              Simulation remains available outside these tests.
            </p>
            <h3>Evidence and replay</h3>
            <p>
              MP-06 presets reproduce two simulated reference traces in
              microseconds. A firmware application wake timestamp can occur
              after actual scheduler eligibility. Chronos makes no board timing
              measurement.
            </p>
            <p>
              <a href="https://doi.org/10.1145/321738.321743">
                Liu &amp; Layland (1973)
              </a>{" "}
              ·{" "}
              <a href="https://doi.org/10.1093/comjnl/29.5.390">
                Joseph &amp; Pandya (1986)
              </a>{" "}
              ·{" "}
              <a href="https://doi.org/10.1049/sej.1993.0034">
                Audsley et al. (1993)
              </a>
            </p>
            <button onClick={() => setTab("Workbench")}>
              Return to workbench
            </button>
          </article>
        ) : (
          <div className="layout">
            <Editor
              s={s}
              onApply={apply}
              onPreset={apply}
              onImport={apply}
              onExport={() => save("chronos-scenario.json", s)}
              report={setMsg}
            />
            <div className="workspace">
              <div className="policybar">
                <div>
                  <span className="kicker">ACTIVE SCENARIO</span>
                  <h2>{s.name || "Custom scenario"}</h2>
                </div>
                <div className="seg" role="group" aria-label="Scheduling policy">
                  {Object.keys(policies).map((p) => (
                    <button
                      key={p}
                      id={"policy-" + p}
                      aria-pressed={p === s.policy}
                      title={policies[p]}
                      onClick={() => apply({ ...s, policy: p })}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <button
                  className="jump"
                  onClick={() => document.getElementById("scenario").focus()}
                >
                  Edit tasks
                </button>
              </div>
              {r ? (
                <>
                  <div className="metrics">
                    <div>
                      <span>CPU demand</span>
                      <b>
                        {(100 * r.analysis.utilization).toFixed(1)}
                        <small>%</small>
                      </b>
                    </div>
                    <div>
                      <span>Jobs completed</span>
                      <b>{fmt(r.jobs.length)}</b>
                    </div>
                    <div>
                      <span>Missed deadlines</span>
                      <b className={r.misses ? "warn" : "good"}>{r.misses}</b>
                    </div>
                    <div>
                      <span>Preemptions</span>
                      <b>{r.preemptions}</b>
                    </div>
                  </div>
                  <section className="panel timeline">
                    <div className="sectionline">
                      <div>
                        <div className="kicker">
                          <i /> SIMULATION
                        </div>
                        <h2>Execution timeline</h2>
                      </div>
                      <label className="zoom">
                        Zoom{" "}
                        <select
                          value={zoom}
                          onChange={(e) => setZoom(Number(e.target.value))}
                        >
                          {[1, 2, 4, 8].map((n) => (
                            <option value={n} key={n}>
                              {n}×
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="chartwrap">
                      <Chart
                        scenario={s}
                        result={r}
                        time={now}
                        zoom={zoom}
                        onSeek={seek}
                      />
                    </div>
                    <ReplayControls player={player} events={events} unit={unit(s)} />
                    <div className="eventcaption">
                      <b>
                        {events[idx]?.event.replaceAll("_", " ") ??
                          "No releases"}
                      </b>{" "}
                      {events[idx]?.taskId} {events[idx]?.reason}
                    </div>
                    <Perception scenario={s} result={r} player={player} />
                  </section>
                  <div className="pair">
                    <section className="panel">
                      <div className="sectionline">
                        <h2>Policy comparison</h2>
                      </div>
                      <p className="mini">Same task set and release horizon.</p>
                      <table>
                        <thead>
                          <tr>
                            <th>Policy</th>
                            <th>Misses</th>
                            <th>Worst response</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[s.policy, alt].map((p) => (
                            <tr key={p}>
                              <th>{p}</th>
                              <td>{all[p].misses}</td>
                              <td>
                                {fmt(
                                  Math.max(
                                    0,
                                    ...all[p].jobs.map(
                                      (j) => j.finish - j.nominal,
                                    ),
                                  ),
                                )}{" "}
                                {unit(s)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <button
                        className="textbtn"
                        aria-expanded={compare}
                        onClick={() => setCompare(!compare)}
                      >
                        {compare ? "Hide" : "Show"} {alt} timeline
                      </button>
                    </section>
                    <section className="panel">
                      <h2>Job inspector</h2>
                      <JobInspector s={s} r={r} job={job} choose={setChosen} />
                    </section>
                  </div>
                  {compare && (
                    <section className="panel">
                      <h2>{policies[alt]} timeline</h2>
                      <Chart
                        scenario={{ ...s, policy: alt }}
                        result={all[alt]}
                        time={now}
                        zoom={zoom}
                        onSeek={seek}
                      />
                    </section>
                  )}
                  <section className="panel">
                    <div className="sectionline">
                      <h2>Trace explorer</h2>
                      <div className="seg" role="group" aria-label="Trace detail">
                        {["Guided", "Expert"].map((x) => (
                          <button
                            key={x}
                            aria-pressed={view === x}
                            onClick={() => setView(x)}
                          >
                            {x}
                          </button>
                        ))}
                      </div>
                    </div>
                    {view === "Expert" && <Analysis s={s} r={r} />}
                    <div className="scroll" role="region" aria-label="Trace events" tabIndex={0}>
                      <span className="scroll-hint">Scroll across to read each decision →</span>
                      <table>
                        <thead>
                          <tr>
                            <th>Time ({unit(s)})</th>
                            <th>Job</th>
                            <th>Event</th>
                            <th>Decision</th>
                          </tr>
                        </thead>
                        <EventRows events={events} start={logPage*12} selected={idx} player={player} />
                      </table>
                    </div>
                    <div className="sectionline pager">
                      <div>
                        <Action
                          label="Previous page"
                          name="prev"
                          disabled={!logPage}
                          onClick={() => setLogPage(logPage - 1)}
                        />
                        <span>
                          {" "}
                          {logPage + 1} /{" "}
                          {Math.max(1, Math.ceil(events.length / 12))}{" "}
                        </span>
                        <Action
                          label="Next page"
                          name="next"
                          disabled={(logPage + 1) * 12 >= events.length}
                          onClick={() => setLogPage(logPage + 1)}
                        />
                      </div>
                      <button
                        onClick={() =>
                          save("chronos-trace.json", {
                            version: 1,
                            kind: "chronos-trace",
                            scenario: s,
                            result: r,
                          })
                        }
                      >
                        Export trace
                      </button>
                    </div>
                  </section>
                </>
              ) : (
                <p role="status">Computing schedule…</p>
              )}
            </div>
          </div>
        )}
      </main>
      <footer>
        Chronos Lab{" "}
        {process.env.NODE_ENV !== "development" && location.protocol.startsWith("http") && (
          <a className="buildlink" href="./release.json">
            Build record
          </a>
        )}
        <span>Single-core scheduling simulator</span>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);

import { Perception } from "./perception.jsx";
