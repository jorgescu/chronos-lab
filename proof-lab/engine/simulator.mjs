// Browser experiments and CI share this projection. Only rank order is passed to Lean.
export function expand(s) {
  const jobs = [];
  for (const {id,T,C,D,offset,priority,jitter=[0]} of s.tasks)
    for (let i=0,n=offset;n<s.horizon;n+=T,i++) {
      const d=n+D, r=n+jitter[i%jitter.length];
      jobs.push({id,seq:i+1,key:id+'#'+(i+1),r,d,C,n,
        rank:s.policy==='RM'?T:s.policy==='EDF'?d:priority});
    }
  return jobs.sort((a,b)=>a.rank-b.rank||a.r-b.r||
    (a.id<b.id?-1:a.id>b.id?1:0)||a.seq-b.seq);
}

export function replay(js, mode) {
  let t=0;
  const slices=[], remaining=js.map(j=>j.C);
  while(remaining.some(Boolean)) {
    const i=js.findIndex((j,i)=>remaining[i] && j.r<=t);
    let n = i<0 ? Infinity : remaining[i];
    if(mode==='ticks') n=1;
    else if(i<0 || mode!=='mutant') {
      for(let k=0;k<(i<0?js.length:i);k++)
        if(js[k].r>t) n=Math.min(n,js[k].r-t);
    }
    if(!Number.isSafeInteger(n)||n<1||t+n>10000) throw Error('outside replay bounds');
    slices.push({t,n,i});
    if(i>=0) remaining[i]-=n;
    t+=n;
  }
  return {end:t,slices,cpu:slices.flatMap(x=>Array(x.n).fill(x.i))};
}

export function divergence(a,b) {
  for(let t=0;t<Math.max(a.length,b.length);t++)
    if(a[t]!==b[t])return t;
  return null;
}

export function reverseBoth(xs) {
  const slow=xs.reduceRight((acc,x)=>[...acc,x],[]);
  const fast=[]; for (let i=xs.length-1;i>=0;i--)fast.push(xs[i]);
  return [slow,fast];
}
