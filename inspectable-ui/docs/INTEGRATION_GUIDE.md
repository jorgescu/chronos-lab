# Integration and release

The package is private to prevent accidental registry publication. Use local ESM, a local package path, or build the single-file module. Types ship with the source. Original material follows the host's existing licensing policy.

```js
import {event, record, transport, ruler} from "./inspectable-ui/lib/index.js"
const trace = record([0, 1, 2].map(i =>
  event("Synthetic example", "simulation:example:tick", i, i, "signal", "probe", {i})))
const player = transport(trace)
const draw = ruler(document.querySelector(".iu"), i => player.seek(i))
const unsubscribe = player.subscribe(({event}) => draw(event, trace.events.length - 1))
player.seek(0)
// On removal, unsubscribe(), player.dispose() and remove the owned DOM.
```

Include `lib/tokens.css` and a `.iu` wrapper. The public [ES module](https://jorgescu.github.io/instruments/perception-lab/inspectable-ui.js) and [tokens](https://jorgescu.github.io/instruments/perception-lab/tokens.css) are also available under the same origin. React uses a ref and cleanup in [the adapter](../../apps/web/perception.jsx). For other hosts, pass an owned node, a seek callback and records to the view factories. Do not send data to a third party to render an event.

## Rebuild the public fixtures

Check out the pinned sources in [Discovery](DISCOVERY.md). Unpack the portfolio ZIP into `../archive`. From the Chronos root with sibling checkouts, run the following. The extractor checks six complete file hashes before accepting the pinned inputs. Review diffs when updating any pin.

```sh
python3 inspectable-ui/lab/extract.py \
  ../agent-trace-lab/docs/demo/agent-trace.html \
  ../archive/instruments/faultline/index.html \
  ../paper-lab/evidence/schneider.json \
  ../geometry-lab/web/runout.json \
  ../geometry-lab/evidence/pairs.json \
  ../field-lab/evidence/square.json
git diff -- inspectable-ui/lab
```

## Pages

Start from clean checkouts of the source revision and portfolio main. Use Node 24/Linux and the existing lockfile. The stage command writes two autonomous HTML files, an ESM distribution, notices, CSS, preview data and a digest manifest with the checked-out revision.

```sh
npm ci
node inspectable-ui/stage.mjs ../jorgescu.github.io/brand/perception
git -C ../jorgescu.github.io diff --stat
```

Commit the staged files in the portfolio after review. Its existing Pages workflow runs `brand/apply.py` after extracting the public archive. `brand/perception.py` verifies each digest and adds the feature plus links to the two Chronos pages. No changes to original instrument receipts, personal writing or social metadata are needed. The preview switches between two generated schedules without a client script. Compare downloaded HTML with [the public manifest](https://jorgescu.github.io/instruments/perception-lab/manifest.json). Revert the corresponding portfolio change to restore a prior release.

## Optional design QA

On a fresh MP-29 design checkout, merge the reviewed integration into a temporary development branch. Keep the host's `AGENTS.md` and design checks. With dependencies installed, use `npm run dev` for local annotations. The focused reproducible smoke uses a temporary directory.

```sh
npm run test:design
node --test inspectable-ui/tests/scootch-smoke.mjs
```

The overlay is optional. Production has no development imports, annotation store or endpoints.
