// Run from a clean Chronos checkout. The argument is the destination staging directory.
import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
const out = resolve(process.argv[2]);
const run = (...args) => execFileSync("node", args);
run("scripts/build.mjs", "dist/chronos.html");
run("inspectable-ui/build.mjs");
const pin = {
  repository: "jorgescu/chronos-lab",
  commit: execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim(),
  sha256: {},
};
mkdirSync(out, { recursive: true });
function save(file, content) {
  writeFileSync(resolve(out, file), content);
  pin.sha256[file] = createHash("sha256").update(content).digest("hex");
}
for (const file of ["perception.html", "chronos.html", "inspectable-ui.js"])
  save(file, readFileSync("dist/" + file));
save("tokens.css", readFileSync("inspectable-ui/lib/tokens.css"));
save("BENCHO-LICENSE", readFileSync("inspectable-ui/BENCHO-LICENSE"));
save("preview.json", run("inspectable-ui/preview.mjs"));
writeFileSync(
  resolve(out, "manifest.json"),
  JSON.stringify(pin, null, 2) + "\n",
);
