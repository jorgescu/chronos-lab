import { chronos } from "./adapters.js";
import { el, check, ruler, inspector, audioPanel, meter, fmt } from "./view.js";

// Use the host's cursor. No independent simulation or playback loop.
export function mountChronos(box, result, scenario, player) {
  if (!result.events.length) return () => {};
  const data = chronos(result, scenario);
  data.encoding =
    "Chronos timeline shows elapsed time per segment. Inspector lists state immediately after this row. CPU meter rounds full-run busy/end to 40 cells.";
  const seek = (index) => player.dispatch({ type: "seek", index });
  const node = el("div", null, "iu");
  node.style.padding = "1rem";
  box.append(node);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const still = check(node, "Static inspection", reduced.matches, (value) => {
    node.dataset.static = value;
    player.dispatch({ type: "pause" });
    audio.engine.stop();
  });
  const change = () => {
    still.checked = reduced.matches;
    still.onchange();
  };
  reduced.addEventListener("change", change);
  node.dataset.static = still.checked;
  meter(
    node,
    "Full run · " + fmt((100 * result.busy) / result.end) + "% busy",
    result.busy,
    result.end,
  );
  const dial = ruler(node, seek),
    detail = el("div");
  node.append(detail);
  const inspect = inspector(detail, seek),
    audio = audioPanel(node, () => render(false), {
      staticMode: () => still.checked,
    });
  let previous = player.getSnapshot();
  function render(move) {
    const snap = player.getSnapshot(),
      i = snap.index,
      e = data.trace.events[i];
    if (!e) return;
    if (still.checked && snap.playing) {
      player.dispatch({ type: "pause" });
      return;
    }
    audio.set(e);
    if (move && previous.playing && i === previous.index + 1) audio.play(e);
    else if (move && !snap.playing) audio.engine.stop();
    previous = snap;
    dial(e, result.events.length - 1);
    inspect(data, i, audio, snap.playing);
  }
  const off = player.subscribe(() => render(true));
  const hide = () => {
    if (document.hidden) player.dispatch({ type: "pause" });
  };
  document.addEventListener("visibilitychange", hide);
  render(false);
  return () => {
    off();
    audio.dispose();
    node.remove();
    reduced.removeEventListener("change", change);
    document.removeEventListener("visibilitychange", hide);
  };
}
