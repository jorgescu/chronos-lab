# Reproduce the scheduling study

With Git, Node 24 and Python 3, run these commands from the root of the documentation checkout.

```sh
git worktree add --detach ../chronos-producer 5b313d99abfd44ea814d183ce1022f9b2d7c54a3
python3 docs/case-studies/chronos-evidence/reproduce.py ../chronos-producer ../chronos-results
(cd ../chronos-producer && npm test)
```

The two generated files are chronos-traces.json and chronos.svg. Compare them with this directory. The figures and tables use logical ticks. The verification receipt identifies the runner and the independent oracle coverage.
