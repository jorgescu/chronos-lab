# Reviewing Chronos with Scootch

## Leave feedback on an element

Run these commands from the repository root with Node 24 and npm.

```sh
npm ci
npm run dev
```

1. Open [the local workbench](http://127.0.0.1:5173/) or the address printed by the server. Set the scenario, policy, event, view and viewport first.
2. Click **Scootch** in the lower-right corner, then the element. Inspect its styles or type a comment and press Enter. Include the scenario and the steps needed to reproduce the issue. Drag the pill out of the way if necessary. Esc returns to the workbench. Alt/Option+I hides or restores the inspector.
3. Open **Notes and changes** to check the saved feedback. Say **sc** to a coding agent working in this checkout. [AGENTS.md](../AGENTS.md) tells it to inspect every open note, change source, verify and reply by ID. Ambiguous or unverified notes remain open.
4. Refresh after editing source. Check the result without live overrides, ideally in a fresh browser on a production build. Stop the server with Ctrl+C.

Notes live in the ignored `.notes/notes.json` array. They survive refreshes and server restarts. A typical comment includes a CSS path, element text, React component, position, timestamp, breakpoint and viewport width. Selectors can go stale as the trace or DOM changes. Scootch records the pathname, which does **not** include a shared scenario hash, imported data or current replay position. Live adjustments don't edit source. Avoid **Reset** during review because it can resolve notes in bulk.

A remote agent cannot read your laptop's ignored file through GitHub. Use an agent with access to the same checkout, or copy the relevant sanitized feedback and apply the reply locally. Keep secrets, private traces and identifying information out of notes.

## Architecture and boundaries

| Path | Responsibility |
| --- | --- |
| [main.jsx](../apps/web/main.jsx), [chart.js](../apps/web/chart.js), [labs-adapter.jsx](../apps/web/labs-adapter.jsx) | React 19 workbench, imperative SVG and vendored replay controls. The Web Worker calls the same TypeScript scheduler as the CLI. |
| [dev.jsx](../apps/web/dev.jsx), [dev.css](../apps/web/dev.css) | A separate React root for Scootch. The movable panel starts closed so workbench clicks reach the simulator. |
| [dev.mjs](../scripts/dev.mjs) | Node HTTP server and incremental esbuild context. Serves the original page at / and rebuilds the JS, CSS and classic worker in memory on request. No hot reload or writes to dist. |
| [build.mjs](../scripts/build.mjs) | Unchanged production entries and production define. Emits minified assets, notices and release.json. The optional HTML embeds CSS, app, notices and a Blob worker. |

[Scootch](https://www.scootch.dev/) 1.0.0 (MIT) is pinned in devDependencies with npm integrity metadata. Its [published handler interface](https://github.com/saniaio/scootch/blob/a09756b52b0eb95f9fdb4fe75f60ee7fb8e84ba9/server/next.js) uses standard Request and Response objects. Node calls that export directly. This keeps the existing worker URL and avoids adding Vite, Next.js or a second build pipeline. Recheck the adapter and panel placement after upgrades.

The server binds only to 127.0.0.1. Set PORT to change the port. Use the printed address literally. Host, Origin and Fetch Metadata are checked. Only the dev process handles /api/notes, with local JSON writes capped at 5 MB. It rejects webhook forwarding and refuses to overwrite a malformed store. Checkout files are never served and no build record is advertised in development. The dev command refuses production mode. The release entries never import the inspector.

This is a local, single-user tool. Local processes can access the API. Use one server per checkout, avoid concurrent file edits and never expose it via a tunnel. If the store is damaged, stop the server, back up the file and repair its JSON before restarting. To preview a release, serve **only dist** or open the standalone file.

## Design audit

The [token sheet](../apps/web/tokens.css) keeps the light, teal workbench identity. Use the color roles for surfaces, text, interaction states, deadlines and task lanes. Spacing, type scale, line height, weight, tracking, radii and border widths use Scootch's prefixes. The labs-ui aliases style the existing widgets without changing vendored files. SVG geometry and a few decorative values remain literal. Colors supplement labels, hatching and marker shapes.

| Finding | Implementation and check |
| --- | --- |
| Brand and tabs crowded at 320 px | Separate rows through 400 px. Editing and returning to results move keyboard focus without changing the shared URL. |
| Tablet labels split mid-word | Wider editor, adaptive task fields and two metric columns through 940 px. Results stay above the editor on phones. |
| Dense text and hard-to-reach decisions | Larger captions and mobile form controls, a 68-character reading measure in Model notes, and a named, focusable scrolling trace table with a narrow-width hint. |
| Low-contrast borders and keyboard focus | Control edge against white increased from 1.64:1 to 3.91:1. Header focus increased from 2.83:1 to 8.83:1. |
| Current state hard to locate | Named groups, a filled and underlined current event, consistent pressed states and textual deadline outcomes. White on the active policy is 8.47:1. |

## Verify

Use Python 3 in addition to Node. The first two commands mirror CI. The integration lane installs Chromium and its Linux dependencies unless BROWSER_EXECUTABLE is set. To reuse a local Chromium, set both BROWSER_EXECUTABLE and CHRONOS_CHROMIUM to its absolute path.

```sh
bash scripts/verify.sh core
bash scripts/verify.sh integration
npm run build -- .ci-output/chronos.html
CHRONOS_FILE="$PWD/.ci-output/chronos.html" npx --no-install playwright test
# In a second terminal while npm run dev is running, with the panel closed
CHRONOS_URL=http://127.0.0.1:5173 npx --no-install playwright test
```

`npm run test:design` runs the [isolated note and offline checks](../tests/design.test.mjs). It uses a temporary working directory for notes and rebuilds dist. The [layout and contrast checks](../tests/browser/design.spec.mjs) run beside the original workbench suite. Build from a clean Git checkout for a meaningful source_commit. Keep standalone output outside dist so the release directory contains exactly its five recorded files plus the record.

### Local verification on 5 December 2026

Baseline [5646a26](https://github.com/jorgescu/chronos-lab/commit/5646a261fcea7a3c62d281c645435e4be5947600). Node 24.22.3, Python 3.12.16, Playwright 1.56.1 and headless Chromium 158.0.8127.0 on Linux. These results are for the proposed change.

| Check | Observed result |
| --- | --- |
| Core lane | Exit 0. Clean install, syntax checks, TypeScript, 10 core tests, 1,155 independent oracle cases covering 8,709 jobs, and esbuild. |
| Browser tests | Exit 0. Five passed on each of development HTTP, production HTTP and standalone file. Two additional design tests passed, including a real inspector click, token recognition, comment, disk persistence, restart, list recovery and targeted resolution. |
| Feedback exercise | A temporary brand annotation led to the two-row mobile header. Verified across the breakpoint and saved a resolution reply by ID. No user notes or screenshots included. |
| Isolation | Static /api/notes and /.notes/notes.json returned 404. Dev rejected cross-origin access and webhook forwarding with 403 and malformed storage with 409. Starting dev under NODE_ENV=production exited 1 as intended. |
| Distribution | All five recorded SHA-256 values matched. Repeating the build reproduced the same record and HTML. No inspector or notes markers in either output. Offline RM and EDF ran without HTTP requests. Worker, index and notices matched the baseline. |
| Accessibility | Reviewed screenshots at 320, 681 and 1280 px. No page overflow in the 320–1440 px test matrix with long imported names at 100% and 200% root text size. Axe-core 4.14.1 reported zero violations in nine sampled views for WCAG 2 A/AA and 2.1 AA tags. Some contrast checks, including SVG labels, were incomplete. The browser test checks 29 token pairs separately. |
| Dependencies | npm audit reported zero findings. The repository OSV check found zero affected versions among 45. No runtime packages added. |

The worker SHA-256 is `94ac303d75a3e3dc134ede79522cf83c175a46093f5c3aa712fcb45b0dfde968`. The standalone SHA-256 for this toolchain is `6b398600b6d380d9540c68ee7f37119f22c3d6a438fbdda56797573c98b5da59`.

The [first CI run](https://github.com/jorgescu/chronos-lab/actions/runs/47493411066) found 7 px of overflow at 320 px with enlarged text. DejaVu Sans reproduced the wider share button locally. Mobile sharing now allows wrapping and the test includes that font with a monospace fallback.

During integration, the default toolbar intercepted workbench clicks. A top-right pill then overlapped Model notes. The closed, lower-right panel passed the original workbench tests. Its floating UI can still obscure content while inspecting. Drag or hide it, and check the actual viewport undocked. No physical device, screen reader, Firefox, WebKit, external agent automation, deployment or release approval was tested. These checks do not establish full accessibility conformance.

## Other Inspectable Systems repositories

Read-only source review at the linked revisions. No integration or runtime tests elsewhere. For plain DOM apps, a local preview can mount a separate development-only React root. Keep it outside generated, signed or hashed deliverables and test against the real page after removing the overlay.

| Repository and reviewed revision | Recommendation |
| --- | --- |
| [Machine Room](https://github.com/jorgescu/machine-room/tree/b14c399d65ad74205b4846aff8f81a617ce05995) | Best next pilot. apps/web/app.ts is plain TypeScript. Serve a temporary preview beside the esbuild IIFE, preserving the fixture and core definitions in scripts/build.mjs. |
| [Agent Trace Lab](https://github.com/jorgescu/agent-trace-lab/tree/7a43400ed0284ea9746c8f64d5b30a78cdde95ae) | Preview a synthetic replay from src/agent_trace/view.py. Edit web assets and leave the Python API and exported evidence untouched. |
| [Faultline Queue](https://github.com/jorgescu/faultline-queue/tree/2bac5355442b2cea0f58b607141f10adf005cf2c) | Review a temporary copy from scripts/replay.py. Apply fixes to src/main/resources/web. Keep the notes route away from the live Java service and database. |
| [Evaluation Lab](https://github.com/jorgescu/evaluation-lab/tree/ce93a8b5dc2c0f2e5efb560b770f641b372db230) | Use a synthetic report preview. Edit src/eval_lab/ui and regenerate via report.py before verifying output digests. |
| [Drum Interlock Lab](https://github.com/jorgescu/drum-interlock-lab/tree/decae3249d2edd6b475e0a29500820ad909d7a15) | Preview console/template.html after WebAssembly assembly, and telemetry/web separately. Keep the plant, recorded traces and offline console free of tooling. |
| [Portfolio](https://github.com/jorgescu/jorgescu.github.io/tree/7319105f8d30231cfcfee97fea361252eb99de71) | Pages unpacks a distribution and applies brand/apply.py. Review a local copy after those transformations. Inspect embedded demos in their own documents. Never add the server or notes to the archive or Pages workflow. |
