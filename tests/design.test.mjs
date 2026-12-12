import test from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, expect } from "@playwright/test";

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), "chronos-qa-"));
  const browser = await chromium.launch({
    executablePath: process.env.CHRONOS_CHROMIUM,
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  page.setDefaultTimeout(8_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let child;
  async function stop() {
    if (child && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, "exit");
      child.kill();
      await exited;
    }
  }
  t.after(async () => {
    await browser.close();
    await stop();
    await rm(dir, { recursive: true, force: true });
    assert.deepEqual(errors, []);
  });
  async function start() {
    await stop();
    // The upstream store is rooted at cwd. Never read or mutate real notes.
    child = spawn(process.execPath, [resolve("scripts/dev.mjs")], {
      cwd: dir,
      env: { ...process.env, PORT: "0", NODE_ENV: "development" },
      stdio: ["ignore", "pipe", "inherit"],
    });
    const [line] = await once(child.stdout, "data", {
      signal: AbortSignal.timeout(15_000),
    });
    return line.toString().trim().split(" ").at(-1);
  }
  return { dir, page, start };
}

test("real inspector note survives a restart and can be resolved by ID", async (t) => {
  const { dir, page, start } = await setup(t);
  const file = join(dir, ".notes/notes.json");
  let url = await start();
  await page.goto(url);
  await page.getByRole("row", { name: "RM 1 8 ticks" }).waitFor();
  const pill = page.getByTitle("Scootch. Drag to move");
  await pill.waitFor();
  await page.getByRole("button", { name: "Model notes" }).click();
  await page.getByRole("button", { name: "Return to workbench" }).click();
  const edf = page.getByRole("button", { name: "EDF", exact: true });
  await edf.click();
  await expect(edf).toHaveAttribute("aria-pressed", "true");
  await pill.click();
  await page.locator("h1").click();
  await page.getByRole("button", { name: "Use --color-ink" }).waitFor();
  const comment = page.getByRole("textbox", { name: "Add a note" });
  await comment.fill("Check the workbench title");
  const posted = page.waitForResponse(
    (r) => r.url().endsWith("/api/notes") && r.request().method() === "POST",
  );
  await comment.press("Enter");
  assert.equal((await posted).status(), 200);
  const [note] = JSON.parse(await readFile(file, "utf8"));
  assert.equal(note.status, "open");
  assert.equal(note.comment, "Check the workbench title");
  assert.equal(note.page, "/");
  assert.equal(note.width, 1280);
  assert.ok(note.breakpoint && note.components.includes("App"));
  assert.equal(
    await page.locator(note.path).innerText(),
    "Scheduling workbench",
  );

  await page.goto("about:blank");
  url = await start();
  await page.goto(url);
  await pill.click();
  const list = page.getByRole("button", { name: /Notes and changes/ });
  await expect(list).toBeEnabled();
  await list.click();
  await expect(
    page.getByText(note.comment, { exact: true }).first(),
  ).toBeVisible();

  const api = url + "/api/notes";
  const patch = {
    id: note.id,
    status: "resolved",
    reply: "Verified the title and ink token.",
  };
  const result = await page.request.patch(api, { data: patch });
  assert.equal(result.status(), 200);
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")), [
    { ...note, ...patch },
  ]);
  assert.deepEqual(await (await page.request.get(api)).json(), [
    { ...note, ...patch },
  ]);

  for (const headers of [
    { Origin: "https://example.invalid" },
    { "Sec-Fetch-Site": "cross-site" },
    { Host: "example.invalid" },
  ]) {
    assert.equal((await page.request.get(api, { headers })).status(), 403);
  }
  for (const path of ["/.notes/notes.json", "/package.json", "/release.json"]) {
    assert.equal((await page.request.get(url + path)).status(), 404);
  }
  const webhook = { webhook: "https://example.invalid", notes: [] };
  assert.equal((await page.request.post(api, { data: webhook })).status(), 403);
  await writeFile(file, "[");
  assert.equal((await page.request.post(api, { data: note })).status(), 409);
  assert.equal(await readFile(file, "utf8"), "[");
});

test("release record and offline simulation exclude QA tools", async (t) => {
  const { dir, page } = await setup(t);
  const offline = join(dir, "chronos.html");
  execFileSync(process.execPath, ["scripts/build.mjs", offline]);
  const files = [
    "THIRD_PARTY.txt",
    "app.css",
    "app.js",
    "index.html",
    "worker.js",
  ];
  const release = JSON.parse(await readFile("dist/release.json", "utf8"));
  assert.equal(
    release.source_commit,
    execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  );
  assert.equal(release.source, "simulation");
  assert.deepEqual(Object.keys(release.files_sha256).sort(), files);
  assert.deepEqual(
    (await readdir("dist")).sort(),
    [...files, "release.json"].sort(),
  );
  for (const file of files) {
    const bytes = await readFile("dist/" + file);
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      release.files_sha256[file],
    );
  }
  for (const file of [
    ...files.map((f) => "dist/" + f),
    "dist/release.json",
    offline,
  ]) {
    assert.ok(
      !/scootch|\/api\/notes|\.notes\/notes\.json|@base-ui\//i.test(
        await readFile(file, "utf8"),
      ),
      file,
    );
  }
  const calls = [];
  page.on("request", (req) => {
    if (/^https?:/.test(req.url())) calls.push(req.url());
  });
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(offline).href);
  await page.getByRole("row", { name: "RM 1 8 ticks" }).waitFor();
  await page.getByRole("button", { name: "EDF", exact: true }).click();
  await page.getByRole("row", { name: "EDF 0 6 ticks" }).waitFor();
  await expect(
    page.getByRole("button", { name: "Inspect", exact: true }),
  ).toHaveCount(0);
  assert.deepEqual(calls, []);
});

test("light workbench projection matches IDS 1.0.0", async () => {
  const bytes = await readFile("apps/web/ids.css");
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    "575da573671033b97893e7f80bb9931239e49f50134337e7278bdc0c380da1a4",
  );
});
