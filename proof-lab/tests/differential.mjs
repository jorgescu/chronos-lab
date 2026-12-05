import {expand,replay,reverseBoth,divergence} from '../engine/simulator.mjs';
import {strict as assert} from 'node:assert';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync} from 'node:fs';
const root=resolve(process.argv[2]);
const {simulate}=await import(pathToFileURL(root+'/packages/scheduler-core/src/simulate.ts'));
const base=JSON.parse(readFileSync(root+'/fixtures/crossover.json'));
const requests=[],answers=[],saved={};
let cases=0, jobs=0, mutantFailures=0, witness, seed=3301;
const rand=n=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return Math.floor(n*seed/2**32);
};
function compare(s,label) {
  const js=expand(s),a=replay(js,'ticks'),b=replay(js,'events'),c=simulate(s);
  const idx=j=>js.findIndex(x=>x.id===j.id&&x.seq===j.seq);
  const cpu=c.segments.flatMap(j=>Array(j.end-j.start).fill(idx(j)));
  assert.deepEqual(a.cpu,cpu);
  assert.deepEqual(b.cpu,cpu);
  assert.equal(a.end,c.end);
  assert.equal(js.length,c.jobs.length);
  const left=js.map(j=>j.C);
  let preempts=0,misses=0;
  for(let t=0;t<=c.end;t++) {
    const i=cpu[t]??-1,prev=cpu[t-1];
    requests.push([0,t,...js.flatMap(j=>[j.r,j.C])].join(','));
    answers.push([i<0?js.length:i,...left].join(','));
    if(prev>=0 && prev!==i && left[prev])preempts++;
    if(i>=0)left[i]--;
  }
  assert.equal(preempts,c.preemptions);
  for(const j of c.jobs) {
    const i=idx(j),m=js[i];
    const finish=cpu.lastIndexOf(i)+1;
    assert.deepEqual([m.n,m.r,m.d,m.C,cpu.indexOf(i),finish,left[i]],
      [j.nominal,j.release,j.deadline,j.executed,j.start,j.finish,0]);
    const late=finish>m.d;
    if(late) misses++;
    const deadline=c.events.filter(e=>e.taskId===m.id&&e.seq===m.seq&&e.event.startsWith('deadline_'));
    assert.deepEqual(deadline.map(e=>[e.time,e.event]),m.d<=c.end?
      [[m.d,late?'deadline_missed':'deadline_met']]:[]);
  }
  assert.equal(misses,c.misses);
  assert.equal(cpu.filter(i=>i>=0).length,c.busy);
  const snapshot=()=>({scenario:s,cpu,events:c.events.map(e=>[e.time,e.event,e.taskId+'#'+e.seq])});
  if(label)saved[label]=snapshot();
  const bad=replay(js,'mutant').cpu;
  const t=divergence(cpu,bad);
  if(t!==null) {
    mutantFailures++;
    if(!witness||a.end<witness.cpu.length) witness={...snapshot(),bad,t};
  }
  jobs+=js.length;
  cases++;
}
const policies=['RM','EDF','FP'];
for(const policy of policies) compare({...base,policy},policy);
const task=(id,offset,C,D)=>({id,offset,C,D,T:id==='A'?6:8,priority:id==='A'?0:1});
for(const policy of policies)
 for(let r=0;r<3;r++)for(let s=0;s<3;s++)
  for(let u=1;u<=2;u++)for(let v=1;v<=2;v++)
   for(let d=1;d<=3;d++)for(let e=1;e<=3;e++)
    compare({...base,name:'Boundary pair',horizon:3,policy,tasks:[task('A',r,u,d),task('B',s,v,e)]});
for(let i=0;i<120;i++){
  const tasks=Array.from({length:1+rand(4)},(_,k)=>{
    const T=3+rand(7),D=1+rand(11);
    return {id:'DCBA'[k],offset:rand(6),C:1+rand(5),T,D,
      priority:rand(3),jitter:[rand(Math.min(T,D)),rand(Math.min(T,D))]};
  });
  compare({...base,tasks,horizon:3+rand(15),policy:policies[i%3]});
}
// Paper Lab's Liu & Layland task family. Reverse priority is FP, B first.
for(const policy of policies)for(let k=1;k<=3;k++){
  const tasks=[{id:'A',T:2,D:2,C:1,offset:0,priority:1},
               {id:'B',T:5,D:5,C:k,offset:0,priority:0}];
  const s={...base,name:'Liu & Layland',tasks,policy,horizon:10};
  const late=simulate(s).misses>0;
  assert.equal(late,policy==='FP'?k>=2:k===3);
  compare(s,'LL'+policy+k);
}
assert.ok(witness);
assert.deepEqual(expand(witness.scenario).map(j=>[j.r,j.C]),[[1,1],[0,2]]);
const prefixes=requests.length;
for(let n=0;n<128;n++){
  const xs=Array.from({length:n},()=>rand(100));
  const [a,b]=reverseBoth(xs), expected=xs.toReversed();
  assert.deepEqual(a,expected);
  assert.deepEqual(b,expected);
  requests.push([1,...xs].join(','));
  answers.push([n,...expected].join(','));
}
writeFileSync('build/input',requests.join('\n')+'\n');
writeFileSync('build/output',answers.join('\n')+'\n');
writeFileSync('build/oracle.json', JSON.stringify({cases,jobs,prefixes,lists:128,mutantFailures,saved,witness}));
console.log({cases,jobs,prefixes,mutantFailures,first:witness.t});
