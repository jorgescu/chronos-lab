# Event contract 1.0

The executable validator is `lib/core.js`. Types are in `lib/index.d.ts`. `event` constructs a row. `record` copies, checks and recursively freezes JSON rows, maintaining an ID lookup and type counts. IDs and parent references are local to one recording.

| Field | Contract |
|---|---|
| schemaVersion | Exactly `1.0` |
| id, source, type | Non-empty strings. Unique id. Open type vocabulary |
| sequence | Zero-based contiguous recording order, including equal times |
| timestamp | Finite nondecreasing number in the declared domain |
| clockDomain | `kind:origin:unit`. Kind is simulation, ordinal, monotonic or utc |
| entityId, correlationId | Optional subject and grouping key |
| causationId | Optional ID of a strictly earlier event |
| severity | Optional info, warning or critical |
| payload | JSON data. Domain-specific keys are the producer's responsibility |

Start a new recording across clock changes, resets or incomparable origins. Use UTC epoch milliseconds with an explicit unit, or a shared monotonic origin and unit for elapsed real time. Faultline preserves its original database timestamp string and orders by journal sequence. Agent and science steps have no inferred wall duration. Assembly cases and cavity meshes are independent samples.

Chronos preserves the complete event row. The job number `seq` differs from the recording sequence. `taskId#seq` groups releases, dispatch, preemption, resumption and completion. Single-mutex semantics establish acquire → block, block → donation and unlock → unblock. Other scheduling reasons remain the engine's text. Previous-for-job is a correlation link. Executor and science parents come directly from the recordings. FIFO links follow an item's retry, admission, start and completion. Spatial samples have no inferred parent.

`schedulerStep` integrates elapsed busy time using the previously running job. CPU can be empty between events at the same tick. Switches count changes between consecutive dispatched or resumed jobs, including across idle gaps. Ready excludes the running job and uses insertion order. Displayed base rank excludes temporary donation.

New types such as interrupt, inference, memory access, rollback and recovery require no schema change. Provide explicit domain payloads and register a semantic mapping before assigning a new auditory meaning. This API is an in-memory recorder for bounded trusted inputs. It is not an ingestion service. An exported array can be passed directly to `record`. Do not combine scenario-local IDs across runs.
