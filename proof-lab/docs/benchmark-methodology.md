# Native microbenchmarks

[Driver.lean](../formal/Driver.lean) builds with the same Lean definitions used in the proofs. The runner records CPU model, OS, Node, Python, Lean version, build flags and raw nanoseconds. Inputs are deterministic functions of size and iteration. Seed 3301 applies only to differential testing.

| Family | Size parameter | Calls per batch | Distribution |
|---|---|---:|---|
| Long slices | 64, 512, 4096 ticks | 1024 | Two jobs. A higher-ranked arrival near n/3 interrupts a long job. |
| Dense releases | 16, 64, 128 ticks | 128 | n ranked jobs arrive one tick apart, budget 1 or 2. |
| Reversal | 32, 128, 512 elements | 64 | Increasing sequence shifted by iteration. |

Check full outputs before timing. Each of eleven pairs alternates the order, starting with reference first. Discard the first two warm-up pairs. Each batch includes construction, evaluation, projection and a checksum consumed by the driver. Outputs must have matching checksums. The driver uses IO.monoNanosNow. Compare medians of the nine remaining batches, divide by the batch count for per-call times, then report reference time divided by candidate time.

The explorer shows every sample and the categorical size trend on logarithmic vertical axes. A ratio below one is a regression. Results describe a shared runner without CPU affinity or isolation. The decision rule is a heuristic, not a significance test. The browser counts transitions on its own displayed workload. Those counts are distinct from elapsed time and from asymptotic bounds. No allocation measurements, application timings, throughput claims, verified cost model or claimed end-to-end Chronos improvement.
