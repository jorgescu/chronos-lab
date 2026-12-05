# Architecture

One subpackage shares the host lockfile, engine and browser test runner. The library does not import the scheduler or a UI framework. The application in `lab/models.js` imports the engine. The host React wrapper subscribes only while the inspector is open. The public lab uses native DOM elements and SVG. No CDN, bundler runtime, server, tracking or account is required.

```mermaid
flowchart TD
  C[Chronos worker] --> A[Scheduler adapter]
  S[Lab simulation] --> A
  F[Recorded evidence] --> B[Domain adapters]
  M[Original models] --> T[Recording]
  A --> T
  B --> T
  T --> R[Selected event and prefix state]
  H[Host cursor] --> R
  P[Lab transport] --> R
  R --> V[Plot and inspector]
  R --> D[Semantic family and mapping]
  D --> V
  D --> W[Optional Web Audio]
```

The two cursor paths belong to separate consumers. A host seek updates its own store. The lab timer emits discrete indices and keeps playback rate independent of timestamp. Rendering and DSP consume the same row. Full-run metrics and alternative-policy finish times are labeled separately from prefix state. Only changing a model parameter recomputes a schedule. Changing a comparison mode retains the recording.

Scheduling state uses at most 64 checkpoints before event boundaries and a pure read API over an owned mutable accumulator. A seek clones one checkpoint and folds forward. Other models record bounded snapshots or selected public facts. The inspector provides the event, payload, semantic class, DSP parameters, encoding, evidence limits and available parent. The bottom panel exposes each transformation on the current record.

The workbench keeps its worker and esbuild pipeline. Initial indexing of a large trace runs synchronously on opening the inspector. A bounded station size makes full SVG repaint practical. The benchmark measures this trade-off. Only the signal scope uses a short animation-frame loop. No offscreen renderer or audio worklet is necessary for these workloads.
