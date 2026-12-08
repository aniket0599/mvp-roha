import { test, expect } from "@playwright/test";
import { signIn } from "./helpers";

test("past events sit below the upcoming ones, quietly, and still open", async ({ page }) => {
  await signIn(page, "sam@huco.test");
  await expect(page.getByRole("heading", { name: "What's on", level: 1 })).toBeVisible();
  const happened = page.getByRole("region", { name: "Happened" });
  await expect(happened).toBeVisible();
  const supper = happened.getByRole("link", { name: /Supper No\. 4/ });
  await expect(supper).toBeVisible();

  // Below every upcoming poster.
  const lastPoster = await page.locator("h1 + ul > li").last().boundingBox();
  const happenedBox = await happened.boundingBox();
  expect(happenedBox!.y).toBeGreaterThan(lastPoster!.y + lastPoster!.height);
  // Rows are tappable (44pt) and nothing scrolls sideways.
  expect((await supper.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await supper.click();
  await expect(page.getByText("This event has happened.")).toBeVisible();
});
