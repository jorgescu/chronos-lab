"""Run from the project root. All paths and generated Lean contracts are maintainer-controlled."""
import hashlib
import json
import os
import platform
import re
import statistics
import subprocess
import sys
from pathlib import Path

PIN = '5646a261fcea7a3c62d281c645435e4be5947600'
BUILD = Path('build')
DIST = Path('dist')
MODEL = Path('formal/Model.lean')
CONTRACTS = json.loads(Path('engine/contracts.json').read_text())
ALLOWED = {'propext', 'Quot.sound', 'Classical.choice'}
VERSION = Path('lean-toolchain').read_text().strip().split(':v')[1]
BANNED = r'\b(sorry|admit|sorryAx|axiom|unsafe|partial|native_decide|implemented_by|extern|opaque|run_tac|elab|macro|set_option|csimp)\b'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def command(*args, **kw):
    p = subprocess.run(args, stdout=subprocess.PIPE, text=True, check=False, **kw)
    require(p.returncode == 0, f'{args[0]} failed\n{p.stdout[:2500]}')
    return p.stdout


def digest(data):
    return hashlib.sha256(data).hexdigest()


def compact(x):
    return json.dumps(x, sort_keys=True, ensure_ascii=False, allow_nan=False, separators=(',', ':'))


def inputs():
    paths = [Path('lean-toolchain')]
    for folder in ('engine', 'tests', 'formal'):
        paths.extend(p for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts)
    return {p.as_posix(): digest(p.read_bytes()) for p in sorted(paths)}


def declarations():
    source = MODEL.read_text().split('end ProofLab')[0]
    entries = list(re.finditer(r'^(abbrev|def|theorem) (\w+)', source, re.M))
    graph = {}
    for i, m in enumerate(entries):
        code = source[m.start():entries[i+1].start() if i+1<len(entries) else len(source)].strip()
        deps = [x for x in graph if re.search(r'\b'+x+r'\b', code)]
        graph[m[2]] = dict(kind=m[1], code=code, refs=deps, line=source[:m.start()].count('\n')+1)
    require(CONTRACTS.keys() <= graph.keys(), 'missing contract')
    frozen=json.loads(Path('engine/reference.json').read_text())
    for k,v in frozen.items():
        require(digest(graph[k]['code'].encode())==v,'reference changed: '+k)
    return graph


def parse_axioms(raw, graph):
    deps = {}
    for name in graph:
        pattern = r"'ProofLab\." + name + r"' (?:depends on axioms:\s*\[([^\]]*)\]|does not depend on any axioms)"
        hits = re.findall(pattern, raw)
        require(len(hits)==1, 'invalid audit for '+name)
        used = [x.strip() for x in hits[0].split(',') if x.strip()]
        require(set(used)<=ALLOWED, 'disallowed axiom in '+name)
        deps[name] = used
    return deps


def links(raw,graph):
    # Normalize compiler-generated equations to their parent. Follow intermediate
    # constants for the current declaration only. External library terms stop here.
    rows={}
    for row in raw.splitlines():
        name,*refs=row.split()
        rows[name]=refs
    result={}
    for k in graph:
        root='ProofLab.'+k
        require(root in rows,'missing Lean term '+k)
        todo,seen,used=[root],set(),set()
        while todo:
            x=todo.pop()
            if x in seen:
                continue
            seen.add(x)
            short=x.split('.')[1]
            if short in graph and short!=k:
                used.add(short)
            else:
                todo.extend(rows.get(x,[]))
        result[k]=sorted(used)
    require('fuel_exact' in result['prefix_equivalence'] and
            'block_exact' in result['fuel_exact'],'missing proof term edges')
    return result


def check_lean():
    tool = command('lean','--version').strip()
    require('version '+VERSION+',' in tool, tool)
    for p in Path('formal').glob('*.lean'):
        require(not re.search(BANNED,p.read_text()), 'restricted construct in '+str(p))
    graph = declarations()
    lines = ['import Model','open ProofLab']
    lines += [f'example : {p} := ProofLab.{k}' for k,p in CONTRACTS.items()]
    lines += ['#print axioms ProofLab.'+x for x in graph]
    (BUILD/'Audit.lean').write_text('\n'.join(lines)+'\n')
    env = {**os.environ,'LEAN_PATH':str(BUILD.resolve())}
    def lean(*args,cwd='formal'):
        return command('lean','-DwarningAsError=true',*args,cwd=cwd,env=env)
    (BUILD/'Model.olean').unlink(missing_ok=True)
    lean('-o','../build/Model.olean','-c','../build/Model.c','Model.lean')
    audit = lean('Audit.lean',cwd=BUILD)
    print(tool, audit)
    axioms = parse_axioms(audit,graph)
    deps=links(lean('Inspect.lean',cwd='engine'),graph)
    lean('-c','../build/Driver.c','Driver.lean')
    command('leanc','-O3','Model.c','Driver.c','-o','native',cwd=BUILD)
    return dict(status='machine_checked',version=tool,dependencies=deps,axioms=axioms,raw=audit,
                contracts=CONTRACTS,modelOlean=digest((BUILD/'Model.olean').read_bytes()))


def timings(raw):
    results = []
    rows = [[int(x) for x in s.split(',')] for s in raw.splitlines()]
    require(len(rows)==81, 'timing row count')
    groups = [([64,512,4096],1024),([16,64,128],128),([32,128,512],64)]
    for kind,(sizes,loops) in enumerate(groups):
        for n in sizes:
            samples = [r for r in rows if r[:3]==[kind,n,loops]]
            require([r[3] for r in samples]==list(range(9)), 'missing trial')
            require(all(len(r)==7 and min(r[4:6])>0 for r in samples), 'bad timing')
            require(len({r[6] for r in samples})==1,'unstable checksum')
            a,b = [statistics.median(r[k] for r in samples) for k in (4,5)]
            results.append(dict(kind=kind,n=n,loops=loops,ref=a,opt=b,
                                status='improved' if b<a else 'regression' if b>a else 'tied'))
    return results


