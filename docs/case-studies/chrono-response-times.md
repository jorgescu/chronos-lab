# When one tick costs a deadline

At tick five, two jobs compete for one processor. Changing one dispatch decision moves the first B job from a missed deadline to an on-time finish. A heavier workload tests how far that result travels.

At tick 5, the processor has a choice. The job already running needs one more tick and is due at tick 7. A new job has just arrived. It needs two ticks and is due at tick 10. Run the new arrival immediately and the first job finishes late. Let the current job finish and both meet their deadlines. Chronos makes that choice twice with the same workload. You can trace the difference to one line in the scheduling rule.

## Set the clock before choosing a rule

Imagine two periodic tasks sharing one preemptive CPU. Task A releases a job every five ticks, each needing two ticks of CPU time. Task B releases one every seven ticks, each needing four. Both first release at zero. Each job is due one period after its own release. A1 and A2 are successive jobs of the same task. The scheduler can pause a job, run another and resume the first with its remaining budget intact. The model charges zero time for this switch. [Crossover workload](../../fixtures/crossover.json#L8-L25)

A natural first design gives the most frequent task first choice of the CPU. That is rate-monotonic scheduling (RM). A has period five, so every ready A job outranks every B job. With earliest-deadline-first scheduling (EDF), each ready job carries its own absolute deadline. At tick zero the two rules agree. A1 is both the job with the shorter period and the job due first. It runs from zero to two. B1 then gets three uninterrupted ticks before A2 arrives.

The distinction between a *period* and an *absolute deadline* first matters here. A2 still belongs to the five-tick task, but its clock started at five. Its deadline is ten. B1 still carries the deadline it received at zero. An implementation that recomputes B1’s deadline from the instant it resumes would change the experiment. Chronos assigns the deadline when it constructs the job and carries that value through dispatches. [Job admission](../../packages/scheduler-core/src/simulate.ts#L22-L45)

## Read the disagreement directly

![CPU traces from tick zero to eight. At tick five RM switches to A2 and EDF continues B1. B1 finishes at eight under RM and six under EDF.](chronos-evidence/chronos.svg)

The blocks show which job actually receives CPU service. Repeated job IDs in the table identify the same job across adjacent observation intervals. An interval from two to five contains three ticks. A finish at seven is on time for a deadline of seven.

| Tick interval | RM runs | EDF runs | What changes |
| --- | --- | --- | --- |
| 0–2 | A1 | A1 | A1 completes its two ticks. |
| 2–5 | B1 | B1 | B1 receives three of its four ticks. |
| 5–6 | A2 | B1 | A2 arrives. EDF lets B1 finish at six. |
| 6–7 | A2 | A2 | Under RM, B1 is still waiting at its deadline. |
| 7–8 | B1 | A2 | RM finishes B1 at eight. EDF finishes A2 at eight. |

The effect is measurable from either job. Under EDF, B1 gains two ticks of response time. A2 finishes at eight instead of seven and still has two ticks of slack before its own deadline. The scheduler did the same amount of work by tick eight. The earlier deadline gave it a reason to exchange service between those two jobs at precisely the useful instant. Inspect B1 in the interactive lab, then switch the policy while leaving the execution budget at four. [Run Chronos locally](../try.md)

## Why the idle capacity cannot rescue RM

The tasks consume a fraction `2/5 + 4/7 = 34/35` of the processor in the long run. Over the fixture’s 35-tick admission window that amounts to seven A jobs, five B jobs and 34 ticks of service. Under either policy all admitted work is complete at tick 34. There is spare capacity before the next joint release at 35. None of that spare capacity is available to B1 *before* seven if RM first spends ticks five through seven on A2.

You can predict the miss without stepping the simulator. Assume B1 requires four ticks and ask how many higher-priority A releases can interfere before B1 completes. Start the response-time iteration at four. One release of A contributes two ticks, increasing the estimate to six. That longer window now includes a second A release at five. The estimate rises to eight, exceeding B1’s deadline. With B's budget four and A's cost and period two and five, the recurrence is `R_next = 4 + ceil(R / 5) × 2`. The implementation returns the steps 4, 6, 8 and the status `exceeds`. Here the initial simultaneous releases actually realize that interference. [Response-time calculation](../../packages/scheduler-core/src/analysis.ts#L8-L28)

A utilization test answers a different question. For two independent periodic tasks with implicit deadlines, the classical RM sufficient bound is approximately 0.828427. The baseline uses about 0.971429, so this test returns `inconclusive`. The deadline violation comes from the response calculation and the execution trace. For the same ideal preemptive single-CPU model, EDF admits this implicit-deadline workload at utilization at most one. Chronos compares an exact numerator and denominator for that decision. Jitter or a shared lock takes this implementation outside its analytic EDF test. [Analysis gates](../../packages/scheduler-core/src/analysis.ts#L30-L71) · [Liu and Layland, 1973](https://www.cs.ru.nl/~hooman/DES/liu-layland.pdf)

## Change the budget and try to break the explanation

Here are the results of changing only B’s execution cost in the fixture. The finish columns follow B1. The miss columns count all twelve jobs admitted across both tasks. Keeping the two measurements side by side exposes an easy mistake in interpreting a single-job visualization.

| B cost | B1 finish, RM | B1 finish, EDF | Misses, RM | Misses, EDF |
| ---: | ---: | ---: | ---: | ---: |
| 2 | 4 | 4 | 0 | 0 |
| 3 | 5 | 5 | 0 | 0 |
| 4 | 8 | 6 | 1 | 0 |
| 5 | 9 | 7 | 5 | 6 |

With cost three, B1 finishes exactly when A2 arrives. The newly released A2 can take the CPU without preempting anything. Increasing the budget from three to four moves the RM finish from five to eight. One extra tick of demand exposed two ticks of interference. There is a second lesson in the cost-three row. Its utilization is 29/35, just above the two-task sufficient RM bound, yet both schedulers meet every deadline in the trace. An admission system that automatically rejected every workload above that bound would discard this one.

Cost five breaks a more tempting inference. EDF completes B1 at seven, exactly on its deadline, but six jobs miss later in the run. The tasks now demand 39 ticks per 35 and even an ideal processor cannot keep up indefinitely. At this load the experiment also records more late jobs under EDF than under RM. The classical feasibility result concerns meeting *all* deadlines when a feasible schedule exists. It supplies no promise about the number of late jobs in this overloaded trace. To reproduce the row, raise B’s cost to five, then inspect the rest of the schedule after B1 finishes.

## What makes the trace reproducible

The scheduler constructs a calendar of releases and deadlines, then advances directly to the next relevant instant. At each such instant it accounts for the service just consumed and records completion before checking deadlines at the same time. This ordering matters in the cost-five EDF run. Charging B1 a miss when it finishes at seven would make the boundary row wrong even if the coloured timeline looked right. Ready jobs are compared by dispatch rank and ties are resolved by release time, task ID and job sequence. [Event ordering](../../packages/scheduler-core/src/simulate.ts#L111-L135) · [Tie rule](../../packages/scheduler-core/src/simulate.ts#L12-L16)

The shared engine changes its ranking key when the policy changes. This excerpt is the actual selection of the base rank. The following ready-set scan chooses the lowest rank among eligible jobs. Both views use the same release calendar and execution accounting. [Scheduling policy and ready-set scan](../../packages/scheduler-core/src/simulate.ts#L66-L87)

```ts
  const base = (j: Work) =>
    s.policy === "FP"
      ? j.task.priority
      : s.policy === "RM"
        ? j.task.T
        : j.deadline;
```

A useful check is to add up the lengths of B1’s CPU segments by job ID and sequence number. They must total four under either policy, including when its execution is split. Another is to count completed jobs whose finish is strictly greater than their deadline. That count must equal the recorded misses. The native suite checks this accounting and pins the B1 results directly. A separate Python oracle selects a ready job one tick at a time. Running the producer tests for this edition passed ten Node tests and compared 1,155 scenarios against the independent oracle. The oracle covers independent jobs and supports fixed priorities, RM and EDF. Its coverage does not extend to mutex protocols.[^scope] [Crossover regression](../../tests/core.test.mjs#L15-L23) · [Service accounting](../../tests/core.test.mjs#L129-L152) · [Tick oracle](../../tests/oracle.py#L49-L67)

## Reproduce the observation

Start at the pinned Chronos producer commit `5b313d99abfd44ea814d183ce1022f9b2d7c54a3` with Node 24 and Python 3. From its repository root, the first command runs the unit suite and oracle. The second runs the RM baseline. The third feeds the same JSON fixture to the same executable with only its policy changed. Read the `jobs` entry for task B, sequence 1, then compare the top-level `misses`. [CLI reader and JSON result](../../cli/run.mjs#L13-L30)

```sh
npm test
node cli/run.mjs fixtures/crossover.json
node -e 'const fs=require("node:fs"); const s=JSON.parse(fs.readFileSync("fixtures/crossover.json","utf8")); s.policy="EDF"; process.stdout.write(JSON.stringify(s))' | node cli/run.mjs
```

The rerun used Node 24.22.3 and Python 3.12.16 on Debian 13, Linux x86-64. The host executes the program. The ticks in the figure come from the simulated CPU’s clock. A comparison with a particular microcontroller would also need execution-time measurements on that target, release and interrupt timing, scheduler overhead and a way to align observed jobs with this abstract trace.

## What I would change

The lab currently makes B1 easy to follow. I would put its deadline margin beside a second counter for late jobs across the whole run. The cost-five row is the acceptance test for that change. A reader should be able to see “B1 finishes on time” and “six jobs miss” together, then jump to the first later failure. That would make the scope of the observation visible at the moment the reader draws a conclusion.

For an engineering decision, ask which releases compete, what priority each ready job carries at that instant and how much service each still needs. At tick five those three questions are enough to explain why an unchanged processor can miss a deadline under one rule and meet it under another.

[^scope]: The tick oracle uses an independent dispatch loop. Agreement across the tested scenarios checks the event engine; it does not extend the oracle to workloads involving locks.

## Sources and further reading

- The fixed-priority sufficient bound and the EDF feasibility result depend on the independent periodic task model. [Liu and Layland, Scheduling Algorithms for Multiprogramming in a Hard-Real-Time Environment (1973)](https://www.cs.ru.nl/~hooman/DES/liu-layland.pdf)
- Bibliographic record for response-time analysis. The article works through the interference arithmetic for this fixture. [Joseph and Pandya, Finding Response Times in a Real-Time System (1986) · publication record](https://api.crossref.org/works/10.1093/comjnl/29.5.390)
