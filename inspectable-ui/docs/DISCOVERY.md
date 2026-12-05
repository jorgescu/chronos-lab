# Source audit

Snapshots from December 2026. VERIFIED refers to the interface or recording exercised here. LOCATED refers to inspected source. It does not imply that the underlying service or hardware was run. Other revisions can advance independently.

| Project and revision | Surface, build, replay | Decision |
|---|---|---|
| [Chronos](https://github.com/jorgescu/chronos-lab/tree/5646a261fcea7a3c62d281c645435e4be5947600) | TypeScript scheduler, worker, React, esbuild, Labs UI cursor and standalone HTML | VERIFIED live integration. Existing trace-v1 adapter covers B#1 only. New adapter covers the full result |
| [Portfolio](https://github.com/jorgescu/jorgescu.github.io) | Astro static archive, Python transforms, Actions and Pages | VERIFIED archive, Obsidian A and preview installation. Independent routes preserve archived receipts |
| [Agent Trace](https://github.com/jorgescu/agent-trace-lab/tree/7a43400ed0284ea9746c8f64d5b30a78cdde95ae) | Python 3.13, Pydantic, SQLite, OpenTelemetry, standalone viewer | VERIFIED replay of four public recordings. Existing adapter restricts stages. New one preserves recorded parents and budget counters |
| [Faultline](https://github.com/jorgescu/faultline-queue/tree/2bac5355442b2cea0f58b607141f10adf005cf2c) | Java 21, Maven, PostgreSQL, Compose, journal and telemetry | VERIFIED seven replay cases from the portfolio archive at 7319105. No database connection |
| [Field](https://github.com/jorgescu/field-lab/tree/c3b3e0d6fac96839f90e5df79dca32ad5af2a32a) and [Paper](https://github.com/jorgescu/paper-lab/tree/2283bdae336136ac588b5fdaf7454643a869987a) | Node static build, Yee solver, Python evidence, SEP/1 | VERIFIED science-trace/1 and square-cavity samples. Live field evolution stays upstream |
| [Geometry](https://github.com/jorgescu/geometry-lab/tree/79dd140f80f2e2aa65d97373dfc161a44b797625) | ESM worker, Forma 5cecae8, Runout CPU bc1fa5e | VERIFIED replay. Paired study and verification results joined by kind and state hash. Live CAD stays upstream |
| [Drum](https://github.com/jorgescu/drum-interlock-lab) | C/Zephyr 4.2, Python virtual plant and telemetry, browser console. Separate mechanical assembly at 969516b | LOCATED. Device epochs, arrivals and mechanical coordinates need separate adapters. No direct firmware or drum telemetry replay |
| [Machine Room](https://github.com/jorgescu/machine-room/tree/b14c399d65ad74205b4846aff8f81a617ce05995) | Reed-8 instruction and cache frames, Node/esbuild, CLI and replay | LOCATED. Proposed domain `ordinal:reed:instruction` with explicit register deltas |
| [Evaluation](https://github.com/jorgescu/evaluation-lab/tree/ce93a8b5dc2c0f2e5efb560b770f641b372db230) | Python 3.12/uv, split configurations and result manifests | LOCATED. Comparisons require matched rows and provenance |
| [Infra Lab and Infrastructure Resource Atlas](https://github.com/jorgescu/jorgescu.github.io/tree/d7de0f99f5413a0f073e4395690deab083beb36b/infrastructure) | Node static models, Python build, browser Web Crypto, catalog and build evidence | LOCATED during publication. No shared live clock or adapter in this release |
| [Proof Lab](https://github.com/jorgescu/chronos-lab/tree/27559c5cd9237cbd37b122143852d9379212c3a5/proof-lab) | Lean, tick and adaptive traces, lock-free model | LOCATED during publication. Separate scope. No formal guarantees transferred to the inspector |
| Loptr, independent FreeRTOS and other infrastructure | No owner-controlled event contract verified for this release | NOT ACCESSIBLE in the inspected snapshots. No claim about existence elsewhere |

The initial owner listing had 15 repositories. Scientific and spatial repositories appeared during integration. Only the public project scope is reported. Live cross-service streaming is PLANNED. Public recording consumers are one-way integrations. No changes to the producer repositories are required.

## Bencho adoption matrix

The pinned [block list](https://github.com/cabralorenzo/bencho/blob/2702ce8f983519794a9268bb61abd8c282b66fa7/blocks/README.md) contains 43 TSX/CSS blocks. The audio source contains 30 recipes. [The live gallery](https://bencho.dev/) also lists items beyond that snapshot. The [registry](https://bencho.dev/r/registry.json) exposes shadcn installation URLs according to the upstream README. Direct retrieval of the registry JSON was BLOCKED during this audit. The pinned source determines the adopted scope.

| Component / folder | License | Extra packages above React | Computational reading | Target | Cost and decision |
|---|---|---|---|---|---|
| Time scrubber | MIT | None | Local ordinal neighborhood | Both | Medium. Adapt projection, remove 24-hour wrap and spring |
| Context meter | MIT | framer-motion | Bounded resource cells | Both | Low. Adapt cell ownership. Drop demo data and animated digits |
| Drift / Hush / Wisp | MIT | Web Audio only | Alert / waiting / arrival | Both | Low. Reuse note parameters |
| Step player | MIT | None | Sequential inspection | Chronos | Medium. Existing cursor owns state |
| Action node | MIT | lucide-react | Explicit tool action | Agents | Medium. Prefer the recorded parent and step strip |
| Image compare | MIT | None | Before and after | Time | Low. Aligned axes reveal tied timestamps |
| Heat map / heat-word | MIT | None | Pointer activity | Field | Medium. Pointer heat does not encode field strength |
| Rolling counter | MIT | lucide-react | Changing quantity | Inspector | Medium. Transient digits could be read as data |
| Stacked bars | MIT | framer-motion | Resource shares | Agents | Medium. No reliable token-category breakdown |
| ASCII wake | MIT | None | Cursor trail | Lab | Low. No corresponding state |
| Now playing / sound | MIT | lucide-react | Playback status | Sound | Medium. Actual analyser samples preferred |
| Search / seek | MIT | lucide-react | Search interaction | Timeline | Low. Does not scrub time |
| Spec inspector, tree view, other gallery-only items | No open grant verified here | Unverified | Structural exploration | None | Excluded. Pro and restricted assets stay upstream |

The playground pins ranges for React 19, TypeScript 6 and Vite 8. Blocks have individual styles and optional icon, animation or 3D dependencies. Shadcn copies source and prefixed tokens. This implementation uses the copy-and-adapt approach without importing the playground, Framer Motion, Tailwind or a shadcn runtime. Native controls, current screen-reader labels and stationary discrete state replace hover-only or time-of-day interactions. Performance and accessibility results apply only to the adaptations.
