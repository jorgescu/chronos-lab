import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

let dir, url, errors;
test.beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "lab-"));
  execFileSync("node", ["inspectable-ui/build.mjs", dir]);
  const file = join(dir, "perception.html");
  url = pathToFileURL(file).href;
  const html = await readFile(file, "utf8");
  expect(html).not.toMatch(/scootch|\/api\/notes|\.notes\/|<script src/i);
  expect(html).toContain("2026 Lorenzo Cabra");
});
test.afterAll(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
});
test.beforeEach(async ({ page, context }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await context.setOffline(true);
  await page.goto(url);
});
test.afterEach(() => expect(errors).toEqual([]));
test("event correspondence, counterfactual, highlight, pause and reverse", async ({
  page: p,
}) => {
  const slider = p.getByLabel("Inspect event index"),
    name = p.locator(".evname");
  await expect(name).toHaveText("deadline missed");
  const svg = p.locator("#plot svg");
  // Compare the same origin and raster scale. Scrolling a fractional
  // layout into view can round the clip differently between snapshots.
  await p.setViewportSize({ width: 1280, height: 1500 });
  const capture = async () => {
    await p.mouse.move(0, 0);
    await p.evaluate(async () => {
      window.scrollTo(0, 0);
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    });
    const geometry = await svg.evaluate((g) => g.outerHTML);
    const bytes = await svg.screenshot({
      animations: "disabled",
      scale: "css",
    });
    return { geometry, bytes };
  };
  const original = await capture();
  await p.getByText("Previous for job").click();
  await expect(name).toHaveText("preempt");
  await p.getByText("Next !").click();
  await expect(name).toHaveText("deadline missed");
  const restored = await capture();
  expect(restored.geometry).toEqual(original.geometry);
  expect(restored.bytes.equals(original.bytes)).toBe(true);
  await p.getByLabel("Policy").selectOption("EDF");
  await expect(svg).toContainText("EDF / inspect");
  await slider.press("End");
  const index = +(await slider.inputValue());
  await p.getByText("Reverse", { exact: true }).click();
  await expect
    .poll(async () => Number(await slider.inputValue()))
    .toBeLessThan(index);
  await p.locator("#play").click();
  const stopped = await slider.inputValue();
  await p.waitForTimeout(550);
  await expect(slider).toHaveValue(stopped);
});
test("all stations, narrow and magnified layouts, motion preference and optional axe", async ({
  page: p,
}) => {
  test.setTimeout(45000);
  if (process.env.AXE_PATH)
    await p.addScriptTag({ path: process.env.AXE_PATH });
  await p.emulateMedia({ reducedMotion: "reduce" });
  for (let i = 0; i < 8; i++) {
    await p.locator("#stations button").nth(i).click();
    await expect(p.locator("#play")).toBeDisabled();
    for (const size of [16, 32])
      for (const width of [320, 390, 768, 1280]) {
        await p.setViewportSize({ width, height: 870 });
        const overflow = await p.evaluate((size) => {
          document.documentElement.style.fontSize = size + "px";
          return document.documentElement.scrollWidth - innerWidth;
        }, size);
        expect(
          overflow,
          "station " + i + " / " + size + "px / " + width,
        ).toBeLessThanOrEqual(0);
      }
    await p.evaluate(() => (document.documentElement.style.fontSize = "16px"));
    if (process.env.AXE_PATH) {
      await p.evaluate(() =>
        document.querySelectorAll("details").forEach((x) => (x.open = true)),
      );
      const failures = await p.evaluate(async () =>
        (await axe.run()).violations.map((v) => v.id + " " + v.nodes[0].target),
      );
      expect(failures).toEqual([]);
    }
  }
  await p.getByLabel("Representation").selectOption("Raw log");
  const s = p.getByLabel("Inspect event index");
  await s.press("ArrowRight");
  await expect(p.locator("#plot")).toContainText('"id": "e1"');
  await p.getByLabel("Representation").selectOption("Static");
  await expect(s).toHaveValue("1");
  await p.locator("#options").getByLabel("Source").selectOption("Science");
  await expect(p.locator("#detail")).toContainText("PARTIALLY REPRODUCED");
});
test("no audio until opt-in, measured signal, WAV limits, mute and source cleanup", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    globalThis.contexts = [];
    globalThis.AudioContext = class extends AudioContext {
      constructor(...a) {
        super(...a);
        contexts.push(this);
      }
    };
  });
  await p.reload();
  await p.locator("#stations button").nth(6).click();
  await p.getByLabel("Next event").click();
  expect(await p.evaluate(() => contexts.length)).toBe(0);
  await p.getByText("Enable sound", { exact: true }).click();
  await p.getByText("Hear event").click();
  await expect(p.locator("#audio")).toContainText("Last bus sample");
  await p.getByLabel("events/s").selectOption("8");
  const ready = p.waitForEvent("download");
  await p.getByText("Export WAV from here").click();
  const bytes = await readFile(await (await ready).path());
  expect(bytes.subarray(0, 4).toString()).toBe("RIFF");
  let peak = 0;
  for (let i = 44; i < bytes.length; i += 2)
    peak = Math.max(peak, Math.abs(bytes.readInt16LE(i)));
  expect(peak).toBeGreaterThan(0);
  expect(peak).toBeLessThan(6500);
  await p.getByText("Mute", { exact: true }).click();
  await expect
    .poll(() => p.evaluate(() => contexts[0].state))
    .toEqual("closed");
  await p.getByText("Enable sound", { exact: true }).click();
  await p.locator("#options").getByLabel("Source").selectOption("Agent");
  await expect
    .poll(() => p.evaluate(() => contexts[1].state))
    .toEqual("closed");
  await expect(p.getByText("Hear event")).toBeDisabled();
});

test("trace interventions, semantic parents, trial and assemblies", async ({
  page: p,
}) => {
  const station = (i) => p.locator("#stations button").nth(i).click();
  const option = (name, value) =>
    p.locator("#options").getByLabel(name).selectOption(value);
  const end = () => p.getByLabel("Inspect event index").press("End");
  const detail = p.locator("#detail");
  await station(2);
  await expect(detail).toContainText("retry");
  await option("Service ticks", "1");
  await end();
  await expect(detail).toContainText("Retries0");
  await station(3);
  await p.locator("#plot svg g").filter({ hasText: "Miss · H#1" }).click();
  await expect(detail).toContainText("deadline missed");
  await option("Protocol", "inherit");
  await expect(detail).toContainText("Parent");
  await option("Source", "Two locks");
  await end();
  await expect(detail).toContainText("deadlock");
  await option("Rule", "Same order");
  await end();
  await expect(detail).toContainText("verified");
  await station(4);
  await p.getByRole("button", { name: /Parent e9/ }).click();
  await expect(detail).toContainText("decision");
  await station(5);
  await option("Source", "Assembly");
  await expect(detail).toContainText("collision");
  await station(7);
  await option("Source", "Cavity");
  await p.getByText("Start trial").click();
  await p.locator("#research input").fill("-1");
  await p.getByRole("button", { name: "Check", exact: true }).click();
  await expect(p.locator("#research")).toContainText("Correct");
});
