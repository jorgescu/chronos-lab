export const version = '1.0.0';
interface Row { time:number; event:string; taskId:string; seq:number; reason:string }
interface Run { policy:string; misses:number; job:{deadline:number;finish:number}; events:Row[] }
const kinds = ['release','dispatch','preempt','deadline_missed','resume','finish','deadline_met'] as const;
export type Kind = typeof kinds[number];
function known(value:string): value is Kind { return kinds.some(k => k === value); }
export function adapt(run:Run) {
  const events = run.events.map((row,index) => {
    if (!known(row.event) || row.taskId !== 'B' || row.seq !== 1) throw Error('Unexpected crossover event');
    return { id:'e'+index, source_id:'chronos' as const, type:row.event,
      clock:{domain:'scheduler' as const,tick:row.time}, status:row.event==='deadline_missed'?'violated' as const:'observed' as const,
      evidence_ref:index, label:row.reason };
  });
  return {events,summary:{policy:run.policy,deadline:run.job.deadline,finish:run.job.finish,misses:run.misses}};
}
