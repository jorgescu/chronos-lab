# Deterministic optimization pipeline

The provider-independent input is reviewed Lean source plus a named contract. This release replays fixed proposals. It makes no inference calls.

| Role | Work and evidence |
|---|---|
| Semantic analyst | Manually extract the service projection and document the excluded observations. Freeze reference text and oracle hashes. |
| Optimization | Supply adaptive jumps, an accumulator and an intentionally incorrect jump. |
| Formalization | Record goals independently of proof scripts. Generate typed obligations at build time. |
| Proof | Supply inductive proofs, run Lean and inspect terms and transitive axioms. Repair from compiler diagnostics in development. |
| Adversarial verification | Enumerate boundary cases, search the fixed corpus, minimize by drain length and check a concrete refutation. |
| Benchmark | Exercise native equal-output functions in alternating order. |
| Evidence audit | Recompute workload decisions and reject broken records before rendering. |

History describes the gates completed in one run. It is neither a transcript of hypothetical model calls nor a persistent search log. Failed builds remain in CI logs. One non-improving size rejects a family for performance. An invalid rewrite receives no benchmark. Acceptance is limited to the measured corpus. It never authorizes a Chronos replacement.

A future proposal generator may supply a diff, proof and test requests to maintainers. Keep reference updates outside that diff, review code before execution, and run the same independent pipeline. A failing proof alone does not refute a candidate.
