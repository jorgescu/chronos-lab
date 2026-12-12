import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import sample from "../../fixtures/crossover.json" with { type: "json" };

const entry = process.env.CHRONOS_FILE
  ? pathToFileURL(process.env.CHRONOS_FILE).href
  : "/";

test("compact editor, readable table and intact share state", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto(entry);
  await expect(page.getByRole("row", { name: "RM 1 8 ticks" })).toBeVisible();
  if (!process.env.CHRONOS_URL && !process.env.CHRONOS_FILE) {
    await expect(page.locator("[data-scootch]")).toHaveCount(0);
    for (const path of ["/api/notes", "/.notes/notes.json"]) {
      expect((await page.request.get(path)).status()).toBe(404);
    }
  }
  const brand = await page.locator(".brand").boundingBox();
  const nav = await page.getByRole("navigation").boundingBox();
  expect(nav.y).toBeGreaterThanOrEqual(brand.y + brand.height);
  await expect(page.locator(".scroll-hint")).toBeVisible();
  await page.getByRole("button", { name: "Share scenario" }).click();
  await expect(page).toHaveURL(/#s=/);
  const shared = page.url();
  await page.getByRole("button", { name: "Edit tasks" }).click();
  await expect(page.locator("#scenario")).toBeFocused();
  await page.getByRole("button", { name: "Back to results" }).click();
  await expect(
    page.getByRole("button", { name: "RM", exact: true }),
  ).toBeFocused();
  expect(page.url()).toBe(shared);

  const custom = structuredClone(sample);
  custom.name = "A".repeat(80);
  custom.tasks[0].id = "LongTaskName";
  await page.locator("input[type=file]").setInputFiles({
    name: "long.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(custom)),
  });
  await expect(page.getByRole("heading", { name: custom.name })).toBeVisible();
  await page.getByRole("button", { name: "Expert" }).click();
  for (const size of [16, 32]) {
    await page.evaluate(
      (n) => (document.documentElement.style.fontSize = n + "px"),
      size,
    );
    for (const width of [
      320, 390, 400, 401, 680, 681, 768, 940, 941, 1280, 1440,
    ]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `root font ${size}, viewport ${width}`,
      ).toBeLessThanOrEqual(width);
    }
  }
  // Wider system fonts on Linux exposed a nowrap share button at 200%.
  await page.setViewportSize({ width: 320, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.setProperty(
      "--font-sans",
      '"DejaVu Sans", monospace',
    );
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  const share = await page.locator(".share").boundingBox();
  expect(share.x + share.width).toBeLessThanOrEqual(320);
});

function luminance(hex) {
  expect(hex).toMatch(/^#[0-9a-f]{3}([0-9a-f]{3})?$/i);
  let rgb = hex.slice(1);
  if (rgb.length === 3) rgb = [...rgb].map((c) => c + c).join("");
  const [r, g, b] = rgb.match(/../g).map((part) => {
    const v = parseInt(part, 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test("foregrounds, control edges, focus and schedule lanes meet contrast targets", async ({
  page,
}) => {
  await page.goto(entry);
  const pairs = [
    ["ink", "page"],
    ["muted", "page"],
    ["label", "inset"],
    ["on-accent", "pressed"],
    ["on-accent", "accent"],
    ["on-accent", "accent-hover"],
    ["header-muted", "header"],
    ["warning", "warning-fill"],
    ["success", "success-fill"],
    ["error", "error-fill"],
    ["header-active", "header", 3],
    ["focus", "panel", 3],
    ["control-edge", "panel", 3],
    ["control-edge", "page", 3],
    ["deadline", "inset", 3],
    ["miss", "inset", 3],
    ["blocked", "blocked-fill", 3],
  ];
  for (let i = 1; i <= 6; i++) {
    pairs.push(["lane-" + i, "panel"], ["lane-" + i, "idle", 3]);
  }
  const colors = await page.evaluate(
    (names) => {
      const style = getComputedStyle(document.documentElement);
      return Object.fromEntries(
        names.map((n) => [n, style.getPropertyValue("--color-" + n).trim()]),
      );
    },
    pairs.flatMap(([a, b]) => [a, b]),
  );
  for (const [a, b, target = 4.5] of pairs) {
    const x = luminance(colors[a]),
      y = luminance(colors[b]);
    expect(
      (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05),
      a + "/" + b,
    ).toBeGreaterThanOrEqual(target);
  }
  const lane = page.locator(".chronos-lane-name").nth(1);
  await expect(lane).toBeVisible();
  const swatch = await page
    .locator(".swatch")
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  await expect(lane).toHaveCSS("fill", swatch);
});
