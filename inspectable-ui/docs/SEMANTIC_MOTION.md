# Motion and temporal precision

| Cue | Reading | Boundary |
|---|---|---|
| Finite ruler | Each tick is an event. Drag under a fixed central mark | No inertia, wrapping or inferred duration |
| Moving time cursor | Same simulation tick on both schedules | Several selected events may share one x position |
| Interrupted job spans | Execution stopped between intervals | Use the preempt reason or block record to identify why |
| Hatched duration / × | Mutex wait / missed deadline | Durations come from block–unblock pairs. Misses come from the calendar |
| FIFO slots and step curve | Occupancy and item order | Same-tick changes coincide in the curve |
| Parent link | Evidence of a directed relation | Missing links stay absent |
| Moving square and hatching | One sampled pose and localized overlap | No interpolation between poses |
| Shorter error meter | Smaller normalized frequency residual | Only two independent meshes |

Transport advances exactly one event per callback and stops at the boundary. Play at an endpoint restarts from the opposite end. Scrubbing cancels pending work. Reverse reconstructs prior state without executing inverse commands. Zoom changes the time window only. Step controls and the log resolve tied timestamps. Solid schedule spans show full-run intervals [start, end). A label may disappear when a span is too narrow. Job timing remains available in the inspector.

Static mode stops automatic replay. A short color transition on a meter is a visual cue only. The scope can freeze one sample. No synthetic state or cursor interpolation is added. These conventions are hypotheses for the tasks in the research guide.
