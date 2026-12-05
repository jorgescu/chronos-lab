# Verification and architecture

The TypeScript kernel in packages/scheduler-core has no UI or runtime dependencies. The CLI imports it directly under Node 24. The React application runs the same code in a dedicated Worker; the SVG chart renders an indexed immutable result. A compact aggregation replaces individual marks on dense timelines. The trace table remains paginated and available to keyboard and screen-reader users.

The independent Python reference advances one CPU tick at a time, evaluates all runnable jobs and compares job timings, ownership, switches and missed deadlines against the CLI. It covers finite independent workloads under FP, RM and EDF. A separate integer demand search checks response-time boundaries. Mutex tests use hand-derived timelines for a single critical section. No claim is made for nesting or ceiling protocols.

Ten fixtures exercise the policy crossover, harmonic workload, overload, constrained deadline, exact ties, inversion, jitter, four-task example and the two MP-06 inputs. Job admission is bounded even when task periods have an enormous least common multiple. The command-line benchmark records the admitted job count, runtime versions, peak process RSS and serialized result size. These describe the analysis device only.

The browser suite exercises editing, invalid input handling, alternate CPU lanes, policy selection, trace import/export, replay bookmarks, keyboard seek and a 390px mobile viewport. CI configuration repeats type checks, tests, static build and browser tests where GitHub Actions is enabled. An installed workflow alone is not evidence that a remote run passed.
