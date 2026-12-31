import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Public pages Google's brand reviewers and new members read before signing in:
// home, privacy and terms load signed out, link to each other, and pass axe.

async function noSeriousAxe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, serious.map((v) => `${v.id}: ${v.help}`).join("\n")).toEqual([]);
}

test("the home page explains huco to signed-out visitors and links to sign-in, privacy and terms", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: "huco" })).toBeVisible();
  await expect(page.getByText("Small events, the same faces, real friends.")).toBeVisible();
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  await expect(footer.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
  await expect(footer.getByRole("link", { name: "hello@huco.space" })).toHaveAttribute("href", "mailto:hello@huco.space");
  await noSeriousAxe(page);
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("sign-in says continuing means agreeing, with working links", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByText("By continuing, you agree to our Terms and Privacy notice.")).toBeVisible();
  await page.getByRole("link", { name: "Privacy notice" }).click();
  await expect(page).toHaveURL("/privacy");
  await page.goBack();
  await page.getByRole("link", { name: "Terms" }).click();
  await expect(page).toHaveURL("/terms");
});

for (const { path, title } of [
  { path: "/privacy", title: "Privacy" },
  { path: "/terms", title: "Terms" },
]) {
  test(`${title}: signed out, no placeholders, every contents link lands on its section, accessible`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByText(`Last updated ${path === "/privacy" ? "31" : "5"} December 2026`)).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "In plain words" })).toBeVisible();

    const text = await page.locator("body").innerText();
    expect(text).not.toContain("[");
    expect(text).not.toMatch(/to be added/i);
    expect(text).toContain("Aniket Chaudhary");
    expect(text).toContain("within 24 hours");
    expect(text).toContain("within 15 days");
    expect(text).toContain("Data Protection Board of India");

    // Headings go h1 → h2 with no skipped levels.
    const levels = await page.locator("h1, h2, h3, h4").evaluateAll((els) => els.map((e) => Number(e.tagName[1])));
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);

    const anchors = page.getByRole("navigation", { name: "Contents" }).getByRole("link");
    const count = await anchors.count();
    expect(count).toBeGreaterThan(10);
    for (let i = 0; i < count; i++) {
      const href = (await anchors.nth(i).getAttribute("href"))!;
      expect(href).toMatch(/^#[a-z0-9-]+$/);
      await expect(page.locator(href)).toHaveCount(1);
    }
    await anchors.last().click();
    await expect(page.locator((await anchors.last().getAttribute("href"))!)).toBeInViewport();

    await expect(page.getByRole("link", { name: "huco home" })).toHaveAttribute("href", "/");
    await noSeriousAxe(page);
  });
}

test("privacy names the Google data, its limits and the Limited Use policy", async ({ page }) => {
  await page.goto("/privacy");
  const google = page.locator("#google-user-data");
  await expect(google).toContainText("only your name, email address and profile photo");
  await expect(google).toContainText("never use it to train AI models");
  await expect(google.getByRole("link", { name: "Google API Services User Data Policy" })).toHaveAttribute(
    "href",
    "https://developers.google.com/terms/api-services-user-data-policy",
  );
  await expect(google).toContainText("Limited Use requirements");
});
