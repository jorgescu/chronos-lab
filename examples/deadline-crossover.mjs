import { readFileSync } from "node:fs";
import { simulate } from "../packages/scheduler-core/src/simulate.ts";

const fixture = new URL("../fixtures/crossover.json", import.meta.url);
const workload = JSON.parse(readFileSync(fixture, "utf8"));

for (const policy of ["RM", "EDF"]) {
  const result = simulate({ ...workload, policy });
  const firstB = result.jobs.find((job) => job.id === "B" && job.seq === 1);
  console.log(
    `${policy}: B#1 deadline=${firstB.deadline}, finish=${firstB.finish}, total misses=${result.misses}`,
  );
}
