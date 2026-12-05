"""Reproduce the two policy traces, budget sweep, and SVG from pinned Chronos.

Usage: python3 reproduce.py PRODUCER_CHECKOUT OUTPUT_DIRECTORY
Requires Node >=24 and Python 3; run npm test inside the producer for its oracle.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from xml.etree import ElementTree as ET

SHA = "5b313d99abfd44ea814d183ce1022f9b2d7c54a3"
POLICIES = ("RM", "EDF")
EXPECTED = {
    2: {"RM": (4, 0), "EDF": (4, 0)},
    3: {"RM": (5, 0), "EDF": (5, 0)},
    4: {"RM": (8, 1), "EDF": (6, 0)},
    5: {"RM": (9, 5), "EDF": (7, 6)},
}


def svg_from_segments(baseline):
    """Use first eight ticks of producer segments. Keep unit ticks and job IDs."""
    svg = ET.Element("svg", xmlns="http://www.w3.org/2000/svg", viewBox="0 0 640 244",
                     role="img", attrib={"aria-labelledby": "title desc"})
    ET.SubElement(svg, "title", id="title").text = "One CPU, two schedules"
    ET.SubElement(svg, "desc", id="desc").text = ("Read from tick zero to eight. At tick five RM preempts B1 "
        "for A2. EDF lets B1 finish at six, before the deadline of seven.")
    ET.SubElement(svg, "rect", x="0", y="0", width="640", height="244", rx="7", fill="#f2f1e7")
    def label(x, y, value, size=17, anchor="start", fill="#25342b", weight="400"):
        ET.SubElement(svg, "text", x=str(x), y=str(y), fill=fill,
                      attrib={"font-family": "system-ui,sans-serif", "font-size": str(size),
                              "font-weight": weight, "text-anchor": anchor}).text = value
    def line(x1, y1, x2, y2, color, dash=""):
        attrs={"x1":str(x1), "y1":str(y1), "x2":str(x2), "y2":str(y2), "stroke":color}
        if dash: attrs.update({"stroke-dasharray":dash})
        ET.SubElement(svg, "line", attrib=attrs)
    def x(t): return 76 + 65*t
    label(22, 32, "First eight ticks", size=22, weight="650")
    for t in range(9):
        line(x(t), 73, x(t), 184, "#c8ccbf")
        label(x(t), 207, str(t), anchor="middle", size=16)
    for row,policy in enumerate(POLICIES):
        y=82+row*63
        label(22, y+23, policy, weight="650")
        for seg in baseline[policy]["segments"]:
            start, end = max(seg["start"],0), min(seg["end"],8)
            if start>=end: continue
            width=x(end)-x(start)
            ET.SubElement(svg, "rect", x=str(x(start)+1), y=str(y), width=str(width-2),
                          height="34", rx="2", fill={"A":"#426450","B":"#a74929"}[seg["id"]])
            label(x(start)+width/2, y+23, seg["id"]+str(seg["seq"]), 16, "middle", "#ffffff","600")
    line(x(5), 54, x(5), 183, "#172f27", "3 3")
    line(x(7), 54, x(7), 183, "#963d22", "4 3")
    label(x(5)-6, 55, "A2 released", 15,"end")
    label(x(7)+6, 55, "B1 due", 15,"start", "#78361e")
    label(76,231,"Logical CPU time (ticks)",15)
    ET.indent(svg)
    return ET.tostring(svg,encoding="unicode")+'\n'


def run(checkout, out):
    def git(*args):
        return subprocess.check_output(["git","-C",str(checkout),*args])
    if git("rev-parse","HEAD").decode().strip()!=SHA:
        raise ValueError(f"Expected producer commit {SHA}")
    paths=["cli/run.mjs","packages/scheduler-core/src/analysis.ts","packages/scheduler-core/src/simulate.ts",
           "packages/scheduler-core/src/validate.ts","fixtures/crossover.json"]
    for path in paths:
        if (checkout/path).read_bytes()!=git("show",f"{SHA}:{path}"):
            raise ValueError(f"Working file differs from pinned source: {path}")
    fixture=(checkout/"fixtures/crossover.json").read_bytes()
    base=json.loads(fixture)
    baseline={}
    sweep=[]
    for cost in sorted(EXPECTED):
        for policy in POLICIES:
            task_specs=[{**t,"C":cost} if t["id"]=="B" else t for t in base["tasks"]]
            request={**base,"policy":policy,"tasks":task_specs}
            run=subprocess.run(["node","cli/run.mjs"],cwd=checkout,input=json.dumps(request),
                               text=True,check=True,capture_output=True)
            result=json.loads(run.stdout)
            first=next(j for j in result["jobs"] if j["id"]=="B" and j["seq"]==1)
            assert (first["finish"],result["misses"])==EXPECTED[cost][policy]
            assert len(result["jobs"])==12 and first["deadline"]==7
            assert result["busy"]==7*2+5*cost
            assert all(j["executed"]==next(t["C"] for t in task_specs if t["id"]==j["id"])
                       for j in result["jobs"])
            late=[{"id":j["id"],"seq":j["seq"],"deadline":j["deadline"],"finish":j["finish"]}
                  for j in result["jobs"] if j["finish"]>j["deadline"]]
            assert len(late)==result["misses"]
            sweep.append({"budget_B":cost,"policy":policy,"b1_finish":first["finish"],
                          "late_jobs":late,"miss_count":len(late),"busy":result["busy"],"end":result["end"],
                          "job_count":len(result["jobs"]),"preemptions":result["preemptions"]})
            if cost==4:
                baseline[policy]={k:result[k] for k in ("segments","analysis","jobs","misses","busy","preemptions","end")}
                baseline[policy]["events_first_eight"]=[e for e in result["events"] if e["time"]<=8]
    assert baseline["RM"]["analysis"]["rta"][1]["steps"]==[4,6,8]
    assert baseline["RM"]["analysis"]["rmTest"]=="inconclusive"
    assert baseline["EDF"]["analysis"]["edfTest"]=="feasible"
    assert any(e["time"]==5 and e["event"]=="preempt" and e["taskId"]=="B" for e in baseline["RM"]["events_first_eight"])
    assert not any(e["time"]==5 and e["event"]=="preempt" for e in baseline["EDF"]["events_first_eight"])
    out.mkdir(parents=True,exist_ok=True)
    data={"producer_sha":SHA,"fixture_sha256":hashlib.sha256(fixture).hexdigest(),
          "unit":"logical ticks","horizon":base["horizon"],"baseline":baseline,"budget_sweep":sweep}
    (out/"chronos-traces.json").write_text(json.dumps(data,indent=2)+"\n")
    (out/"chronos.svg").write_text(svg_from_segments(baseline))


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("producer",type=Path)
    parser.add_argument("out",type=Path)
    args=parser.parse_args()
    run(args.producer.resolve(),args.out.resolve())
