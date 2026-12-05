# A preemption lost in a single jump

The negative candidate charges the current budget to completion even if an earlier-ranked job arrives during service. The tester scans the same scenarios as the positive check and retains a shortest divergent drain among them, with stable enumeration order for ties.

| Rank | Job | Release | Budget | Absolute deadline |
|---|---|---:|---:|---:|
| 0 | A#1 | 1 | 1 | 2 |
| 1 | B#1 | 0 | 2 | 1 |

At time 1 the tick owner is A, the mutant owner B. After two ticks the ranked remaining budgets are [0,1] versus [1,0]. The ownership sequences are B A B and B B A. Both consume three units. A misses its deadline only under the mutant. B misses under both.

Lean checks the unequal two-tick states by reduction in `skip_release_fails`. The JS mutant executes the bad block and discovers the divergence against Chronos. This links a concrete refutation to a sample, without proving the JS implementation or global minimality. See the Counterexample view or run the full comparison.
