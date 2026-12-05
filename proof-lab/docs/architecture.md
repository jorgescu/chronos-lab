# Architecture

One build produces a self-contained HTML instrument and an evidence record. No database, server process, browser Lean runtime or model key is required.

| Question | Component | Output |
|---|---|---|
| Observability · what happened? | Pinned Chronos via tests/differential.mjs | Selected production events and aligned ownership |
| Interpretability · why? | Ranked jobs and Semantic diff | Tie order, remaining work, next boundary |
| Simulation · what if? | engine/simulator.mjs | Live bounded tick and jump models |
| Verification · what holds for all inputs? | formal/Model.lean | Executable definitions, proof terms and audited contracts |
| Optimization · what change preserves semantics and saves time here? | formal/Driver.lean and engine/run.py | Native paired measurements and decisions |
| Reproducibility · can this run be repeated? | Input manifest, CI, source pins | Rebuildable artifact, test stream digests and raw samples |

The native driver consumes trusted test lines offline. The controller compares outputs, validates the evidence and embeds it with the model source, JS and styles. The graph uses elaborated types and values. Frontend navigation connects individual propositions to the code, observed behavior, a counterexample and an explanation in the atlas. Source and results are snapshotted together. The only live computations are bounded browser experiments.
