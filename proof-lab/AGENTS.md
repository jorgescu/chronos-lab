# Working on Proof Lab

Before changing algorithms, name the observable, the time and arithmetic model, and the behavior outside scope. Inspect engine/contracts.json and the frozen reference digests. Never relax these to make a candidate pass. A specification revision requires a justified change and fresh comparison.

Update affected proofs and search for boundary counterexamples. Run the native workflow, original scheduler tests, negative tests and browser checks described in docs/reproducibility.md. Regenerate evidence. Inspect the transitive axioms and rejected timing families. Preserve preexisting Chronos, Perception and Scootch workflows including any local instruction for sc. Keep this project isolated from the standalone scheduler build.

Release only a passing revision. Keep each status scoped to its evidence. A passing sample never licenses a production correctness claim. Do not expose credentials, private data or real device logs. Use Jorge in public content.
