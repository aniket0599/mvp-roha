import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signUp, uniqueEmail } from "./helpers";

// Smoke test: a brand-new member signs in with an email link (local Supabase +
// mail catcher), switches through the three tabs, and every screen passes axe.

async function expectNoSeriousAxeViolations(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, serious.map((v) => `${v.id}: ${v.help}`).join("\n")).toEqual([]);
}

test("sign-in screen is accessible", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { name: "huco" })).toBeVisible();
  await expectNoSeriousAxeViolations(page);
});

test("signed-out visitors go to sign-in", async ({ page }) => {
  await page.goto("/waves");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fwaves$/);
});

test("a new member signs in and switches tabs", async ({ page }) => {
  await signUp(page, uniqueEmail("smoke"), "Smokey");

  const nav = page.getByRole("navigation", { name: "Main" });
  const screens = [
    { tab: "Events", path: "/events", heading: "What's on" },
    { tab: "Waves", path: "/waves", heading: "No waves yet." },
    { tab: "You", path: "/you", heading: "How people see you." },
  ];

  for (const screen of screens) {
    await nav.getByRole("link", { name: screen.tab }).click();
    await expect(page).toHaveURL(screen.path);
    await expect(page.getByRole("heading", { level: 1, name: screen.heading })).toBeVisible();
    await expect(nav.getByRole("link", { name: screen.tab })).toHaveAttribute("aria-current", "page");
    await expectNoSeriousAxeViolations(page);
  }

  await page.goBack();
  await expect(page).toHaveURL("/waves");
  await page.goForward();
  await expect(page).toHaveURL("/you");
  await page.reload();
  await expect(page.getByRole("heading", { level: 2, name: /^Smokey, \d+$/ })).toBeVisible();
  await expect(page.getByText("Your first stamp comes the morning after your first event.")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto("/you");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fyou$/);
});
