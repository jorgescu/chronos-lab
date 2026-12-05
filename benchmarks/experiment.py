import json
from pathlib import Path
import subprocess
import sys
import tempfile

def measure(config):
    with tempfile.TemporaryDirectory() as tmp:
        out=Path(tmp)/"oracle.json"
        cmd=[sys.executable,"-c","import sys; sys.path.insert(0,'tests'); import oracle; oracle.SEED=int(sys.argv.pop(1)); oracle.main()",str(config["seed"]),"--out",str(out)]
        subprocess.run(cmd,check=True,stdout=subprocess.DEVNULL)
        oracle=json.loads(out.read_bytes())
    node=json.loads(subprocess.check_output(["node","benchmarks/sample.mjs"],input=json.dumps(config).encode()))
    crossover=node["crossover"]
    assert [(r["firstBFinish"],r["misses"]) for r in crossover]==[(8,1),(6,0)]
    assert oracle["cases"]==1155 and oracle["independent_response_windows"]["tight_RM_fails"]==[2,None]
    oracle.pop("elapsed_seconds")
    return {"datasetHash":oracle["workload_sha256"],"versions":{"node":node["version"]},"observations":{"crossover":crossover,"oracle":oracle,"timedWorkload":node["counts"]},
            "timings":{"edf_simulate_ms":node["measurements"]}}
