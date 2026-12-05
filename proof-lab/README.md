# Proof Lab

*From Observable Computation to Verifiable Computation.*

[Explore the live instrument](https://jorgescu.github.io/instruments/proof-lab/) · [Evidence JSON](https://jorgescu.github.io/instruments/proof-lab/evidence.json) · [CI](https://github.com/jorgescu/chronos-lab/actions/workflows/proof-lab.yml) · [Reproduce the run](docs/reproducibility.md)

At tick 5, B needs one more tick and A releases a new job. Switch between RM and EDF. The upper track charges one tick at a time. The lower track skips directly to a boundary. What lets it skip without losing a preemption?

![Chromium replay showing ticks grouped into adaptive intervals at the preemption of B](https://jorgescu.github.io/instruments/proof-lab/replay-1280.png)

**Observation reveals behavior. Verification establishes guarantees.**

* [Trace equivalence](https://jorgescu.github.io/instruments/proof-lab/#dispatch_trace) follows from equality of the entire ranked job vector at every finite prefix. Inspect the Lean terms and axioms. The theorem applies to an ordered, lock-free model.
* [Break the rule](https://jorgescu.github.io/instruments/proof-lab/#witness) by ignoring an arrival. The first divergence changes a deadline outcome even though both schedules spend the same total budget.
* [Liu & Layland](https://jorgescu.github.io/instruments/proof-lab/#paper) connects nine finite experiments from Paper Lab to the same service model.
* [Reverse replay](https://jorgescu.github.io/instruments/proof-lab/#replay_order) replaces repeated append with an accumulator. Explore why induction needs an arbitrary suffix.
* [Native timings](https://jorgescu.github.io/instruments/proof-lab/#bench) expose all paired trials. Acceptance is workload-specific. A slower candidate stays visible.

## Inspect the evidence

The [Lean model](formal/Model.lean) contains 14 theorems. Independent [contracts](engine/contracts.json) are checked against the elaborated declarations. The [controller](engine/run.py) audits axioms, compiles the model, compares results with Chronos and constructs a self-contained browser release. CI exercises 1,104 scheduling scenarios, 6,841 prefixes and 128 lists. The interface runs bounded JavaScript experiments over a snapshot. It makes no online proof or AI calls.

The production engine already uses events. No production change, proof of TypeScript correctness, guarantee of universal schedulability or application speedup follows from this study.

## Start locally

From this directory with Node 24, Python 3.11+, Lean 4.18.0 and a [pinned oracle](docs/reproducibility.md) checkout

```sh
python3 engine/run.py /path/to/chronos-pin
python3 engine/negative.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

## Reading map

| Question | Notes |
|---|---|
| What is the system? | [Architecture](docs/architecture.md) · [Research and integration audit](docs/research-and-integration-audit.md) |
| What is proved? | [Semantics](docs/formal-semantics.md) · [Chronos](docs/chronos-case-study.md) · [Counterexamples](docs/counterexamples.md) |
| How was it checked? | [Verification](docs/verification-methodology.md) · [Trust boundary](docs/trusted-computing-base.md) · [Optimization](docs/optimization-pipeline.md) · [Timing](docs/benchmark-methodology.md) |
| Can I use the evidence? | [Schema](docs/evidence-schema.md) · [Integration](docs/integration-guide.md) · [Release](docs/deployment.md) · [Limits](docs/limitations.md) |

Independent implementation informed by [Aqueduct](https://aqueduct.verina.io/). [Rights notice](LICENSE). Jorge · Inspectable Systems.
