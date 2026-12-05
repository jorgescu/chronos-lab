# Perception Lab

**Making Computation Perceptible** · [Open the lab](https://jorgescu.github.io/instruments/perception-lab/) · [Open the Chronos workbench](https://jorgescu.github.io/instruments/chronos-perception/)

Why does B miss its deadline at tick 7? Press **Previous for job** to see the interruption at tick 5. Switch to EDF and inspect the same job's finish. Change B's execution budget to test the explanation.

Inspectable UI is a design system for observable computation. It provides immutable event recordings, checkpointed scheduling state, playback, sonic mappings and accessible DOM controls. The lab uses the scheduler from this checkout. Chronos mounts the same inspector on its existing replay cursor.

| Station | Intervention | Evidence |
|---|---|---|
| Time | Change B's execution budget and compare the two policies | Live Chronos deadline crossover |
| Scheduling | Switch between RM and EDF under overload | Live simulation through the last completion |
| Flow | Change offer interval, service time and capacity. Try Journal | Executable bounded FIFO and seven Faultline Queue recordings |
| Contention | Change inheritance, acquisition order or permit count | Chronos single mutex and two illustrative interleavings |
| Agents | Follow a recorded parent from denial to proposal | Four public Agent Trace Lab fixtures, seed 12 |
| Space | Change path offset or inspect Assembly | Computed square intersections and nine Geometry Lab pair checks |
| Sound | Change pitch, channels and contour. Compare Cavity meshes | Web Audio output, bus samples and stereo WAV export |
| Compare | Switch representation and time an identification task | Same trace and position across modes. Science replays a recorded workflow |

## Run from the repository root

Use Node 24, npm and Python 3.12. The build and browser tests use the repository lockfile.

```sh
npm ci
npm run build -- dist/chronos.html
node inspectable-ui/build.mjs
python3 -m http.server --directory dist 8000
```

Open [Perception Lab locally](http://localhost:8000/perception.html) or [Chronos locally](http://localhost:8000/chronos.html). Either HTML file works on its own offline in a compatible browser. The contextual inspector opens below **Execution timeline** in Chronos. Sound starts off.

## Technical guide

- [Architecture](docs/ARCHITECTURE.md), [event contract](docs/EVENT_SCHEMA.md), [integration and release](docs/INTEGRATION_GUIDE.md)
- [Discovery and Bencho adoption](docs/DISCOVERY.md), [third-party notices](THIRD_PARTY_NOTICES.md)
- [Tokens](docs/DESIGN_TOKENS.md), [motion](docs/SEMANTIC_MOTION.md), [sonification](docs/SONIFICATION.md), [accessibility](docs/ACCESSIBILITY.md)
- [Verification](docs/VERIFICATION.md), [benchmarks](docs/BENCHMARKS.md), [research and capture](docs/RESEARCH_QUESTIONS.md)
