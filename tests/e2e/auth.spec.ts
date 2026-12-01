import { expect, test } from "@playwright/test";
import { latestSignInLink, signIn, uniqueEmail } from "./helpers";
import { signInAs } from "./admin";

// Regression tests from sprint 00 QA round 1.

test("an email link works on a different device than the one that asked (B2)", async ({ page, browser }) => {
  const email = uniqueEmail("cross-device");
  await page.goto("/sign-in?next=%2Fwaves");
  const since = new Date(Date.now() - 1000);
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("Check your inbox.")).toBeVisible();

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const phonePage = await phone.newPage();
  await phonePage.goto(await latestSignInLink(email, since));
  // A new person: first run, with the requested page kept.
  await expect(phonePage).toHaveURL(/\/welcome\?next=%2Fwaves$/);
  await expect(phonePage.getByRole("heading", { level: 1, name: "Are you 18 or older?" })).toBeVisible();
  await phone.close();
});

test("a used link shows an error that clears once a new link is sent (B7)", async ({ page }) => {
  await page.goto("/sign-in?error=link");
  await expect(page.getByRole("alert").filter({ hasText: "expired or was already used" })).toBeVisible();
  await page.getByRole("textbox", { name: "Email" }).fill(uniqueEmail("resend"));
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("Check your inbox.")).toBeVisible();
  await expect(page.getByText("expired or was already used")).toHaveCount(0);
});

test("an invalid email shows an inline error", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("textbox", { name: "Email" }).fill("not-an-email");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Enter an email address" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveAttribute("aria-invalid", "true");
});

const HANA = "00000000-0000-0000-0000-000000000001";

/** Sets a profile name with the service role (test setup only). */
async function setName(userId: string, name: string) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/profiles?user_id=eq.${userId}`, {
    method: "PATCH",
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name }),
  });
  expect(res.ok).toBe(true);
}

test("the host screen never scrolls sideways at 390px, even with a long name (B4)", async ({ page }) => {
  await setName(HANA, "Hanamaritzabellawonderland");
  try {
    await signInAs(page, "hana@huco.test", "/host");
    await expect(page.getByRole("heading", { level: 1, name: "Your events" })).toBeVisible();
    for (const path of ["/host", "/host/events/e0000000-0000-0000-0000-000000000009"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  } finally {
    await setName(HANA, "Hana");
  }
});
