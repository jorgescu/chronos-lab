import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
const entry = process.env.CHRONOS_FILE
  ? pathToFileURL(process.env.CHRONOS_FILE).href
  : "/";
test("policy, task edit, invalid inputs, sharing and replay", async ({
  page,
}) => {
  await page.goto(entry);
  await expect(page.getByRole("row", { name: "RM 1 8 ticks" })).toBeVisible();
  await page.getByRole("button", { name: "EDF", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "EDF", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("slider", { name: /Simulation timeline/ })
    .press("ArrowRight");
  await page.getByRole("button", { name: "Share scenario" }).click();
  await expect(page).toHaveURL(/#s=.+&e=[1-9]/);
  const event = await page
    .getByRole("slider", { name: "Replay event" })
    .inputValue();
  await page.reload();
  await expect(page.getByRole("slider", { name: "Replay event" })).toHaveValue(
    event,
  );
  await page.getByRole("spinbutton", { name: "Cost for task 1" }).fill("0");
  await page.getByRole("button", { name: "Apply scenario" }).click();
  await expect(page.getByRole("alert")).toContainText("Execution must be");
  await page.getByRole("spinbutton", { name: "Cost for task 1" }).fill("1");
  await page.getByRole("button", { name: "Apply scenario" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
test("presets, inheritance and compact layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(entry);
  const select = page.getByRole("combobox", { name: "Scenario", exact: true });
  for (const name of [
    "Harmonic periods",
    "Processor overload",
    "Constrained deadline",
    "MP-06 · contention",
    "Priority inversion",
  ]) {
    await select.selectOption({ label: name });
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Execution timeline" }),
    ).toBeVisible();
  }
  await page
    .getByRole("combobox", { name: "Mutex protocol" })
    .selectOption("inherit");
  await page.getByRole("button", { name: "Apply scenario" }).click();
  await expect(page.getByRole("row", { name: /^FP 0 / })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("trace and scenario export/import, guide and alternate timeline", async ({
  page,
}, info) => {
  await page.goto(entry);
  await page.getByRole("button", { name: "Show EDF timeline" }).click();
  await expect(
    page.getByRole("heading", { name: "Earliest deadline first timeline" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Expert" }).click();
  await expect(
    page.getByRole("heading", { name: "Schedulability analysis" }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export trace", exact: true }).click();
  const file = info.outputPath("trace.json");
  await (await download).saveAs(file);
  await page
    .getByRole("combobox", { name: "Scenario", exact: true })
    .selectOption({ label: "Priority inversion" });
  await page.locator("input[type=file]").setInputFiles(file);
  await expect(
    page.getByRole("heading", { name: "Deadline crossover", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Model notes" }).click();
  await expect(
    page.getByRole("heading", { name: "Reading the model" }),
  ).toBeVisible();
});
