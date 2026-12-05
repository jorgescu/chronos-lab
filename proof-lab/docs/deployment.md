# Static release

The project CI uses a fresh Linux runner with read-only repository permissions. A passing run uploads index.html, evidence.json, SHA256SUMS and two actual Chromium screenshots. Public deployment is a separate promotion using the portfolio's existing GitHub Pages pipeline.

Download a passing main artifact, inspect its sourceCommit and runId, verify SHA256SUMS and rebuild using the matching checkout. Compare bytes. Update the pinned release under brand/proof-lab in the public portfolio with the two payloads, checksum file and previews. brand/formal.py validates the content at install time. It adds links after the existing portfolio identity transforms. Check the public lab, evidence and entry points after deployment. Revert a promotion with a new commit pointing to a previous complete release.

Static hosting needs no account, service key or online theorem server. A live prover would need isolation for untrusted code and compute limits or a separately audited client compiler. Neither is necessary for inspecting the published run. CI timing decisions never trigger a production scheduler replacement.
