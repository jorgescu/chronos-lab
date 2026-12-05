# Research and integration audit

Snapshot · 5 December 2026. Availability below refers to public pages, GitHub repositories visible during this audit and the inspected revisions.

## What transfers from Aqueduct

Ye, Ghai, Qin, Song and Kong, [Agentic Verified Optimization of Real-World Software](https://arxiv.org/html/2610.30188v1), §§3–5 and Appendix A. The [research interface](https://aqueduct.verina.io/) pairs an executable reference, a rewrite and a proof. Its longest increasing subsequence example links the recursive computation to a table invariant. The [Berkeley summary](https://rdi.berkeley.edu/blog/aqueduct/) and paper concern two different comparisons.

* Migration to Lean uses competing ports, test design, shrinking, mutation, repair and withheld tests against a pinned native program. Byte-level observable behavior matters at the original interface. Agreement on the corpus gives the port empirical support.
* Optimization takes that executable Lean port as the fixed specification. A fresh build checks equality and restricts axioms and executable substitutions. The theorem covers Lean inputs. The compiler and runtime mediate execution. A gain on a function need not improve application latency.

Here the first boundary is narrower. A hand-written projection of a TypeScript scheduler to an ordered list is tested with a known deterministic corpus. The second comparison is between executable Lean functions. We retained fixed goals, transitive axiom checks, paired trials, a mutation and workload-specific decisions. There is no withheld suite, model search, automated port synthesis or hostile-submission sandbox.

## Artifacts and rights

During review the research page's Code link resolved to the research page. Searches by title, framework and authors did not establish a downloadable Aqueduct implementation with a reusable license, an API or the full application corpus. We rely on published methods. [Verina](https://github.com/sunblaze-ucb/verina) is a related Apache-2.0 evaluation repository with a [separate dataset](https://huggingface.co/datasets/sunblaze-ucb/verina). Its general synthesis tasks do not exercise the Chronos trace contract. No third-party proofs, data, interface assets or benchmark results ship here. The executable models, test corpus and controller are original. Upstream copyright and dataset terms remain separate.

[Lean 4.18.0](https://github.com/leanprover/lean4/tree/v4.18.0) matches the function-level study. Its core library and Std supply natural numbers, induction, lists and omega. [Mathlib](https://github.com/leanprover-community/mathlib4) was evaluated and omitted to keep this build small. See [proof validation](https://lean-lang.org/doc/reference/latest/ValidatingProofs/).

## Inspectable Systems

The [public distribution](https://github.com/jorgescu/jorgescu.github.io) extracts an archive and applies branding and additive instruments during Pages builds. The selected work, featured essay and other instruments keep their relative order. Obsidian A uses near black, warm text and B5 raspberry. The workbench uses a lighter raspberry for fine labels. Its aligned tracks draw on [trace viewers](https://perfetto.dev/docs/getting-started/other-formats). Unlike [aggregate flame graphs](https://www.brendangregg.com/flamegraphs.html), horizontal position denotes time. The declaration pane uses a goal beside its dependencies, with the explicit limits of a static proof view.

| Public project or family | Candidate property | Boundary and decision |
|---|---|---|
| [Chronos](https://github.com/jorgescu/chronos-lab/tree/5646a261fcea7a3c62d281c645435e4be5947600) | Ranked service across every prefix | Native comparison implemented. Preserve the event calendar, worker, React and esbuild release. |
| [Machine Room](https://github.com/jorgescu/machine-room) | Reed-8 arithmetic and flags | Needs bit-vector wraparound and instruction semantics. |
| [Faultline Queue](https://github.com/jorgescu/faultline-queue) | Idempotent intent after replay | Needs a crash and transaction model. List reversal gives no delivery guarantee. |
| [Agent Trace Lab](https://github.com/jorgescu/agent-trace-lab) | Permission before effect | Separate tool transitions and ledger persistence. |
| [Drum Interlock Lab](https://github.com/jorgescu/drum-interlock-lab) / Zephyr | Interlock invariant | Separate the C transition function from physical timing. |
| [Evaluation Lab](https://github.com/jorgescu/evaluation-lab) | Chronological split and exclusion | Dataset semantics and model quality are separate claims. |
| [Field](https://github.com/jorgescu/field-lab) and [Paper Lab](https://github.com/jorgescu/paper-lab) | Mesh indexing and experiment provenance | Public READMEs observed during development. Exact Nat reasoning does not bound floating-point errors. |
| [Geometry Lab](https://github.com/jorgescu/geometry-lab), Forma and Runout | Exact interval clearance | Public geometry workbench identified. No geometry kernel imported or certified. |
| Loptr, FreeRTOS, MINIX | Concept navigation, release arithmetic, state transitions | No dedicated checkout identified among accessible repositories for those names. Atlas learning pattern only. Device and OS claims excluded. |

The Chronos scheduling audit is [separate](chronos-case-study.md). This inventory covers compatibility, not a correctness assessment of the other repositories.
