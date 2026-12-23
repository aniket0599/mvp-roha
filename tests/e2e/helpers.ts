import { expect, type Locator, type Page } from "@playwright/test";

const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

type MailpitSearch = { messages: { ID: string; Created: string }[] };

/** Waits for the newest sign-in email to `email` sent after `since`, and returns its link. */
export async function latestSignInLink(email: string, since: Date): Promise<string> {
  let link: string | null = null;
  await expect
    .poll(
      async () => {
        const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}&limit=1`);
        const { messages } = (await res.json()) as MailpitSearch;
        const message = messages[0];
        if (!message || new Date(message.Created) < since) return false;
        const full = (await (await fetch(`${MAILPIT}/api/v1/message/${message.ID}`)).json()) as { HTML: string };
        const href = /href="([^"]+token_hash[^"]+)"/.exec(full.HTML)?.[1];
        link = href ? href.replaceAll("&amp;", "&") : null;
        return Boolean(link);
      },
      { timeout: 20_000, message: `sign-in email to ${email}` },
    )
    .toBe(true);
  return link!;
}

/**
 * Signs in through /sign-in with an email link from the local mail catcher
 * (EMAIL_SIGNIN=on). Seeded people land on `next`; new people land on /welcome.
 */
export async function signIn(page: Page, email: string, next = "/events", landOn = next): Promise<void> {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  const since = new Date(Date.now() - 1000);
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("Check your inbox.")).toBeVisible();
  await page.goto(await latestSignInLink(email, since));
  await page.waitForURL((url) => url.pathname === landOn);
}

/** A brand-new member: signs in, confirms 18+, fills the profile, lands on `next`. */
export async function signUp(page: Page, email: string, name: string, next = "/events"): Promise<void> {
  await signIn(page, email, next, "/welcome");
  await page.getByRole("button", { name: "I'm 18 or older" }).click();
  await page.getByLabel("First name").fill(name);
  await page.getByLabel("Your one-line pitch").fill("Plays the ukulele badly");
  await page.getByRole("button", { name: "Next" }).click();
  await fillDetails(page);
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await page.waitForURL((url) => url.pathname === next);
}

export const interest = (page: Page, name: string): Locator => page.getByRole("button", { name, exact: true });

/** "About you": a birthday and one interest. */
export async function fillDetails(page: Page, birthday = "1998-03-14", interests = ["Baking"]): Promise<void> {
  await page.getByLabel("Birthday").fill(birthday);
  for (const name of interests) await interest(page, name).click();
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@huco.test`;
}

type MailpitMessage = { ID: string; Subject: string; From: { Name: string; Address: string } };

/** Waits for an email to `to` whose subject contains `subject`; returns its text and HTML. */
export async function waitForEmail(to: string, subject: string): Promise<{ subject: string; from: string; text: string; html: string }> {
  let found: MailpitMessage | null = null;
  await expect
    .poll(
      async () => {
        const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}&limit=50`);
        const { messages } = (await res.json()) as { messages: MailpitMessage[] };
        found = messages.find((m) => m.Subject.includes(subject)) ?? null;
        return Boolean(found);
      },
      { timeout: 20_000, message: `email "${subject}" to ${to}` },
    )
    .toBe(true);
  const m = found as unknown as MailpitMessage;
  const full = (await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()) as { Text: string; HTML: string };
  return { subject: m.Subject, from: `${m.From.Name} <${m.From.Address}>`, text: full.Text, html: full.HTML };
}
