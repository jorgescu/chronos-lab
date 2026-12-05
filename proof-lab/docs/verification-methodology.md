# Verification protocol

Run engine/run.py on a clean checkout. It checks the original oracle file hashes and scans maintained Lean sources for unfinished proofs and hazardous constructs. A reference digest file fixes the text of the observation and baseline functions.

1. Compile Model.lean in a fresh CI workspace with warnings as errors. No imported project packages.
2. Generate Audit.lean with a typed example for each independent contract in engine/contracts.json. The expression on the right must inhabit the fixed type. Print the transitive axioms of every named model declaration and reject missing entries or unapproved dependencies.
3. Run engine/Inspect.lean over the imported environment. Traverse constant references in types and values including theorem bodies, folding local generated names into their parent. This view omits external constants. Read the separate axiom report for logical dependencies.
4. Generate C, link the executable and compare both Lean implementations with the recorded expected output stream. The scheduler corpus covers three crossover policies, 972 two-task boundary cases plus 120 seeded jitter workloads and nine Liu & Layland configurations. A separate corpus compares list transformations at lengths 0 through 127.
5. Require a refuted mutation and full output equality on every timing input. Retain all timings, including increases. Validate and build. CI tests rejected evidence and browser interactions before publishing an artifact.

Errors exit nonzero. Unfinished proofs produce no releasable record. A development failure is visible in CI, never reclassified as a proved theorem. Artifacts from previous releases keep their own revision. The scanner and file inventory are guardrails for this maintained source format. They are not a verifier for arbitrary Lean submitted by strangers.
