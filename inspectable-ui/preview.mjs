import { schedule } from "./lab/models.js";
const runs = Object.fromEntries(
  ["plain", "inherit"].map((p) => {
    const { result } = schedule("FP", p);
    const { deadline, finish, blockedFor } = result.jobs.find(
      (j) => j.id === "H",
    );
    return [
      p,
      {
        segments: result.segments,
        deadline,
        finish,
        blockedFor,
        end: result.end,
      },
    ];
  }),
);
console.log(JSON.stringify(runs));
