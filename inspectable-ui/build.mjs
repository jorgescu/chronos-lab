import { build } from "esbuild";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const read = (f) => readFile(f, "utf8");
const notice = await read("BENCHO-LICENSE");
const opts = {
  absWorkingDir: process.cwd(),
  bundle: true,
  minify: true,
  target: "es2022",
  legalComments: "inline",
  banner: { js: "/*!\n" + notice + "\n*/" },
};
const out = process.argv[2] || "../dist";
await mkdir(out, { recursive: true });
const {
  outputFiles: [js],
} = await build({ ...opts, entryPoints: ["lab/main.js"], write: false });
const css = (await read("lib/tokens.css")) + "\n" + (await read("lab/lab.css"));
const mark = (await read("lab/mark.svg")).replace(
  "<svg ",
  '<svg aria-hidden="true" ',
);
const html = (await read("lab/template.html"))
  .replace("MARK", () => mark)
  .replace("/*CSS*/", () => css)
  .replace("/*JS*/", () => js.text.replace(/<\/script/gi, "<\\/script"));
await writeFile(out + "/perception.html", html);
await build({
  ...opts,
  entryPoints: ["lib/index.js"],
  format: "esm",
  outfile: out + "/inspectable-ui.js",
});
