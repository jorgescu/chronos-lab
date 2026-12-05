import { build } from "esbuild";
import { readFile, mkdir, writeFile, copyFile } from "node:fs/promises";
const options = {
  bundle: true,
  minify: true,
  legalComments: "inline",
  target: "es2022",
  logLevel: "warning",
  define: { "process.env.NODE_ENV": '"production"' },
};
await mkdir("dist", { recursive: true });
await build({
  ...options,
  entryPoints: ["apps/web/main.jsx"],
  outfile: "dist/app.js",
});
await build({
  ...options,
  entryPoints: ["apps/web/worker.js"],
  outfile: "dist/worker.js",
});
await copyFile("apps/web/index.html", "dist/index.html");
const notices = await Promise.all(
  ["react", "react-dom", "scheduler"].map(
    async (n) =>
      n + "\n" + (await readFile("node_modules/" + n + "/LICENSE", "utf8")),
  ),
);
notices.push("Bencho\n" + await readFile("inspectable-ui/BENCHO-LICENSE", "utf8"));
await writeFile("dist/THIRD_PARTY.txt", notices.join("\n\n"));
if (process.argv[2]) {
  const [html, js, css, worker] = await Promise.all(
    ["index.html", "app.js", "app.css", "worker.js"].map((x) =>
      readFile("dist/" + x, "utf8"),
    ),
  );
  const inline = (s) => s.replace(/<\/script/gi, "<\\/script");
  const code =
    "window.CHRONOS_WORKER_URL=URL.createObjectURL(new Blob([" +
    JSON.stringify(worker) +
    '],{type:"text/javascript"}));\n' +
    js +
    "\n/*\n" +
    notices.join("\n") +
    "\n*/";
  await writeFile(
    process.argv[2],
    html
      .replace(
        /<link\s+rel="stylesheet"\s+href="\.\/app\.css"\s*\/?\s*>/,
        () => "<style>" + css + "</style>",
      )
      .replace(
        '<script src="./app.js" defer></script>',
        () => "<script>" + inline(code) + "</script>",
      ),
  );
}
const { execFileSync } = await import("node:child_process");
let commit = null;
try {
  commit = execFileSync("git", ["rev-parse", "--verify", "HEAD"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {}
const { createHash } = await import("node:crypto");
const hashes = {};
for (const f of [
  "index.html",
  "app.js",
  "app.css",
  "worker.js",
  "THIRD_PARTY.txt",
])
  hashes[f] = createHash("sha256")
    .update(await readFile("dist/" + f))
    .digest("hex");
await writeFile(
  "dist/release.json",
  JSON.stringify(
    {
      name: "Chronos Lab",
      version: 1,
      source_commit: commit,
      files_sha256: hashes,
      source: "simulation",
    },
    null,
    2,
  ) + "\n",
);
