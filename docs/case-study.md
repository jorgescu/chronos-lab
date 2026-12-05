# One deadline, two different schedules

A takes two ticks every five. B takes four every seven. Both release at zero and have deadlines equal to their periods. CPU demand is 34/35. Select **Deadline crossover**, then compare RM and EDF. By tick 5, B has received three of its four execution ticks.

| Time | RM | EDF |
|---|---|---|
| 0–2 | A#1 | A#1 |
| 2–5 | B#1 | B#1 |
| 5–6 | A#2, whose period is shorter | B#1, whose deadline of 7 precedes A#2’s deadline of 10 |
| 6–7 | A#2 finishes | A#2 |
| 7–8 | B#1 finishes one tick late | A#2 finishes |

The RM bound for two tasks is about 0.828, below the workload's utilization. That bound alone is inconclusive. The fixed-priority iteration for B gives 4 → 6 → 8. The trace supplies the actual interfering job. Under EDF the first B finishes at 6 and all 12 jobs admitted before 35 meet their deadlines.

## A blocked job

Select **Priority inversion**. L holds the mutex. Medium-priority M arrives at 1, then H requests L's mutex at 2. With the plain mutex, M continues to 6. H waits seven ticks for the mutex and completes at 11, after its deadline of 8. Select **Inherit dispatch rank** and apply. L resumes at 2, unlocks at 5 and H finishes at 7. The testbench checks both exact CPU sequences and the restoration of L’s base priority after unlock.

## MP-06 reference

| Fixture | Finished | Late | Preemptions | Worst response |
|---|---:|---:|---:|---:|
| Nominal | 19 | 0 | 0 | 120,000 µs |
| Longer B | 19 | 3 | 1 | 375,000 µs |

Only B’s execution budget changes, from 65 ms to 320 ms. Its explicit priority outranks A. The trace lets the user inspect each affected A job. All figures in this table describe synthetic workload executions.
