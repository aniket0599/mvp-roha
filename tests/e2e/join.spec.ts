import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { admin, createEvent, signInAs } from "./admin";
import { signUp, uniqueEmail, waitForEmail } from "./helpers";

// Sprint 03: paying, requesting, host decisions, emails. Each test makes its own event.

const PNG = readFileSync("public/brand/icon-512.png");

/** Unique per call, so parallel and repeated runs never share a title, name or email. */
const uid = () => crypto.randomUUID().replace(/[^a-z]/g, "").slice(0, 6);

async function noSeriousAxe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, serious.map((v) => `${v.id}: ${v.help}`).join("\n")).toEqual([]);
}

async function requestRow(eventId: string, name: string) {
  const db = admin();
  const { data: p } = await db.from("profiles").select("user_id").eq("name", name).single();
  const { data } = await db.from("requests").select("id, status, approved_by, answer").eq("event_id", eventId).eq("user_id", p!.user_id);
  const ids = (data ?? []).map((r) => r.id);
  const { data: pays } = ids.length ? await db.from("payments").select("*").in("request_id", ids) : { data: [] };
  return { requests: data ?? [], payments: pays ?? [] };
}

test("a guest pays by UPI, adds the reference and sends a request; emails go to both", async ({ page, context }) => {
  const event = await createEvent({ title: `Pay night ${uid()}`, pricePaise: 80000, question: "Your favourite dish?" });
  const email = uniqueEmail("payer");
  const name = `Payer${uid()}`;
  await signUp(page, email, name, `/e/${event.code}`);

  await expect(page.getByRole("heading", { name: "₹800", level: 2 })).toBeVisible();
  // A touch screen gets one button per UPI app (a plain upi:// link can open WhatsApp).
  for (const name of ["GPay", "PhonePe", "Paytm"]) {
    const pay = page.getByRole("link", { name: `Pay in ${name}` });
    await expect(pay).toBeVisible();
    const href = (await pay.getAttribute("href"))!;
    expect(href).toMatch(/^upi:\/\/pay\?pa=hana\.test%40okaxis&pn=Hana&am=800\.00&cu=INR&tn=/);
    expect(decodeURIComponent(href.split("tn=")[1]).length).toBeLessThanOrEqual(50);
  }

  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy UPI ID and pay in any app" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("hana.test@okaxis");
  await expect(page.getByRole("status").filter({ hasText: "Open any UPI app, paste it and pay ₹800." })).toBeVisible();

  // Proof is required, and a reference is 12 digits.
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.locator("#reference-error")).toHaveText("Add the 12-digit UPI reference or a screenshot.");
  await expect(page.getByLabel("UPI reference (12 digits)")).toBeFocused();
  await page.getByLabel("UPI reference (12 digits)").fill("12345");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.locator("#reference-error")).toHaveText("A UPI reference is 12 digits.");
  await noSeriousAxe(page);

  const reference = `5${String(Date.now()).slice(-11)}`;
  await page.getByLabel("UPI reference (12 digits)").fill(`${reference.slice(0, 4)} ${reference.slice(4)}`);
  await page.getByLabel("Your favourite dish?").fill("Rajma chawal");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Request sent. Waiting for Hana.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Request sent. Waiting for Hana.")).toBeVisible();

  const { requests, payments } = await requestRow(event.id, name);
  expect(requests).toHaveLength(1);
  expect(requests[0].status).toBe("requested");
  expect(requests[0].answer).toBe("Rajma chawal");
  expect(payments).toHaveLength(1);
  expect(payments[0]).toMatchObject({ amount_paise: 80000, status: "pending", upi_reference: reference });

  const received = await waitForEmail(email, "Request sent");
  expect(received.from).toBe("huco <hello@huco.space>");
  expect(received.text).toContain("Hana");
  expect(received.text).not.toContain("{{");
  const forHost = await waitForEmail("hana@huco.test", `New request for ${await titleOf(event.id)}`);
  expect(forHost.text).toContain(name);
  expect(forHost.text).toContain(reference);
});

async function titleOf(id: string): Promise<string> {
  const { data } = await admin().from("events").select("title").eq("id", id).single();
  return data!.title as string;
}

