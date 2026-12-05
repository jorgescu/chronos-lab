
const $=id=>document.getElementById(id);
const {e,graph}=JSON.parse($('artifact').textContent);
const {testing:test,formal:f,benchmark:b}=e;
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const git='https://github.com/';
const source=e.sourceCommit?git+e.sourceRepo+'/tree/'+e.sourceCommit+'/'+e.sourcePath:'';
const link=(label,k,cls='link')=>`<button class="${cls}" data-proof="${k}">${label}</button>`;
const go=(title,i)=>`<button data-view="${i}">${title} →</button>`;
const tag=(label,c='good')=>`<span class="tag ${c}">${label}</span>`;
const fmt=n=>n.toLocaleString('en-US');
const code=k=>`<pre>${esc(graph[k].code).replace(/\b(theorem|def|by|if|else|induction|exact|rw|simp|have|omega|funext)\b/g,'<span class="pink">$1</span>')}</pre>`;
function table(head,rows){
 return '<div class="scroll"><table><thead><tr>'+head.map(v=>'<th>'+esc(v)+'</th>').join('')+
 '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
const select=(id,entries,sel)=>`<select id="${id}">${entries.map(([k,name])=>`<option value="${k}" ${k==sel?'selected':''}>${name}</option>`).join('')}</select>`;
const views=['Trace','Semantic diff','Proof graph','Counterexample','Benchmarks','Decisions','Atlas'];
let view=0,cpu=true,policy='RM',budget=4,at=5,zoom=true,size=2,family=0,
 proof='prefix_equivalence',concept=0,values=[4,2,9,1,8,6],timer=null,redraw;
const mainProof=()=>cpu?'prefix_equivalence':'replay_order';
const title=(h,extra='')=>`<div class="splitline title"><h2>${h}</h2>${extra}</div>`;
const panel=$('panel');
$('revision').textContent=e.sourceCommit?'CI / '+e.sourceCommit.slice(0,7)+' ↗':'Local run';
if(source)$('revision').href=git+e.sourceRepo+'/actions/runs/'+e.runId;
$('origin').innerHTML=`<div class="row">
${source?`<a href="${source}">Checked source ↗</a><a href="${$('revision').href}">CI run ↗</a>`:''}
<a href="${git}jorgescu/chronos-lab/tree/${e.chronosCommit}">Pinned Chronos ↗</a>
<a href="https://aqueduct.verina.io/">Method · Aqueduct ↗</a>
<a id="download" download="evidence.json">Download evidence ↓</a></div>
<p class="mono small">${esc(f.version)}<br>Evidence SHA-256 · ${e.sha256}</p>
<p>This is a frozen run. Controls execute small JavaScript models. Lean, Chronos and the native timer ran during the build. There is no online prover or model service. Run <code>python3 engine/run.py /path/to/pinned/chronos</code> to regenerate the record.</p>
<details><summary>Transitive axioms from Lean</summary><pre>${esc(f.raw)}</pre></details>`;
$('download').href=URL.createObjectURL(new Blob([JSON.stringify(e)],{type:'application/json'}));
function stop(){clearInterval(timer);timer=null;if($('play'))$('play').textContent='Play';}
function scrub(total,draw){
 $('controls').innerHTML=`<button id="play">Play</button><output id="time"></output>
 <input type="range" min="0" max="${total}" aria-label="Replay position" id="seek">
 <button id="back" aria-label="Previous step">←</button><button id="next" aria-label="Next step">→</button>`;
 function seek(t){
  at=Math.max(0,Math.min(total,t));
  $('seek').value=at;
  $('time').textContent=at+' / '+total;
  draw(at);
  if(at===total)stop();
 }
 $('seek').oninput=ev=>{stop();seek(+ev.target.value);};
 $('back').onclick=()=>{stop();seek(at-1);};
 $('next').onclick=()=>{stop();seek(at+1);};
 $('play').disabled=!total;
 $('play').onclick=()=>{
  if(timer)return stop();
  if(at===total)seek(0);
  $('play').textContent='Pause';
  timer=setInterval(()=>seek(at+1),600);
 };
 seek(at);
 redraw=()=>draw(at);
 return seek;
}
const color=j=>j?.id==='A'?'#e04b85':j?'#939ed0':'#47474e';
const txt=(x,y,v,opt='')=>`<text x="${x}" y="${y}" ${opt}>${esc(v)}</text>`;
function trace(broken){
 const paper=$('case').value==='paper';
 const sample=broken?test.witness:test.saved[paper?'LL'+policy+budget:policy];
 const s=structuredClone(sample.scenario);
 if(!broken)s.tasks[1].C=budget;
 const js=expand(s),a=replay(js,'ticks'),target=replay(js,broken?'mutant':'events');
 const saved=paper||broken||budget===4;
 if(saved && (divergence(a.cpu,sample.cpu)!==null || (broken&&divergence(target.cpu,sample.bad)!==null)))
   throw Error('Recorded trace differs from replay');
 const end=Math.max(a.end,target.end),diff=divergence(a.cpu,target.cpu);
 const name=i=>i===undefined?'End':js[i]?.key??'Idle';
 const picker=`<div class="row"><div class="switch" aria-label="Scheduling policy">${['RM','EDF','FP'].map(k=>`<button data-policy="${k}" aria-pressed="${policy===k}">${k}</button>`).join('')}</div>
 <label style="flex-direction:row;align-items:center">B budget ${select('budget',Array.from({length:paper?3:8},(_,i)=>[i+1,i+1]),budget)}</label></div>`;
 panel.innerHTML= title(broken?'What if we ignore an arrival?':paper?'Which job misses first?':'One CPU, two clocks',broken?link('Inspect the refutation ↗','skip_release_fails'):picker)+
 `<div class="surface">
 <div class="splitline"><div class="row legend"><span class="pink">Task A</span><span class="blue">Task B</span></div>
 ${diff===null?tag('=  Ownership matches'):tag('≠  First split at t = '+diff,'warn')}</div>
 <svg id="tape" class="timeline" role="img" aria-label="Paired CPU ownership lanes. Detailed trace below."></svg>
 <div class="controls" id="controls"></div>
 <div class="splitline note"><strong id="state"></strong>${broken?tag('REJECTED','warn'):'<button id="zoom" class="link">'+(zoom?'Show entire trace':'Inspect interval')+'</button>'}</div>
 <p class="small" id="detail"></p>
 <p class="small" id="outcome"></p>
 </div>
 <div class="splitline"><p class="small">${saved?'Live JS · recorded Chronos baseline':'Edited workload · live JS only'} &nbsp; / &nbsp; ${a.end} ticks → ${target.slices.length} ${broken?'mutant':'adaptive'} steps</p>
 ${link(broken?'skip_release_fails ↗':'dispatch_trace ↗',broken?'skip_release_fails':'dispatch_trace')}</div>
 ${broken?'<p>B needs two ticks. At tick 1, A arrives with a shorter period. The mutant continues B. A now finishes at 3, past its deadline of 2. Total service is unchanged, so a totals-only test would miss this error.</p>':''}
 ${paper&&!broken?'<p>Periods 2 and 5. FP gives B priority over A. Compare the finite run with the <a href="https://jorgescu.github.io/instruments/paper-lab/">Liu &amp; Layland study in Paper Lab ↗</a>.</p>':''}
 <details><summary>Workload, deadlines &amp; complete trace</summary>
 <p>${s.policy} · Admit before ${s.horizon}, then drain. Columns use integer ticks. Execution at t consumes [t, t+1). A finish at the deadline is on time.</p>
 ${table(['Task','Period','Budget','Deadline Δ','Offset','FP rank'],s.tasks.map(j=>[j.id,j.T,j.C,j.D,j.offset,j.priority]))}
 <p>Jobs in dispatch order</p>
 ${table(['Job','Release','Due','Tick finish','Other finish'],js.map((j,i)=>[j.key,j.r,j.d,a.cpu.lastIndexOf(i)+1,target.cpu.lastIndexOf(i)+1]))}
 <p>Aligned observations</p>${table(['Time','Tick','Other',saved?'Chronos events':'Scope'],
 Array.from({length:end+1},(_,t)=>[t,name(a.cpu[t]),name(target.cpu[t]),saved?events(t):'JS only']))}
 </details>`;
 const lateJobs=js.filter((j,i)=>a.cpu.lastIndexOf(i)+1>j.d).sort((x,y)=>x.d-y.d);
 const watched=js.findIndex(j=>j.key===(broken?'A#1':paper&&lateJobs.length?lateJobs[0].key:'B#1'));
 const j=js[watched];
 function result(trace){
   const done=trace.cpu.lastIndexOf(watched)+1;
   return tag('finish '+done+' · '+(done>j.d?'late':'on time'),done>j.d?'warn':'good');
 }
 $('outcome').innerHTML=(paper&&!broken?lateJobs.length+' missed · ':'')+j.key+' due at '+j.d+' &nbsp; / &nbsp; '+result(a)+(broken?' → '+result(target):'');
 function events(t){return sample.events.filter(x=>x[0]===t).map(x=>x[1].replaceAll('_',' ')+' '+x[2]).join(' · ');}
 if(!broken){
  $('zoom').onclick=()=>{zoom=!zoom;render()};
  $('budget').onchange=ev=>{budget=Number(ev.target.value);render()};
 }
 const tape=$('tape');
 let first,unit;
 const seek=scrub(end,t=>{
  const W=tape.clientWidth,H=206;
  const width=zoom?Math.min(W<570?7:14,end):end;
  first=Math.min(Math.floor(t/width)*width,end-width);
  const last=first+width;
  unit=(W-22)/width;
  const x=k=>11+(k-first)*unit;
  let drawing=txt(10,16,'01   TICK REFERENCE','class="axis"')+
    txt(W-10,16,'['+first+', '+last+')','text-anchor="end" class="axis"');
  for(const z of target.slices){
    const lo=Math.max(first,z.t),hi=Math.min(last,z.t+z.n);
    if(lo>=hi)continue;
    const center=x((lo+hi)/2);
    for(let k=lo;k<hi;k++){
      const same=a.cpu[k]===z.i,col=same?color(js[z.i]):'#ffc19d',u=x(k+.5);
      drawing+=`<path d="M${u} 64 C${u} 94 ${center} 88 ${center} 116" stroke="${col}" stroke-width="${same?1.6:3}" fill="none" opacity=".76"/>`;
    }
  }
  function lane(source,y){
   for(const {t:k,n,i} of source.slices){
    const left=x(Math.max(first,k)),right=x(Math.min(last,k+n)),w=right-left;
    if(w<=0)continue;
    drawing+=`<rect x="${left+1}" y="${y}" width="${Math.max(w-2,1)}" height="35" rx="3" fill="${color(js[i])}"><title>${name(i)} [${k}, ${k+n})</title></rect>`;
    if(w>=22)drawing+=txt((left+right)/2,y+22,w<42?js[i]?.id??'·':name(i),
      `text-anchor="middle" style="font-weight:700;fill:${i<0?'#eee':'#130e14'}"`);
   }
  }
  lane(a,29);lane(target,116);
  for(let k=first;k<=last;k++)if((k-first)%Math.ceil(25/unit)===0)
    drawing+=txt(x(k),171,k,'text-anchor="middle" class="axis"');
  drawing+=txt(10,198,broken?'02   IGNORE ARRIVALS':'02   ADAPTIVE JUMPS','class="axis"');
  drawing+=`<path d="M${x(t)} 24v132" stroke="#eadcd4" stroke-width="2"/><circle cx="${x(t)}" cy="90" r="5" fill="#141416" stroke="#f3ddd1" stroke-width="2"/>`;
  tape.setAttribute('viewBox','0 0 '+W+' '+H);
  tape.innerHTML=drawing;
  const i=a.cpu[t],j=target.cpu[t],slot=target.slices.find(z=>z.t<=t&&t<z.t+z.n);
  $('state').textContent='t '+t+'  ·  '+(i!==j?name(i)+' ≠ '+name(j):name(i))+
     (slot?'   /   ['+slot.t+', '+(slot.t+slot.n)+')':'');
  const left=i>=0?js[i].C-a.cpu.slice(0,t).filter(v=>v===i).length:0;
  const now=saved?events(t):js.filter(x=>x.r===t).map(x=>'release '+x.key).join(' · ');
  $('detail').textContent=(now||'No recorded event')+(left?'  /  '+name(i)+' needs '+left+' before service. Due at '+js[i].d+'.':'');
 });
 tape.onclick=ev=>{stop();seek(first+Math.floor((ev.clientX-tape.getBoundingClientRect().left-11)/unit))};
}


function listTrace(){
 panel.innerHTML=title('Read the newest event first',link('replay_order ↗','replay_order'))+`
 <div class="surface"><label>Event identifiers · up to 16 integers
 <input id="values" value="${values.join(' ')}" placeholder="Empty list"></label>
 <p class="small">Separate values with spaces. IDs may repeat. Step through the accumulator as each element moves to the front.</p>
 <div id="lists"></div><div id="controls" class="controls"></div></div>`;
 const chips=(xs,hot=-1)=>'<div class="listrow">'+(xs.map((x,i)=>`<span class="key ${i===hot?'hot':''}">${x}</span>`).join('')||'∅')+'</div>';
 function draw(){
   const [ref,cand]=reverseBoth(values);
   scrub(values.length,i=>{
     const acc=reverseBoth(values.slice(0,i))[1];
     $('lists').innerHTML='Remaining input'+chips(values.slice(i),0)+'Accumulator'+chips(acc,0)+
       'Reference output'+chips(ref)+tag(divergence(cand,ref)===null?'Both final outputs agree · JavaScript':'Divergence');
   });
 }
 $('values').oninput=ev=>{
   stop();
   const s=ev.target.value.trim();
   if(s&&!/^\d{1,5}(\s+\d{1,5}){0,15}$/.test(s)){
     $('lists').textContent='Enter at most 16 numbers from 0 to 99999.';
     $('controls').innerHTML='';redraw=null;return;
   }
   values=s?s.split(/\s+/).map(Number):[];at=0;draw();
 };
 draw();
}
function semantic(){
 const pair=cpu?[['ticks','Charge one tick', 'Scan past finished and future jobs. Charge the first ready job. Repeat, including idle ticks.'],
 ['jump','Jump to the next boundary','Stop at the query horizon, completion or an earlier-ranked release. When idle, wait for the first release.']]:
 [['unwind','Append on return','Each recursive return traverses the reversed tail to append one ID.'],
 ['collect','Prepend on descent','Keep the processed prefix in reverse order. Return it directly when input is exhausted.']];
 panel.innerHTML=title(cpu?'What can change between ticks?':'Which order survives the rewrite?')+
 `<div class="formula">${esc(f.contracts[mainProof()])}</div>
 <div class="grid">${pair.map(([k,name,desc],i)=>`<section class="surface"><div class="eyebrow">${i?'Candidate':'Specification · reference'}</div>
 <h3>${name}</h3><p>${desc}</p>${code(k)}${link('Explore '+k+' →',k)}</section>`).join('')}</div>
 <h3>Domain and observable</h3><p>${cpu?
 'Finite list order fixes dispatch priority. A pair holds release and remaining budget in ℕ. Observe the full vector after any duration, or read the CPU owner at that instant. A deadline is a query, never a rank update. Lower-ranked arrivals need no scheduling step.':
 'Every finite list of natural numbers, including empty lists and repeated IDs. Compare the full returned sequence. Intermediate memory layouts can differ.'}</p>
 <h3>Outside the theorem</h3><p>${cpu?
 'Chronos admission, sorting, event text, mutexes and priority donation lie outside the Lean model. This is neither a schedulability result nor a proof of the TypeScript engine.':
 'Allocation, stack usage and elapsed time are outside the equality. JavaScript illustrates the result using arrays.'}</p>
 <div class="row">${link('Open the obligation →',mainProof())}${cpu?link('Inspect the boundary →','span'):''}</div>`;
}
function graphView(){
 const node=graph[proof],listNames=['unwind','collect','suffix_law','replay_order'];
 const names=Object.keys(graph).filter(k=>listNames.includes(k)===!cpu);
 const edges=f.dependencies;
 const uses=names.filter(k=>edges[k].includes(proof));
 const theorem=node.kind==='theorem',ax=f.axioms[proof];
 const buttons=ks=>ks.map(k=>link(k,k,'tagbutton')).join('');
 panel.innerHTML=title('Follow the proof',`<label>Declaration ${select('declaration',names.map(x=>[x,x]),proof)}</label>`)+
 `<div class="grid graph">
 <aside><div class="eyebrow">Lean dependencies ↓</div><strong class="mono">${proof}</strong>
 <div class="branch">${buttons(edges[proof])||'No outgoing edges'}</div></aside>
 <div class="surface"><div class="splitline">${tag(theorem?'✓  Machine-checked theorem':'Executable declaration')}
 <span class="tag muted">Model.lean · L${node.line}</span></div>
 ${code(proof)}
 <div class="note"><h3>Transitive axioms</h3><p class="mono small">${ax.join(' · ')||'None'}</p>
 ${theorem?'<p class="small">No open goals. The declaration shows the hypotheses, target and proof. Tactic states are not recorded.</p>':''}
 </div></div></div>
 <div class="row"><span class="muted">Referenced by</span>${buttons(uses)||'No local callers'}</div>
 <p class="small">Edges come from Lean types and proof terms. Local generated names collapse to their parent. The standard library is outside this graph. The axiom report is transitive.</p>`;
 $('declaration').onchange=ev=>{proof=ev.target.value;render()};
}
const families=['Long slices','Dense releases','List reversal'];
function bench(){
 const rows=b.summary.filter(r=>r.kind===family);
 const r=rows[size],ratio=r.ref/r.opt;
 const samples=b.raw.trim().split('\n').map(x=>x.split(',').map(Number)).filter(x=>x[0]===family&&x[1]===r.n);
 const unit=x=>(x/r.loops/1000).toFixed(3);
 panel.innerHTML=title('Cost of the rewrite',`<div class="row"><label>Workload ${select('family',(cpu?[0,1]:[2]).map(k=>[k,families[k]]),family)}</label>
 <label>${cpu?'Ticks':'Elements'} ${select('sizes',rows.map((r,i)=>[i,r.n]),size)}</label></div>`)+
 `<div class="surface"><div class="splitline">
 <div class="legend row"><span class="blue">Reference</span><span class="pink">Candidate</span></div>
 ${tag(r.status.toUpperCase()+' / '+ratio.toFixed(2)+'×',ratio>1?'good':'warn')}</div>
 <div class="grid"><div><h3>Cost by input size</h3><svg class="plot" id="trend" role="img" aria-label="Median cost by size"></svg></div>
 <div><h3>Nine paired trials · n = ${r.n}</h3><svg class="plot" id="trials" role="img" aria-label="Timing distribution by trial"></svg></div></div>
 <p class="small">Vertical axes show µs per call on a log scale. Sizes and pairs are evenly spaced. Lines connect measured medians only. Ratio = reference / candidate.</p>
 <div class="formula">${unit(r.ref)} µs → ${unit(r.opt)} µs</div>
 <p>${['Two ranked jobs with long budgets and one interrupting arrival.','One release per tick with budgets of one or two. Repeated scans can cost more than the ticks saved.','A list of increasing natural numbers, shifted for each call.'][family]}</p></div>
 <p>Compiled Lean · ${esc(b.cpu)} · ${esc(b.compiler)} · ${r.loops} calls per batch. Includes input construction and result consumption. No production speedup or complexity bound is implied.</p>
 <details><summary>Numerical data &amp; environment</summary>
 ${table(['Size','Ref µs','Opt µs','Ratio'],rows.map(x=>[x.n,unit(x.ref),unit(x.opt),(x.ref/x.opt).toFixed(2)]))}
 ${table(['Pair','Ref ns / batch','Opt ns / batch'],samples.map(x=>[x[3]+1,x[4],x[5]]))}
 <p>${esc(b.os)} · ${esc(f.version)}. Two warm-up pairs discarded. Order alternates. Wall time, no CPU pinning. Memory unmeasured.</p></details>`;
 function plot(id,arr,lines){
  const el=$(id),W=el.clientWidth,H=172;
  const vals=arr.flatMap(v=>v.slice(1)).map(v=>Math.log10(v/r.loops/1000));
  const min=Math.floor(Math.min(...vals)),max=Math.max(min+1,Math.ceil(Math.max(...vals)));
  const x=i=>48+i*(W-77)/(arr.length-1),y=k=>134-119*(k-min)/(max-min);
  let svg='';
  for(let j=min;j<=max;j++){
   svg+=txt(32,y(j)+4,10**j,'text-anchor="end" class="axis"')+`<path stroke="#343338" d="M40 ${y(j)}H${W-15}"/>`;
  }
  for(let k=0;k<2;k++){
   const pts=arr.map((v,i)=>[x(i)+(lines?0:(k?3:-3)),y(vals[2*i+k])]);
   const col=k?'#ff81af':'#b1bbe6';
   if(lines)svg+=`<polyline fill="none" stroke-width="2" stroke="${col}" points="${pts.join(' ')}"/>`;
   pts.forEach(([cx,cy],i)=>{
    svg+=`<circle cx="${cx}" cy="${cy}" r="${i===size&&lines?6:3.5}" fill="${col}"><title>${unit(arr[i][k+1])} µs</title></circle>`;
   });
  }
  arr.forEach((v,i)=>svg+=txt(x(i),162,v[0],'text-anchor="middle" class="axis"'));
  el.setAttribute('viewBox','0 0 '+W+' '+H);el.innerHTML=svg;
 }
 redraw=()=>{plot('trend',rows.map(x=>[x.n,x.ref,x.opt]),true);
             plot('trials',samples.map(x=>[x[3]+1,x[4],x[5]]),false)};
 redraw();
 $('family').onchange=ev=>{family=+ev.target.value;render()};
 $('sizes').onchange=ev=>{size=+ev.target.value;render()};
}


function decisions(){
 panel.innerHTML=title('Decisions for this run')+
 '<p>Deterministic proposals. Each workload gets its own decision. Acceptance requires a checked model, differential agreement and a lower median at every size. It never changes production.</p>'+
 e.history.filter(x=>cpu===(x.caseId!=='replay')).map(x=>`<div class="ledger">
 <div class="splitline"><h3>${x.caseId} / ${x.candidate}</h3>${tag(x.stages.at(-1),x.stages.at(-1).startsWith('Accepted')?'good':'warn')}</div>
 <p>${x.stages.slice(0,-1).join(' → ')}.</p>${x.reason}
 <div class="row">${link(x.theorem,x.theorem)}
 ${x.caseId==='mutation'?go('Replay failure',3):`<button data-family="${['sparse','dense','replay'].indexOf(x.caseId)}">Show trials →</button>`}</div></div>`).join('');
}
const concepts=[
 ['Operational semantics','advance','A state changes by one CPU service rule. The rule charges the earliest eligible position in the ranked list. All other positions keep their budgets.','Sₜ₊₁ = advance t 1 Sₜ','Step from 5 to 6 under RM and EDF.',0],
 ['Observational equivalence','dispatch_trace','Two machines can take different internal steps and still give identical answers to every query in the chosen observation space. Here the query returns a CPU owner at any tick.','∀ h, owner₁(h) = owner₂(h)','Ignore one higher-ranked arrival and see the first unequal observation.',3],
 ['Invariants','budget_balance','An invariant is a relation preserved through transitions. If the CPU is idle, demand is constant. Otherwise each unit of service removes one unit of demand.','remaining + busy ticks = initial demand','Check why conserving totals alone cannot rule out a wrong schedule.',3],
 ['Induction','fuel_exact','Prove the base case and reduce the next case to a smaller one. Positive progress makes the remaining horizon fit in the smaller fuel budget. The hypothesis permits a changed clock and job vector.','0 < n ≤ h ≤ fuel + 1 ⇒ h − n ≤ fuel','Inspect a jump that covers several ticks.',0],
 ['Structural recursion','collect','A recursive call consumes the list tail. The accumulator holds the processed prefix in reverse order.','collect (x :: xs) a = collect xs (x :: a)','Step through the list and watch the prefix grow.',0],
 ['Generalization','suffix_law','The recursive call has a different accumulator. Prove equality for every suffix first, then specialize to the empty list.','collect xs a = unwind xs ++ a','Change the input and try repeated IDs.',0],
];
function atlas(){
 const [label,k,text,math,tryIt,i]=concepts[concept];
 panel.innerHTML=title('Knowledge atlas')+`<div class="row">${concepts.map(([n],j)=>`<button data-topic="${j}" aria-pressed="${j===concept}">${n}</button>`).join('')}</div>
 <div class="surface note"><h3>${label}</h3><p>${text}</p><div class="formula">${math}</div>
 ${code(k)}${link('Browse checked dependencies ↗',k)}
 <p>${tryIt}</p>${go('Run example',i)}</div>
 <p>Further reading &nbsp; <a href="https://lean-lang.org/theorem_proving_in_lean4/induction_and_recursion.html">Induction and recursion</a> · <a href="https://arxiv.org/abs/2610.30188">Equivalence as an optimization constraint</a></p>`;
}
function changeCase(isCpu){
 cpu=isCpu;budget=4;$('case').value=cpu?'cpu':'list';
 family=cpu?0:2;proof=mainProof();concept=cpu?0:4;
}
function show(v){
 view=v;
 if(view===3&&(!cpu||$('case').value==='paper'))changeCase(true);
 at=view===3?test.witness.t:cpu?5:Math.min(3,values.length);
 render();
}
function render(){
 const focus=document.activeElement.id;
 stop();redraw=null;
 const mutation=view===3||(view===2&&proof==='skip_release_fails');
 const scope=mutation?['Counterexample found','Refutation checked','One witness · sampled','Not measured']:
  [cpu?fmt(test.prefixes)+' native prefixes':test.lists+' native lists','Equality checked · Lean',
   cpu?'Sampled · Chronos':'Sampled · JS arrays','Native Lean · 9 pairs'];
 $('confidence').innerHTML=['Build tests','Formal model','Correspondence','Performance'].map((x,i)=>
   `<div><div class="eyebrow">${x}</div><strong>${scope[i]}</strong></div>`).join('');
 [...$('nav').children].forEach((n,i)=>{n.setAttribute('aria-pressed',i===view);n.hidden=!cpu&&i===3});
 const active=$('nav').children[view],nav=$('nav');
 nav.scrollLeft=active.offsetLeft-nav.offsetLeft+active.offsetWidth/2-nav.clientWidth/2;
 [cpu?()=>trace(false):listTrace,semantic,graphView,()=>trace(true),bench,decisions,atlas][view]();
 if(focus&&$(focus))$(focus).focus({preventScroll:true});
}
$('nav').innerHTML=views.map((x,i)=>`<button data-view="${i}">${x}</button>`).join('');
$('case').onchange=ev=>{const which=ev.target.value;changeCase(which!=='list');if(which==='paper'){$('case').value=which;budget=2}show(0)};
document.addEventListener('click',ev=>{
 const button=ev.target.closest('button');if(!button)return;
 const d=button.dataset;
 if(d.view)show(+d.view);
 if(d.policy){policy=d.policy;render();document.querySelector('[data-policy="'+policy+'"]').focus({preventScroll:true})}
 if(d.proof){proof=d.proof;show(2);$('declaration').focus({preventScroll:true})}
 if(d.family){family=+d.family;show(4)}
 if(d.topic){changeCase(+d.topic<4);concept=+d.topic;show(6)}
});
window.addEventListener('resize',()=>redraw?.());
document.addEventListener('visibilitychange',stop);
render();


function openBookmark(){
 const k=location.hash.slice(1);
 if(k==='witness'){changeCase(true);show(3)}
 else if(k==='bench'){changeCase(true);show(4)}
 else if(k==='paper'){changeCase(true);$('case').value='paper';budget=2;show(0)}
 else if(Object.hasOwn(graph,k)){
  changeCase(!['collect','unwind','suffix_law','replay_order'].includes(k));proof=k;show(2);
 }
}
window.addEventListener('hashchange',openBookmark);
openBookmark();

