import {readFileSync} from "node:fs";
import {performance} from "node:perf_hooks";
import {simulate} from "../packages/scheduler-core/src/simulate.ts";
const cfg = JSON.parse(readFileSync(0,"utf8"));
const source = JSON.parse(readFileSync("fixtures/crossover.json"));
const crossover = ["RM","EDF"].map(policy => {
  const result = simulate({...source,policy});
  const firstB = result.jobs.find(job => job.id === "B");
  return {policy, firstBFinish:firstB.finish, misses:result.misses};
});
const s = {version:1,unit:"ticks",horizon:cfg.horizon,policy:"EDF",
  tasks:Array.from({length:cfg.tasks},(_,i)=>({id:"T"+i,T:1000,C:110,D:1000,offset:i,priority:i}))};
for(let i=0;i<cfg.warmup;i++)simulate(s);
const measurements=[];
let counts;
for(let i=0;i<cfg.blocks;i++) {
 const start=performance.now();const result=simulate(s);
 measurements.push(performance.now()-start);
 counts={jobs:result.jobs.length,events:result.events.length};
}
console.log(JSON.stringify({version:process.version,crossover,counts,measurements}));
