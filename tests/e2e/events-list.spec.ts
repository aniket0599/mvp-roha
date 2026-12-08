import { test, expect } from "@playwright/test";
import { signIn } from "./helpers";

test("past events are the same posters, after the upcoming ones, and still open", async ({ page }) => {
  await signIn(page, "cleo@huco.test");
  await expect(page.getByRole("heading", { name: "What's on", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Happened" })).toHaveCount(0);

  const items = page.locator("h1 + ul > li");
  const titles = await items.locator("h2").allInnerTexts();
  const supper = titles.findIndex((t) => /Supper No\. 4/.test(t));
  const chess = titles.findIndex((t) => /Chess in the Park/.test(t));
  expect(supper, "past event listed").toBeGreaterThanOrEqual(0);
  expect(chess, "upcoming before past").toBeLessThan(supper);

  // Same tile size for upcoming and past.
  const a = await items.nth(chess).locator("a > div").first().boundingBox();
  const b = await items.nth(supper).locator("a > div").first().boundingBox();
  expect(b!.width).toBe(a!.width);
  expect(b!.height).toBe(a!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await items.nth(supper).getByRole("link").click();
  await page.waitForURL(/\/e\/[a-z0-9]{8}$/);
  // A past event can't be requested.
  await expect(page.getByRole("button", { name: /request/i })).toHaveCount(0);
});
