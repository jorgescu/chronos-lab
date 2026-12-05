# Verification receipt

Baseline `5646a261fcea7a3c62d281c645435e4be5947600`. Node 24.22.3, Python 3.12.16, Chromium 158.0.8127.0, Playwright 1.56.1. Commands start in the repository root.

```sh
bash scripts/verify.sh core
bash scripts/verify.sh integration
npm run build -- dist/chronos.html
CHRONOS_FILE="$PWD/dist/chronos.html" npx playwright test
node inspectable-ui/build.mjs
FRAMES=7200 node --expose-gc inspectable-ui/tests/bench.mjs
```

Set both `BROWSER_EXECUTABLE` and `CHRONOS_CHROMIUM` to a local executable to skip the browser download. Set `AXE_PATH` to an installed axe-core 4.14.1 `axe.min.js` to include automatic accessibility checks. CI runs the host lanes without that optional audit.

| Status | Check | Observed scope |
|---|---|---|
| PASS | Original engine and type checks | 10 tests, 1,155 independent scheduling cases, 21 repeats, 21 reorderings, 978 response-time comparisons |
| PASS | Before and after | 10 fixtures × RM/EDF/FP. Digest of complete serialized results unchanged. Source files for the engine and worker unchanged |
| PASS | Inspectable UI | 11 Node tests plus TypeScript declaration check. Immutable tied rows, clocks, references, cancelled timers, reconstruction, model interventions, recordings, mute and bounds |
| PASS | Browser | 8 scenarios including the original three, shared host cursor and standalone lab. Offline mode and request monitoring in lab tests. WAV sample amplitude and real context closure |
| PASS | Visual return | Pixel equality of the same SVG before and after navigating away and back. No cross-browser historical image baseline |
| PASS | Reflow and automated accessibility | 8 stations × 4 widths × 2 font sizes. Axe default checks on expanded desktop states. Reduced motion and keyboard range navigation |
| PASS | Isolated MP-29 overlay at 83b2ab2 | 10 browser scenarios and 3 QA tests. Real Scootch 1.0.0 notes, restart, resolution, origin checks, hidden store and production exclusion |
| PASS | Reproduction | Two staging runs with identical outputs. Host standalone, source notices and preview data checked |
| NOT RUN | Human evaluation | Safari/iOS hardware, screen reader, real speakers, longitudinal or controlled perception studies |
| NOT RUN | Independent producer reruns | Public agent, journal, science, cavity and assembly evidence was extracted and replayed. No new solver, model or database run is claimed |
| BLOCKED | Live registry JSON | Pinned open Bencho block sources and license used directly |

The combined scheduler digest is `655b014b9c5007ce780358b8420f47e9adcebade6843867b9ea49f796686dd55`. This applies only to the 30 fixed runs. The independent oracle excludes locking. Separate tests cover donation and blocking.

Initial checks failed with an absent system browser binary, missing Git metadata in the QA copy, an incorrect assumed journal shape, relative esbuild paths and ambiguous test selectors. The component-specific note had no React component name. The smoke now verifies its actual CSS target and compact layout. These issues were corrected and the affected checks rerun. See [benchmarks](BENCHMARKS.md) for frame gaps and overhead. Hosted checks and publication receipts vary independently of this local report.

## Hosted release checks

[The first hosted browser run](https://github.com/jorgescu/chronos-lab/actions/runs/47497633332) failed the byte-for-byte visual return comparison. Seven of eight scenarios passed. A follow-up uses a fixed viewport and scroll origin, waits for fonts and two frames, and checks SVG markup as well as screenshot equality. The focused check passed five consecutive times locally. The change affects tests and documentation only. See [hosted CI](https://github.com/jorgescu/chronos-lab/actions/workflows/ci.yml) for subsequent results.

[Pages run 47497742684](https://github.com/jorgescu/jorgescu.github.io/actions/runs/47497742684) retrieved both public standalone files, the ES module and stylesheet without authentication. SHA-256 values matched the staged manifest. Links on all five affected portfolio pages and the position of the essay passed the anonymous checks.

[The stabilized hosted run](https://github.com/jorgescu/chronos-lab/actions/runs/47497887717) passed both lanes. During review of the priority inversion video a later unblock painted a hatched interval over an earlier missed deadline. The renderer now raises all miss markers above intervals and cursors. The browser intervention test clicks the previously covered H marker and checks the selected deadline event.

The optional capture produced a 32 s, 1080 × 1350 H.264/AAC MP4. FFmpeg decoded both streams and a sampled frame at the missed deadline shows the marker above the blocked interval. The file is independent of the web distribution.
