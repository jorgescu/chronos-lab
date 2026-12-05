# Execution model

A task is a periodic source of jobs on one CPU. Time is an integer number of ticks or microseconds. The historical four-task example is explicitly encoded as **(period, execution)**. The editor labels period T, execution budget C and relative deadline D separately.

| JSON field | Meaning |
|---|---|
| version, policy, unit | Version 1; FP, RM or EDF; ticks or us |
| horizon | Admit nominal releases strictly before this integer time, then drain admitted work |
| tasks[].id | Unique ASCII identifier, maximum 12 characters |
| T, C, D | Positive integers up to 100,000,000; D may differ from T |
| offset, priority | First nominal release in [0,100,000,000]; fixed-priority rank 0–255, lower goes first |
| jitter | Optional cyclic array of 1–16 delays in [0,min(T,D)−1] |
| lock | Optional {at,length} in units of CPU service consumed; 0 ≤ at < C, length ≥ 1 and at + length ≤ C |
| protocol | plain or inherit, for one shared, non-nested mutex |

For job k starting at 1, nominal release is offset + (k−1)T, actual release adds the selected delay and the deadline equals nominal release + D. A late job remains eligible to finish. At an event instant the core closes the preceding service interval, releases a completed critical section, completes a job, checks deadlines, admits new jobs, then dispatches. A finish exactly at a deadline is on time. Ties use actual release, ASCII task ID, then sequence. The event log ends when admitted jobs finish. The timeline may extend to the release horizon for context.

## Dispatch and locks

FP orders jobs by explicit priority, RM by period and EDF by absolute deadline. An arrival that blocks before consuming CPU has zero service at that instant. A preemption counts when positive CPU ownership switches away from unfinished, runnable work. On release of a mutex, waiters are woken and compete for dispatch. A newly selected job acquires the free mutex. The inherit policy promotes the owner to the best current waiter's rank. Under FP/RM this is priority inheritance for the single-resource model; under EDF it is deadline donation. Release ends the donation. There is no priority-ceiling implementation, nested locking, I/O, multiprocessor dispatch or overhead.

## Event replay and cost

A sorted calendar and cursor consume known releases and deadlines in stable order. Execution jumps to the next service boundary or external event. The ready set contains admitted jobs; tie selection is explicit. With J jobs, E scheduling instants and up to A runnable jobs, work is O(J log J + E A). CPU segments coalesce adjacent service by the same job. The UI computes the immutable trace in a Worker and indexes its events for forward and reverse steps. It can seek directly without rewinding mutable scheduler state. It admits up to 12 tasks and 1,200 jobs and enforces a 60,000-event ceiling. The hyperperiod is never enumerated.

A job's response from nominal release equals release delay + CPU service + elapsed ready/blocked waiting. Blocking is part of waiting. The inspector reports which competing jobs held the CPU during that interval. Ready residence and actual CPU slices have separate lanes.

## MP-06

The two presets use original arithmetic parameters, offsets equal to the first period, C > B > A priorities and a half-open horizon of 3,000,001 µs to include MP-06's release at 3,000,000. A job marked late at completion by MP-06 is marked at its deadline by Chronos; the same completed jobs are late. The private check also compares every planned release, first dispatch, finish, preemption and resume. The original task implementation uses xTaskDelayUntil to advance a periodic wake schedule. An application's wake timestamp can include scheduling delay after the task becomes eligible. Both references used here are explicitly simulated. No firmware or real-device input is included.
