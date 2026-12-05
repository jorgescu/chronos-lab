# Finite service semantics

A state S is a finite ordered list of pairs (release, remaining) in ℕ². Position is identity. Previous positions outrank later ones. At t choose the least i with rᵢ ≤ t and bᵢ > 0. The owner is an Option Nat, so there is at most one index. Charge one unit to that job, or let the tick pass idle. Subtraction in ℕ truncates at zero. Time and service have no machine-word overflow.

## Which events matter?

For h > 0, take the minimum of h, the selected remaining budget and rⱼ − t for future jobs ranked ahead of the selected job. In idle time take h and all future releases. Even a future zero-budget entry can cause an extra harmless stop. Lower-ranked arrivals and deadline alarms cannot change service inside this interval. A deadline is observed by querying the state at that time. Clock advance is strictly positive and bounded by h.

## Derivation

1. **span_bounds** proves positive bounded progress. **zero_service** gives the base state.
2. **extend_slice** inducts over ordered jobs. For k strictly inside the span, higher-ranked future jobs remain future, finished jobs remain finished and the chosen job still has budget. One more unit of service equals charging k+1 directly.
3. **ticks_add** composes adjacent time intervals. **block_exact** uses it to collapse any n ≤ span, including the endpoint.
4. **fuel_exact** inducts on a recursion budget, allowing t, h and S to change. The remaining duration fits because a nonempty jump consumes at least one tick. **prefix_equivalence** chooses fuel h, yielding identical vectors for every start and duration, including zero.
5. **dispatch_trace** gives equality of owner functions at all prefix lengths. **deadline_agreement** gives the same positive-budget predicate at d from time zero. An invalid index returns false by convention. Interpreting it as a miss requires a valid job released before d.
6. **unit_charge** and **budget_balance** show that final demand plus occupied ticks equals initial demand. Idle time contributes zero. **skip_release_fails** refutes a particular unguarded block.

The public theorems have no positivity or schedulability premise on the input list. Eligibility, unique position, discrete time and fixed rank are built into the functions. The internal lemmas carry the span and fuel hypotheses. A shared observer cannot prove that the observer expresses the intended requirement.

## Reverse replay

**suffix_law** generalizes to every initial accumulator. After processing xs the output is the reference reversal followed by the original suffix. Associativity handles the inductive step. **replay_order** sets the suffix to empty. No uniqueness or sorting premise is needed.
