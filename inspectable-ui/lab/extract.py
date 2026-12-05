"""Extract only bounded, synthetic, public evidence from two pinned HTML viewers."""
import hashlib, json, re, sys
from pathlib import Path

def read(file, expected):
    blob = Path(file).read_bytes()
    if hashlib.sha256(blob).hexdigest() != expected:
        raise ValueError("Unexpected fixture source")
    return blob.decode()

def subset(row, keys):
    return {k: row[k] for k in keys.split()}

agent = read(sys.argv[1], "e701a5d31837ba34404974e19cef40e90461d58370c1eb06d4ddb04a9277c380")
runs = json.loads(re.search('id="recordings">(.*?)</script>', agent, re.S)[1])["runs"]
agents = {}
for name in ("authority", "ignore-note", "lost-receipt", "call-limit"):
    run = runs[name]
    trace = run["trace"]
    assert trace["provider"] == "fake"
    selected = subset(trace, "fixture schema budget provider seed")
    selected["events"] = [subset(e, "calls code hash parent seq stage state tokens tool") for e in trace["events"]]
    selected["effects"] = run["result"]["effects"]
    agents[name] = selected

db = read(sys.argv[2], "c9b2547d2b83663acb1fb7000d3ce80639c5cf55f6ecdafc7b15db6c0c95b3d1")
journals = json.JSONDecoder().raw_decode(db.split("window.FAULTLINE_REPLAY=",1)[1])[0]
queue = {}
for run in journals:
    queue[run["fault"]] = dict(fault=run["fault"], check=subset(run,"attempt effects outbox"),
        events=[subset(e, "seq at kind token") for e in run["events"]])

Path(__file__).with_name("recordings.json").write_text(json.dumps(dict(agents=agents, queue=queue),indent=2)+"\n")
print(list(queue))

study=json.loads(read(sys.argv[3],"892685ae1b873c3c7a739c419206a6f8e41777089c87283a059550b4014fc808"))
science={"trace":study["execution"]["trace"], "status":study["verification"]["status"],
         "discrepancies":len(study["verification"]["discrepancies"])}
Path(__file__).with_name("science.json").write_text(json.dumps(science,indent=2)+"\n")

matrix=json.loads(read(sys.argv[4],"8d39a186de2e0e103bb8dd8c66d034eab1fbd54e8d35842f9bb2b1e0d0e3b1c9"))
pairs=json.loads(read(sys.argv[5],"6084bd89c7519b6e4ecaa353bb6461bda06beca20983ebf5cd96b15e6b5f0888"))
spatial=[]
for case in matrix["results"]:
    pair, = [v for v in pairs if v["hash"]==case["state"] and v["kind"]==case["kind"]]
    assert pair['check']['status']==case['decision']
    spatial.append({**subset(case,'kind w state distance_mm penetrating decision'),
                    **subset(pair['check'],'measured minimum eps subject side')})
Path(__file__).with_name("pairs.json").write_text(json.dumps(spatial,indent=2)+"\n")

study=json.loads(read(sys.argv[6],"365a97f0ed590da246c610ad439fa3f7bc7a717ea49586ade41b55e35236262b"))
field=[{**subset(r,'n reference frequency relative'),"tolerance":study["tolerance"]} for r in study["runs"]]
Path(__file__).with_name("field.json").write_text(json.dumps(field,indent=2)+"\n")
