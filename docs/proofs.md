# Scheduling tests and what they establish

A job released at time $r$ may execute on an integer interval $[t,t+1)$ with $t \ge r$. Completion at its absolute deadline counts as on time. The simulator admits a finite set of releases and drains its backlog. Its trace establishes exactly which of those jobs met a deadline under the selected assumptions. The analytic tests below address recurring workloads.

## Utilization, RM and EDF

For periodic tasks on one processor, $U=\sum_i C_i/T_i$ is the long-run execution demand per unit time. The classic tests assume independent tasks, preemption, no overhead, no release jitter, and one deadline per period ($D_i=T_i$). Earliest-deadline-first meets all deadlines exactly when $U\le1$ under this model. For rate-monotonic scheduling, $U\le n(2^{1/n}-1)$ is sufficient. Values above that bound require further analysis. Harmonic periods 4 and 8 with respective costs 2 and 4 reach $U=1$ and meet their deadlines under RM. The two-task bound is about 0.8284. [Liu & Layland, 1973, theorems 5 and 7](https://doi.org/10.1145/321738.321743)

A constrained deadline can make the utilization shortcut misleading. Two synchronous jobs with periods 8, costs 2, and deadlines 3 have a combined demand of four ticks by time 3. Their utilization is only one half. No scheduling policy can meet both deadlines.

## Fixed-priority response-time analysis

For preemptive fixed priorities, let $hp(i)$ be the tasks strictly above task $i$. A synchronous critical instant gives the interference window. Assuming constrained deadlines, positive execution costs, no release jitter and no self-suspension, start from $w_0=C_i+B_i$ and iterate

$$
w_{k+1}=C_i+B_i+\sum_{j\in hp(i)}
             \left\lceil\frac{w_k}{T_j}\right\rceil C_j .
$$

Each term counts higher-priority jobs that can interfere before completion. A release exactly at the right boundary adds no interference to the job that just finished. Stop at a fixed point ($R_i=w_k$) or when the next iterate exceeds $D_i$. Crossing a deadline supplies a failed bound. An unfinished iteration at a safety limit is inconclusive. An offset-free bound can be pessimistic for prescribed phases. Equal dynamic dispatch ranks require explicit analysis of their tie rule before using a strict-priority recurrence. [Joseph & Pandya, 1986](https://doi.org/10.1093/comjnl/29.5.390) · [Audsley et al., 1993, §3, eq. 3](https://doi.org/10.1049/sej.1993.0034)

For independent tasks $B_i=0$. For shared resources, $B_i$ must bound all eligible lower-priority blocking under the actual protocol and task structure. A maximum wait observed in one trace establishes a lower bound on the worst case. A general proof needs protocol-specific analysis. [Sha, Rajkumar & Lehoczky, 1990](https://doi.org/10.1109/12.57058)

## Two worked checks

The four pairs $(22,6),(15,3),(8,1),(20,4)$ are interpreted here as $(T,C)$, with $D=T$. In RM priority order ($T=8,15,20,22$), the response times are $1,4,8,15$. For the last task the iteration visits 6, 14 and 15 before stabilizing. Utilization is $351/440\approx0.79773$. It exceeds the four-task RM bound of about 0.75683, but all four fixed points meet the deadlines.

For the pair $(T,C)=(5,2),(7,4)$, utilization is $34/35$. RM starts the longer-period job at tick 2. At tick 5 the next short-period job preempts it with one tick of work left. It completes at tick 8 against deadline 7. EDF instead continues the earlier-deadline job at tick 5, finishing it at tick 6. The differing decision follows from the rank of the two ready jobs at tick 5.

## Reproducing the numerical checks

Run `python3 tests/oracle.py` from the project with Node available. The independent Python implementation enumerates a ready set and executes one tick at a time. It compares release, first dispatch, deadline, completion and CPU ownership for every generated job. It checks ordered events, exact deadline-miss events, preemptions, non-overlapping segments and budget conservation. Selected cases run again after process restart and with the task list reversed.

The corpus covers FP, RM and EDF on independent jobs, including overload, short and arbitrary deadlines, empty release windows, phased releases and cyclic jitter. Across 1,155 workloads the implementations agreed on 8,709 jobs and 16,506 CPU-clock ticks, including idle ticks. For eligible task sets a separate integer time-demand test searched for the earliest completion directly and checked 978 analytical rows. The [oracle](../tests/oracle.py) can regenerate these counts. Mutex behavior has a separate scope.
