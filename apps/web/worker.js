import { simulate } from "../../packages/scheduler-core/src/simulate.ts";
import { analyze } from "../../packages/scheduler-core/src/analysis.ts";
import { validate } from "../../packages/scheduler-core/src/validate.ts";
self.onmessage = ({ data }) => {
  try {
    const scenario = validate(data);
    const policies = [
      ...new Set([
        scenario.policy,
        "EDF",
        scenario.policy === "EDF" ? "RM" : scenario.policy,
      ]),
    ];
    const results = {};
    for (const policy of policies) {
      const s = { ...scenario, policy };
      results[policy] = { ...simulate(s), analysis: analyze(s) };
    }
    self.postMessage({ results });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
