# Chronos Lab

At tick 5, a second job from task A arrives while B#1 still needs one tick of CPU. Which job should run? Chronos lets you change the dispatch rule and inspect every release, preemption and missed deadline on one simulated processor.

![From tick 5, rate-monotonic scheduling gives A two ticks while earliest-deadline-first lets B finish at tick 6. B is due at tick 7.](docs/case-studies/chronos-evidence/chronos.svg)

**Explore in five minutes** · [Run the interactive workbench](docs/try.md) · [Read the scheduling case study](docs/case-studies/chrono-response-times.md) · [Inspect the dispatch rule](packages/scheduler-core/src/simulate.ts#L66-L87)

## Try in two minutes

From the checkout root with Node 24 or later, the [comparison script](examples/deadline-crossover.mjs) runs both policies on the same [periodic workload](fixtures/crossover.json).

```sh
node examples/deadline-crossover.mjs
```

| Policy | B#1 deadline | B#1 finish | Misses across the 35-tick admission window |
|---|---:|---:|---:|
| Rate-monotonic (RM) | 7 | 8 | 1 |
| Earliest-deadline-first (EDF) | 7 | 6 | 0 |

RM gives the shorter-period task A the CPU at tick 5. EDF serves B's earlier absolute deadline first. Change B's budget from four to five in the [workbench](docs/try.md) to see why B#1 finishing on time can coexist with other jobs missing deadlines.

## Architecture and guarantees

The [validator](packages/scheduler-core/src/validate.ts) bounds task and job counts. The [event-driven kernel](packages/scheduler-core/src/simulate.ts) turns validated arrivals, deadlines and service boundaries into a deterministic sequence of jobs, events and CPU segments. Both the [CLI](cli/run.mjs) and the [browser worker](apps/web/worker.js) call that kernel. The [analysis module](packages/scheduler-core/src/analysis.ts) computes analytical checks under explicit assumptions. The browser steps through recorded event indices and exposes the same schedule in a keyboard-accessible table.

Supported policies are fixed priority, RM and EDF. Completion at the deadline counts as on time, and ties have a stable ordering. The model covers one preemptive CPU and one non-nested mutex. It charges zero dispatch overhead. Timings are logical ticks or modelled microseconds. A physical board, interrupts and measured task budgets require separate evidence. [Model and limits](docs/model.md) · [Proof assumptions](docs/proofs.md) · [Worked examples](docs/case-study.md)

## Local design review

Run `npm ci` and `npm run dev` from this checkout. Open the printed address and click Scootch to inspect or annotate the workbench. [Design QA](docs/design-qa.md) covers local notes, the `sc` agent instruction, production isolation and browser checks.

## Tests and performance

With Node 24 and Python 3, run the core suite and its independent, tick-by-tick Python oracle from the checkout root.

```sh
npm test
node tests/bench.mjs
```

The [pinned verification](docs/case-studies/chronos-evidence/verification.json) records 10 Node tests and 1,155 oracle scenarios spanning 8,709 jobs. Mutex cases have separate hand-derived expectations. [Test architecture](docs/verification.md) · [Browser suite](tests/browser/workbench.spec.mjs) · [CI configuration](.github/workflows/ci.yml)

The benchmark admits 1,200 jobs from 12 EDF tasks with staggered starts and records 4,800 events. One Linux x64 run on an AMD EPYC 9V74 with Node 24.22.3 produced 721,004 bytes of trace JSON and a median of 9.99 ms across seven timed simulations after warm-up. Wall time varies with the host. [Benchmark program](tests/bench.mjs) · [Measured run](docs/benchmark.json)

## Provenance and contributions

The project uses synthetic workloads. The [study reproduction recipe](docs/case-studies/chronos-evidence/README.md) records the source revision, trace data and original diagram shown above. The browser build emits the React, React DOM and Scheduler notices in its distribution. The repository has no selected outbound source license. Review proposals should include a minimal workload and the expected and observed CPU intervals.

## Verification

Scheduling results match the independent oracle. [Verification commands, release controls and evidence boundaries](docs/ci-and-supply-chain.md). Hosted CI status awaits a run on the intended repository.

[Reproduce the benchmark and inspect its raw output](benchmarks/README.md).


## Public snapshot provenance

This source snapshot is based on archived development revision `ec78051f1fb8802af54719a38a581c8ff03f6fb6`. The archived revision and historical tags cited above may not be reachable from the new public repository. Historical test and benchmark figures describe the recorded environment; hosted CI must be checked independently. No outbound open-source license has been assigned.

## Perceptual Inspector

Open [Chronos with the inspector](https://jorgescu.github.io/instruments/chronos-perception/) and expand **Perceptual Inspector** under the execution timeline. The ruler, scheduler state and optional sound follow the same replay cursor. [Perception Lab](https://jorgescu.github.io/instruments/perception-lab/) uses this engine alongside other computational experiments. See [Inspectable UI](inspectable-ui/README.md) for the event contract, reproduction commands and evidence.

## Proof Lab

[Compare tick service and adaptive jumps](https://jorgescu.github.io/instruments/proof-lab/) · [Code and reproduction](proof-lab/README.md)

Lean checks equality of all finite service prefixes for an ordered, lock-free list of jobs. Native differential tests compare this projection with a pinned Chronos release. Mutexes, the TypeScript implementation and the full event protocol are outside the theorem. The scheduler and its build are unchanged.