def ledger(test, results):
    steps = []
    for k,candidate in enumerate(['span jumps','span jumps','prefix accumulator']):
        good = all(r['status']=='improved' for r in results if r['kind']==k)
        steps.append(dict(candidate=candidate,caseId=['sparse','dense','replay'][k],
            theorem=['prefix_equivalence','prefix_equivalence','replay_order'][k],
            stages=['Proposed','Model equality checked','Differential checks passed','Benchmarked',
                    'Accepted for this corpus' if good else 'Rejected for this corpus'],
            reason='Median time fell at all three sizes.' if good else 'At least one size failed to improve.'))
    steps.append(dict(candidate='ignore arrivals',caseId='mutation',theorem='skip_release_fails',
        stages=['Proposed','Refutation checked','Counterexample found','Rejected'],
        reason=f"Ownership diverged in {test['mutantFailures']} scenarios. Timing skipped."))
    return steps


def run(root):
    BUILD.mkdir(exist_ok=True)
    for row in Path('tests/chronos.sha256').read_text().splitlines():
        checksum,p = row.split()
        require(digest((root/p).read_bytes())==checksum,'Chronos revision mismatch '+p)
    inv = inputs()
    formal = check_lean()
    print(command('node','tests/differential.mjs',str(root)))
    out = command('build/native',input=(BUILD/'input').read_text())
    require(out==(BUILD/'output').read_text(), 'native Lean / Chronos mismatch')
    test = json.loads((BUILD/'oracle.json').read_text())
    test.update(status='differential_pass',seed=3301,outputHash=digest(out.encode()),
                inputHash=digest((BUILD/'input').read_bytes()))
    raw = command('build/native','bench')
    results = timings(raw)
    for r in results:
        print(r)
    cpuinfo = Path('/proc/cpuinfo')
    cpu = next((l.split(':')[1].strip() for l in cpuinfo.read_text().splitlines()
                if l.startswith('model name')),platform.machine()) if cpuinfo.exists() else platform.machine()
    e = dict(schemaVersion='1.0',sourceCommit=os.getenv('GITHUB_SHA'),
        sourceRepo=os.getenv('GITHUB_REPOSITORY'),runId=os.getenv('GITHUB_RUN_ID'),
        sourcePath='proof-lab/' if Path.cwd().parent.joinpath('packages/scheduler-core').is_dir() else '',
        chronosCommit=PIN,inputs=inv,formal=formal,testing=test,history=ledger(test,results),
        correspondence='sampled_projection',
        benchmark=dict(status='measured',cpu=cpu,os=platform.platform(),python=platform.python_version(),
            node=command('node','--version').strip(),compiler='leanc -O3',raw=raw,summary=results))
    e['sha256']=digest(compact(e).encode())
    return e


def validate(e):
    body = {k:v for k,v in e.items() if k!='sha256'}
    require(e['sha256']==digest(compact(body).encode()),'payload hash')
    require(e['schemaVersion']=='1.0' and e['inputs']==inputs() and e['chronosCommit']==PIN,'stale evidence')
    if e['sourceCommit'] is not None:
        require(re.fullmatch('[a-f0-9]{40}',e['sourceCommit']) and e['runId'].isdigit()
                and re.fullmatch('[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+',e['sourceRepo']), 'provenance')
    f,t,b=e['formal'],e['testing'],e['benchmark']
    require(f['status']=='machine_checked' and f['contracts']==CONTRACTS and
            'version '+VERSION+',' in f['version'] and f['axioms']==parse_axioms(f['raw'],declarations()),'formal evidence')
    deps=f['dependencies']
    require(set(deps)==set(declarations()) and
            all(set(v)<=set(deps)-{k} for k,v in deps.items()),'invalid edges')
    require(t['status']=='differential_pass' and t['cases']==1095 and t['prefixes']==6745
            and t['lists']==128 and t['mutantFailures']>0 and e['correspondence']=='sampled_projection','testing evidence')
    require(b['status']=='measured' and b['summary']==timings(b['raw'])
            and e['history']==ledger(t,b['summary']),'timing ledger')


def build(e):
    validate(e)
    DIST.mkdir(exist_ok=True)
    (DIST/'evidence.json').write_text(compact(e)+'\n')
    print('Evidence SHA-256',e['sha256'])
    data=compact(dict(graph=declarations(),e=e)).replace('<','\\u003c')
    html=Path('web/index.html').read_text()
    for marker,value in [('CSS',Path('web/style.css').read_text()),
                         ('CODE',Path('engine/simulator.mjs').read_text()+'\n'+Path('web/app.js').read_text()),
                         ('DATA',data)]:
        require(html.count('@@'+marker+'@@')==1,'template token')
        html=html.replace('@@'+marker+'@@',value)
    (DIST/'index.html').write_text(html)
    hashes=''.join(digest((DIST/n).read_bytes())+'  '+n+'\n' for n in ['index.html','evidence.json'])
    (DIST/'SHA256SUMS').write_text(hashes)


if __name__=='__main__':
    if sys.argv[1]=='--build':
        build(json.loads(Path(sys.argv[2]).read_text()))
    else:
        for name in ('index.html','evidence.json','SHA256SUMS'):
            (DIST/name).unlink(missing_ok=True)
        build(run(Path(sys.argv[1])))
