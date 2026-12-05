import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
test("Perceptual Inspector shares the workbench cursor and unmounts muted", async ({
  page,
}) => {
  await page.goto(
    process.env.CHRONOS_FILE
      ? pathToFileURL(process.env.CHRONOS_FILE).href
      : "/",
  );
  const fold = page.getByText("Perceptual Inspector · state & sound");
  await fold.click();
  const slider = page.getByLabel("Inspect event index");
  await slider.press("End");
  await expect(page.getByLabel("Replay event")).toHaveValue(
    await slider.inputValue(),
  );
  await page.getByLabel("Replay event").press("Home");
  await expect(slider).toHaveValue("0");
  await expect(page.locator(".evname")).toHaveText("release");
  await page.getByText("Enable sound").click();
  await expect(page.getByRole("button", { name: "Mute" })).toBeVisible();
  await fold.click();
  await expect(slider).toHaveCount(0);
  await fold.click();
  await expect(page.getByText("Hear event")).toBeDisabled();
});
