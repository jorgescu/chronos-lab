// Deterministic editorial cuts over the live Contention station. Run from the repository root.
import { chromium } from "@playwright/test";
import { schedule } from "./lab/models.js";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const movie = resolve(process.argv[2] || "dist/Perception-Lab.mp4");
const scenes = [
  ["plain", 0, 1, 4, "How does the most urgent job finish late?"],
  ["plain", 2, 6, 1, "L holds the lock. M takes the CPU."],
  ["plain", 7, 7, 5, "H needs the lock that L still holds."],
  ["plain", 8, 10, 4, "L resumes too late. H misses its deadline."],
  ["plain", 11, 17, 2, "The lock opens at tick 9. H finishes at 11."],
  ["inherit", 0, 6, 0, "Same jobs. Now let L inherit priority."],
  ["inherit", 7, 8, 5, "H waits. The lock owner borrows its rank."],
  ["inherit", 9, 12, 2, "L runs ahead of M and unlocks at tick 5."],
  ["inherit", 13, 17, 5, "H finishes at 7. One tick to spare."],
];
const work = mkdtempSync(join(tmpdir(), "perception-"));
const browser = await chromium.launch({
  executablePath: process.env.CHRONOS_CHROMIUM,
});
try {
  const runs = {
    plain: schedule("FP", "plain"),
    inherit: schedule("FP", "inherit"),
  };
  for (const [rule, finish, unlock] of [
    ["plain", 11, 9],
    ["inherit", 7, 5],
  ]) {
    const r = runs[rule];
    assert.equal(r.result.jobs.find((j) => j.id === "H").deadline, 8);
    assert.equal(r.trace.events[17].timestamp, finish);
    assert.equal(r.trace.events[17].entityId, "H#1");
    assert.equal(r.trace.events[11].type, "unlock");
    assert.equal(r.trace.events[11].timestamp, unlock);
  }
  const page = await browser.newPage({
    viewport: { width: 720, height: 900 },
    deviceScaleFactor: 1.5,
  });
  await page.goto(
    pathToFileURL(resolve("dist/perception.html")).href + "#contention",
  );
  await page.waitForSelector(".scope");
  await page.evaluate(() => {
    const poster = document.createElement("section");
    poster.id = "poster";
    poster.innerHTML =
      '<div class="byline"><span id="brand"></span><span class="shot">04  /  CONTENTION</span></div><h1></h1><div id="strip"></div><div id="figure"></div><div id="readout"></div><p id="reason"></p><div id="foot">PERCEPTION LAB <span>jorgescu.github.io</span></div>';
    document.body.append(poster);
    document
      .querySelector("#brand")
      .append(
        document.querySelector("header svg").cloneNode(true),
        "Inspectable Systems",
      );
  });
  await page.addStyleTag({
    content: `
 #poster{position:fixed;inset:0;pointer-events:none;background:#060608;padding:42px;z-index:2}
 #poster .byline,#foot,#strip,#brand{display:flex;align-items:center;justify-content:space-between;gap:10px}
 #brand{font:600 21px system-ui} #brand svg{width:37px;height:37px}
 .shot,#strip,#foot{font:18px var(--mono);color:#ff91bc}
 #poster h1{font:normal 49px/1.06 Georgia,serif;letter-spacing:-.035em;height:126px;margin-top:36px;color:#e0ddd8}
 #strip{border-top:1px solid #44363f;padding:20px 0}
 #figure .scope{width:100%;height:310px}
 #figure .legend{font-size:15px}
 #readout{font-size:30px;color:#89d6cc;margin-top:28px}
 #reason{font:21px/1.35 system-ui}
 #foot{position:absolute;bottom:38px;left:42px;right:42px;padding-top:18px;border-top:1px solid #44363f}
 #foot span{color:#d2cfcc}
 `,
  });
  const sounds = [];
  let last;
  for (const [rule, start, end, hold, caption] of scenes) {
    if (rule !== last) {
      await page.getByLabel("Protocol").selectOption(rule);
      last = rule;
    }
    for (let i = start; i <= end; i++) {
      const e = runs[rule].trace.events[i];
      await page.evaluate(
        ({ e, rule, caption }) => {
          const $ = (s) => document.querySelector(s),
            s = $(".iu-position");
          s.value = e.sequence;
          s.dispatchEvent(new Event("input"));
          if (JSON.parse($("#detail pre:last-child").textContent).id !== e.id)
            throw Error("Cursor mismatch");
          $("#poster h1").textContent = caption;
          $("#strip").textContent =
            "SIMULATION   /   " +
            rule.toUpperCase() +
            "    ·    TICK " +
            e.timestamp +
            "   /   " +
            e.id;
          const figure = $("#plot").cloneNode(true);
          figure.removeAttribute("id");
          figure.innerHTML = figure.innerHTML.replaceAll(
            "warning-fill",
            "poster-fill",
          );
          $("#figure").replaceChildren(figure);
          const mark = $(".evname");
          $("#readout").style.color = getComputedStyle(mark).color;
          $("#readout").textContent = e.entityId + "   /   " + mark.innerText;
          $("#reason").textContent = e.payload.reason;
          if (
            $("#poster h1").scrollHeight > 132 ||
            $("#reason").getBoundingClientRect().bottom >
              $("#foot").getBoundingClientRect().top
          )
            throw Error("Caption overflow");
        },
        { e, rule, caption },
      );
      const image = await page.screenshot();
      for (let k = 0; k < 1 + (i === end ? hold : 0); k++) {
        writeFileSync(join(work, sounds.length + ".png"), image);
        sounds.push(k ? { type: "rest" } : e);
      }
    }
  }
  const blob = await page.evaluate(
    async ({ events, code }) => {
      const { wav, defaults } = await import(
        URL.createObjectURL(new Blob([code], { type: "text/javascript" }))
      );
      const settings = defaults();
      settings.mutedTypes = ["rest"];
      settings.volume = 1;
      const file = await wav(events, settings, 2);
      return new Promise((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result.split(",")[1]);
        r.readAsDataURL(file);
      });
    },
    { events: sounds, code: readFileSync("dist/inspectable-ui.js", "utf8") },
  );
  writeFileSync(join(work, "notes.wav"), Buffer.from(blob, "base64"));
  execFileSync("ffmpeg", [
    "-n",
    "-loglevel",
    "error",
    "-framerate",
    "2",
    "-i",
    join(work, "%d.png"),
    "-i",
    join(work, "notes.wav"),
    "-vf",
    "fps=24,format=yuv420p",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "17",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-af",
    "volume=4,apad",
    "-t",
    String(sounds.length / 2),
    "-movflags",
    "+faststart",
    movie,
  ]);
  console.log(movie, sounds.length / 2 + " seconds");
} finally {
  await browser.close();
  rmSync(work, { recursive: true });
}
