# Run the scheduling workbench

From the repository root, with Node 24 and npm, build a self-contained HTML file.

```sh
npm ci
npm run typecheck
node scripts/build.mjs dist/Chronos_Lab.html
```

Open the generated `dist/Chronos_Lab.html` in your browser. The file embeds the worker and the framework license notices. Choose **Deadline crossover**, select **RM**, then **EDF**. Observe B#1's finish move from 8 to 6 against deadline 7. In **Expert**, inspect the response-time iteration. Change the cost of B from four to five and run the scenario again. Compare the first B job with the count of missed deadlines across the run.

Use **Share scenario** to bookmark the workload and replay position. The fragment encodes the input. Sharing across devices requires a copy of the same app at a reachable URL. **Export trace** saves the full run. Importing it recomputes the trace from the input. The event table and timeline work with a keyboard.

For a machine-readable trace, run the CLI on one of the checked-in fixtures. The result lists jobs, events, CPU segments and analysis.

```sh
node cli/run.mjs fixtures/crossover.json
node cli/run.mjs fixtures/blocking.json
```

[Back to Chronos](../README.md) · [Fixture model](model.md) · [Why B#1 misses under RM](case-studies/chrono-response-times.md)
