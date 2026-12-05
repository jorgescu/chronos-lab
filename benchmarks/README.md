# Empirical checks

Compare the independent tick oracle against the scheduler, then measure one EDF workload in a warm Node process. The crossover has A=(5,2) and B=(7,4). At tick 5 RM preempts B for A; EDF lets B complete before its deadline at tick 7.

From a clean checkout, use the toolchain in the existing CI workflow. Use a new output file for every invocation. The fixture records the default seed and repetition counts.

```sh
python benchmarks/run.py --out measurements.json
```

The JSON contains source revision, workload and fixture digests, raw observations, host timing samples where measured, environment and UTC start. Synthetic inputs are privately supplied or generated for the project. The run makes no distribution grant.