test("a screenshot alone is enough proof", async ({ page }) => {
  const event = await createEvent({ title: `Shot night ${uid()}`, pricePaise: 50000 });
  const name = `Shot${uid()}`;
  await signUp(page, uniqueEmail("shot"), name, `/e/${event.code}`);
  await page.locator("#screenshot").setInputFiles({ name: "paid.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("img", { name: "Your payment screenshot" })).toBeVisible();
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Request sent. Waiting for Hana.")).toBeVisible();
  const { payments } = await requestRow(event.id, name);
  expect(payments[0].upi_reference).toBeNull();
  expect(payments[0].screenshot_path).toMatch(new RegExp(`^${event.id}/[0-9a-f-]{36}/`));
});

test("a free event with approval off lets people in at once, up to capacity", async ({ page, browser }) => {
  const event = await createEvent({ title: `Free walk ${uid()}`, pricePaise: 0, approval: "auto", capacity: 2 });
  const email = uniqueEmail("walker");
  await signUp(page, email, `Walker${uid()}`, `/e/${event.code}`);
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("You're in", { exact: true })).toBeVisible();
  await expect(page.getByText("Address Free walk", { exact: false })).toBeVisible();
  const inEmail = await waitForEmail(email, "You're in");
  expect(inEmail.text).toContain(`Address ${await titleOf(event.id)}`);

  const second = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p2 = await second.newPage();
  await signUp(p2, uniqueEmail("walker2"), `Walkertwo${uid()}`, `/e/${event.code}`);
  await p2.getByRole("button", { name: "Send request" }).click();
  await expect(p2.getByText("You're in", { exact: true })).toBeVisible();
  await expect(p2.getByRole("heading", { name: "Who's going" })).toBeVisible();

  const third = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p3 = await third.newPage();
  await signUp(p3, uniqueEmail("walker3"), `Walkerthree${uid()}`, `/e/${event.code}`);
  await expect(p3.getByText("All spots are taken.")).toBeVisible();
});

test("the host approves one request and declines another after refunding", async ({ page, browser }) => {
  const event = await createEvent({ title: `Decide night ${uid()}`, pricePaise: 80000 });
  const people: { email: string; name: string }[] = [];
  for (const tag of ["keep", "skip"]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    const person = { email: uniqueEmail(tag), name: `${tag === "keep" ? "Keep" : "Skip"}${uid()}` };
    await signUp(p, person.email, person.name, `/e/${event.code}`);
    await p.getByLabel("UPI reference (12 digits)").fill(`${tag === "keep" ? 6 : 7}${String(Date.now()).slice(-11)}`);
    await p.getByRole("button", { name: "Send request" }).click();
    await expect(p.getByText("Request sent. Waiting for Hana.")).toBeVisible();
    people.push(person);
    await ctx.close();
  }
  const [keep, skip] = people;

  await signInAs(page, "hana@huco.test", `/host/events/${event.id}`);
  await page.getByRole("button", { name: `Approve ${keep.name}` }).click();
  await expect(page.getByRole("region", { name: /Going/ })).toContainText(keep.name);
  const inEmail = await waitForEmail(keep.email, "You're in");
  expect(inEmail.text).toContain(`Venue ${await titleOf(event.id)}`);
  expect((await requestRow(event.id, keep.name)).payments[0]).toMatchObject({ status: "paid", confirmed_by: "host" });

  await page.getByRole("button", { name: `Decline ${skip.name}` }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(`Refunded ₹800 to ${skip.name}?`);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect((await requestRow(event.id, skip.name)).requests[0].status).toBe("requested");
  await page.getByRole("button", { name: `Decline ${skip.name}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Yes, decline" }).click();
  await expect(page.getByRole("button", { name: `Decline ${skip.name}` })).toHaveCount(0);
  const declined = await waitForEmail(skip.email, "About");
  expect(declined.text).toContain("refunded you ₹800");
  const { requests, payments } = await requestRow(event.id, skip.name);
  expect(requests[0].status).toBe("declined");
  expect(payments[0].status).toBe("refunded");
  await noSeriousAxe(page);
});

test("full and past events say so; the flush endpoint needs its secret", async ({ page, request }) => {
  await signInAs(page, "sam@huco.test");
  await page.goto(`/e/${(await admin().from("events").select("code").eq("id", "e0000000-0000-0000-0000-000000000011").single()).data!.code}`);
  await expect(page.getByText("All spots are taken.")).toBeVisible();
  await page.goto(`/e/${(await admin().from("events").select("code").eq("id", "e0000000-0000-0000-0000-000000000001").single()).data!.code}`);
  await expect(page.getByText("This event has happened.")).toBeVisible();

  expect((await request.post("/api/outbox/flush")).status()).toBe(401);
  const ok = await request.post("/api/outbox/flush", { headers: { Authorization: `Bearer ${process.env.OUTBOX_SECRET}` } });
  expect(ok.status()).toBe(200);
});

test("the welcome email goes out on its own after first run (B2)", async ({ page }) => {
  const email = uniqueEmail("welcome");
  const name = `Wel${uid()}`;
  await signUp(page, email, name, "/events");
  const welcome = await waitForEmail(email, "Welcome to huco");
  expect(welcome.subject).toBe(`Welcome to huco, ${name}`);
});

test("two hosts' tabs approving the last spot at once leave one in (criterion 8)", async ({ browser }) => {
  const event = await createEvent({ title: `Race night ${uid()}`, pricePaise: 80000, capacity: 3 });
  const names: string[] = [];
  for (const [i, tag] of ["racea", "raceb", "racec"].entries()) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    const name = `${tag}${uid()}`;
    await signUp(p, uniqueEmail(tag), name, `/e/${event.code}`);
    await p.getByLabel("UPI reference (12 digits)").fill(`${i + 1}${String(Date.now()).slice(-11)}`);
    await p.getByRole("button", { name: "Send request" }).click();
    await expect(p.getByText("Request sent. Waiting for Hana.")).toBeVisible();
    names.push(name);
    await ctx.close();
  }
  const db = admin();
  // One person in, then capacity 2 (the service role): one spot left, two people waiting.
  const host = await browser.newContext();
  const first = await host.newPage();
  await signInAs(first, "hana@huco.test", `/host/events/${event.id}`);
  await first.getByRole("button", { name: `Approve ${names[0]}` }).click();
  await expect(first.getByRole("region", { name: /Going/ })).toContainText(names[0]);
  const { error } = await db.from("events").update({ capacity: 2 }).eq("id", event.id);
  expect(error).toBeNull();

  const tabs = await Promise.all(
    [0, 1].map(async () => {
      const ctx = await browser.newContext();
      const p = await ctx.newPage();
      await signInAs(p, "hana@huco.test", `/host/events/${event.id}`);
      return p;
    }),
  );
  await Promise.all([
    tabs[0].getByRole("button", { name: `Approve ${names[1]}` }).click(),
    tabs[1].getByRole("button", { name: `Approve ${names[2]}` }).click(),
  ]);
  await expect
    .poll(async () => (await db.from("requests").select("id").eq("event_id", event.id).eq("status", "in")).data?.length)
    .toBe(2);
  await new Promise((r) => setTimeout(r, 1500));
  expect((await db.from("requests").select("id").eq("event_id", event.id).eq("status", "in")).data?.length).toBe(2);
  // The tab that lost says so instead of failing silently.
  await expect
    .poll(async () => (await tabs[0].getByText("The event is full.").count()) + (await tabs[1].getByText("The event is full.").count()))
    .toBeGreaterThan(0);
});

test("a decline in a stale tab says the guest is already in (B3)", async ({ browser }) => {
  const event = await createEvent({ title: `Stale night ${uid()}`, pricePaise: 80000 });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const guest = await ctx.newPage();
  const name = `Stale${uid()}`;
  await signUp(guest, uniqueEmail("stale"), name, `/e/${event.code}`);
  await guest.getByLabel("UPI reference (12 digits)").fill(`4${String(Date.now()).slice(-11)}`);
  await guest.getByRole("button", { name: "Send request" }).click();
  await expect(guest.getByText("Request sent. Waiting for Hana.")).toBeVisible();

  const [a, b] = await Promise.all(
    [0, 1].map(async () => {
      const c = await browser.newContext();
      const p = await c.newPage();
      await signInAs(p, "hana@huco.test", `/host/events/${event.id}`);
      return p;
    }),
  );
  await a.getByRole("button", { name: `Approve ${name}` }).click();
  await expect(a.getByRole("region", { name: /Going/ })).toContainText(name);
  await b.getByRole("button", { name: `Decline ${name}` }).click();
  await b.getByRole("dialog").getByRole("button", { name: "Yes, decline" }).click();
  await expect(b.getByText(/Already approved in another tab: they're in/)).toBeVisible();
});
