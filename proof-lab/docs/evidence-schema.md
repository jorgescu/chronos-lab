# Evidence exchange · 1.0

The executable validator is `validate` in [engine/run.py](../engine/run.py). The release contains one JSON envelope with several case IDs linked by shared provenance.

| Field | Type and interpretation |
|---|---|
| schemaVersion | Exact string 1.0 |
| sourceRepo, sourceCommit, sourcePath, runId | GitHub origin, full SHA, directory and run. Commit and run can be null locally. |
| chronosCommit, inputs | Oracle revision and path-to-SHA-256 map for model, tools, contracts, driver and tests |
| formal | machine_checked, compiler version, contracts, local dependencies, raw axiom output, parsed sets and olean digest |
| testing | differential_pass, corpus counts, seed, request and answer digests, snapshots and witness |
| correspondence | sampled_projection |
| benchmark | measured, environment, summary and raw CSV lines |
| history | Case ID, candidate, theorem, completed stages and reason |
| sha256 | Payload digest |

The case IDs sparse and dense use prefix_equivalence. Replay uses replay_order. Mutation uses skip_release_fails and has no performance result. Raw timing columns are family index, size, loop count, pair index, reference ns, candidate ns and checksum. Snapshot CPU entries index the sorted vector, with −1 for idle. Event tuples hold time, kind and job key.

Hash UTF-8 JSON with sorted keys, no insignificant whitespace, Unicode unescaped and the top-level sha256 omitted. SHA256SUMS separately covers the exact standalone HTML and evidence bytes. Presentation edits may rebuild from a matching semantic input inventory. Changed or added formal, engine or test files invalidate reuse. A public build is always labeled by its recorded source revision. The validator enforces essential invariants of trusted generated records. It is not an authenticity check or a general parser for external input.
