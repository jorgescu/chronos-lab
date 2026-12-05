# Reproduce a run

Use Git, Node 24, Python 3.11+, [elan](https://lean-lang.org/install/) with lean and leanc on PATH, and a Linux x86-64 development environment. The toolchain pin is Lean 4.18.0. No npm install or Mathlib cache is required. In a fresh directory run

```sh
git clone https://github.com/jorgescu/chronos-lab.git
cd chronos-lab
git worktree add --detach ../chronos-pin 5646a261fcea7a3c62d281c645435e4be5947600
(cd ../chronos-pin && npm test)
cd proof-lab
elan toolchain install leanprover/lean4:v4.18.0
python3 engine/run.py ../../chronos-pin
python3 engine/negative.py
(cd dist && sha256sum -c SHA256SUMS)
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Visit http://127.0.0.1:8000. To reproduce a published revision, the evidence.json file beside the HTML identifies the exact sourceCommit. Check it out before running the build. The same input and output digests should result. Times, compiler products and machine metadata can differ.

## Inspect and test independently

```sh
lean formal/Model.lean
(cd build && LEAN_PATH=. lean Audit.lean)
printf '0,2,1,1,0,2\n' | build/native
python3 -m venv .venv
. .venv/bin/activate
pip install playwright==1.56.0
python -m playwright install chromium
SHOT=1 python web/smoke.py
```

The sample driver call returns 1,0,1. Index 1 owns the CPU after two ticks. Schedule inputs are 0,elapsed,release,budget,..., list inputs are 1,id,... . The executable reads trusted generated rows only.

To rebuild the presentation offline from a trusted matching record, run `python3 engine/run.py --build /path/to/evidence.json`. This validates the record and semantic source hashes without rechecking Lean. It refuses stale inputs. Keep the original artifact and verify SHA256SUMS before comparing a rebuild.
