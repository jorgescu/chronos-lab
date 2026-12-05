# Chronos · the decision at tick 5

Inspected [simulate.ts](https://github.com/jorgescu/chronos-lab/blob/5646a261fcea7a3c62d281c645435e4be5947600/packages/scheduler-core/src/simulate.ts), validate.ts, types.ts, fixtures/crossover.json, docs/model.md and the test and build entry points. CI runs the original Node tests and Python oracle from that checkout.

## Two horizons

Chronos admits nominal releases n = offset + kT strictly before the admission horizon and drains all admitted jobs. Release is n plus cyclic jitter and deadline is n + D. Valid parameters include positive T, C, D and jitter below min(T,D). The validator bounds tasks, jobs and numeric parameters. Chronos guards advancement with Number.isSafeInteger and caps events. The Lean query horizon h is an elapsed duration over an already expanded list. It never controls admission.

## Event protocol

Chronos sorts alarms and consumes them with a cursor. At a boundary it unlocks and wakes waiters, completes exhausted service, checks deadlines, admits arrivals and selects a ready job. A late job continues. There are future, ready, blocked and done states. A switch from an unfinished runnable owner counts as preemption. CPU segments coalesce by ID and sequence. The log ends when admitted jobs finish, even if later deadlines remain. The browser replays a worker-produced trace.

Lock-free rank is priority (FP), period (RM) or absolute deadline (EDF), followed by actual release, ASCII ID and sequence. This gives a constant ordering for the whole run, even for EDF. Absolute deadlines are fixed per job. Mutex acquisition can block, and inheritance can change the owner's effective rank. Those transitions invalidate the fixed-order construction and are excluded.

## Projection and checks

The adapter expands the input independently and sorts jobs by this tuple. It queries the native Lean executable at every time from 0 through drain. Each line must match the CPU owner and remaining vector reconstructed from actual Chronos segments. The JS tick and jump traces also match those segments. Check release, deadline, budget, first dispatch, finish, preemption count, busy time, miss count and individual deadline events through drain. Startup is an empty CPU, no overhead, all budgets intact.

In the crossover fixture B#1 has one tick left at time 5. RM selects A#2 and B#1 finishes at 8. EDF keeps B#1 and it finishes at 6. Its deadline is 7. Select either policy to see the production events alongside the two JS lanes. Changing B's budget removes the recorded comparison.

Chronos already jumps by external alarms and service boundaries. Proof Lab can also skip irrelevant alarms for a service query. A drop-in replacement would lose logged events and mutex semantics. Neither the UI nor the kernel is replaced.

## Paper Lab bridge

The [pinned study plan](https://github.com/jorgescu/paper-lab/blob/fb1e465e56c8e8b3e39a1626d374a2b42c5bf781/studies/plan.md) gives Liu and Layland's synchronous tasks with periods 2 and 5, budgets 1 and k, and implicit deadlines. We independently encode the parameters and include nine comparisons, one for each k in 1..3 and each policy. FP puts B first. The release horizon is one hyperperiod (10 ticks), followed by drain. Select the Paper experiment to compare outcomes with the source study. This is a shared workload, without an import of Paper Lab's engine or a proof of the general utilization bound.
