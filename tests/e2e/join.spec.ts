import { expect, test, type Browser, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { admin, createEvent, signInAs } from "./admin";
import { signUp, uniqueEmail, waitForEmail } from "./helpers";

// Sprint 05: approve first, then pay. Each test makes its own event. Host-name text is matched
// loosely: a parallel profile test renames Hana for a moment.

const PNG = readFileSync("public/brand/icon-512.png");

/** Unique per call, so parallel and repeated runs never share a title, name or email. */
const uid = () => crypto.randomUUID().replace(/[^a-z]/g, "").slice(0, 6);
const ref12 = (lead: number) => `${lead}${String(Date.now()).slice(-11)}`;

async function noSeriousAxe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, serious.map((v) => `${v.id}: ${v.help}`).join("\n")).toEqual([]);
}

async function userId(name: string): Promise<string> {
  const { data } = await admin().from("profiles").select("user_id").eq("name", name).single();
  return data!.user_id as string;
}

async function requestRow(eventId: string, name: string) {
  const db = admin();
  const { data } = await db.from("requests").select("id, status, approved_by, answer").eq("event_id", eventId).eq("user_id", await userId(name));
  const ids = (data ?? []).map((r) => r.id);
  const { data: pays } = ids.length ? await db.from("payments").select("*").in("request_id", ids) : { data: [] };
  return { requests: data ?? [], payments: pays ?? [] };
}

async function outboxCount(name: string, template: string): Promise<number> {
  const { data } = await admin().from("notification_outbox").select("id").eq("user_id", await userId(name)).eq("template", template);
  return data?.length ?? 0;
}

/** A guest who signed up and requested a paid event with an Instagram handle. */
async function requester(browser: Browser, eventCode: string, tag: string) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  const person = { email: uniqueEmail(tag), name: `${tag[0].toUpperCase()}${tag.slice(1)}${uid()}`, page };
  await signUp(page, person.email, person.name, `/e/${eventCode}`);
  await page.getByLabel("Instagram handle").fill(`@${tag}.${uid()}`);
  await page.getByRole("button", { name: "Request to join" }).click();
  await expect(page.getByText(/Waiting for \S+ to approve/)).toBeVisible();
  return person;
}

async function hostTab(browser: Browser, eventId: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await signInAs(page, "hana@huco.test", `/host/events/${eventId}`);
  return page;
}

test("paid: request with a link → host approves → guest pays → host confirms → in; emails at each step", async ({ page, browser }) => {
  const event = await createEvent({ title: `Pay night ${uid()}`, pricePaise: 80000, question: "Your favourite dish?" });
  const email = uniqueEmail("payer");
  const name = `Payer${uid()}`;
  await signUp(page, email, name, `/e/${event.code}`);

  // Step 1: request. A paid request needs a link (only the host sees it); nothing about paying yet.
  await expect(page.getByRole("button", { name: "Request to join" })).toBeVisible();
  expect(await page.content()).not.toMatch(/upi:\/\/|hana\.test@okaxis/);
  await page.getByLabel("Your favourite dish?").fill("Rajma chawal");
  await page.getByRole("button", { name: "Request to join" }).click();
  await expect(page.locator("#instagram-error")).toHaveText("Add your Instagram or LinkedIn. Only the host sees it.");
  await expect(page.getByLabel("Instagram handle")).toBeFocused();
  await page.getByLabel("Instagram handle").fill("instagram.com/Payer.Person/");
  await page.getByRole("button", { name: "Request to join" }).dblclick();
  await expect(page.getByText(/Waiting for \S+ to approve/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Meet your host" })).toContainText("Verified host");
  await expect(page.getByRole("link", { name: /^See .+\'s profile$/ })).toHaveAttribute("href", /\/hosts\/0{8}-/);
  await expect(page.getByRole("heading", { name: "What to expect" })).toBeVisible();
  await expect(page.getByTestId("venue")).toHaveCount(0);
  expect(await page.content()).not.toMatch(/upi:\/\/|hana\.test@okaxis|Address Pay night/);
  expect((await requestRow(event.id, name)).requests).toHaveLength(1);
  expect(await outboxCount(name, "request_received")).toBe(1);
  await waitForEmail(email, "Request sent");
  await noSeriousAxe(page);

  // Step 2: the host sees the answer and the link, and approves (holds a seat).
  const host = await hostTab(browser, event.id);
  const requests = host.getByRole("region", { name: /^Requests/ });
  await expect(requests).toContainText("Rajma chawal");
  await expect(requests.getByRole("link", { name: "@payer.person on Instagram" })).toHaveAttribute("href", "https://instagram.com/payer.person");
  await expect(host.getByRole("region", { name: /Payment to check/ }).getByRole("heading")).toContainText("0");
  await host.getByRole("button", { name: `Approve ${name}` }).dblclick();
  const awaiting = host.getByRole("region", { name: /awaiting payment/ });
  await expect(awaiting).toContainText(name);
  await expect(awaiting).toContainText("Approved under an hour ago");
  expect(await outboxCount(name, "approved_pay")).toBe(1);
  const approvedMail = await waitForEmail(email, "You're approved");
  expect(approvedMail.text).toContain("Pay ₹800 to lock your seat");

  // Step 3: the guest pays (touch screen: app buttons) and sends proof.
  await page.reload();
  await expect(page.getByText("You're approved!")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pay ₹800" })).toBeVisible();
  await expect(page.getByText(/Pay within 24 hours or \S+ may release your seat/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Pay in GPay" })).toHaveAttribute("href", /^upi:\/\/pay\?pa=hana\.test%40okaxis&pn=Hana&am=800\.00/);
  await page.getByLabel("UPI reference (12 digits)").fill("12345");
  await page.getByRole("button", { name: "Send payment" }).click();
  await expect(page.locator("#reference-error")).toHaveText("A UPI reference is 12 digits.");
  const reference = ref12(5);
  await page.getByLabel("UPI reference (12 digits)").fill(`${reference.slice(0, 4)} ${reference.slice(4)}`);
  await page.getByRole("button", { name: "Send payment" }).dblclick();
  await expect(page.getByText(/Payment sent\. \S+ will confirm shortly\./)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Payment sent\. \S+ will confirm shortly\./)).toBeVisible();
  expect(await outboxCount("Hana", "payment_submitted")).toBeGreaterThan(0);
  await noSeriousAxe(page);

  // Step 4: the host checks the reference and confirms.
  await host.reload();
  const toCheck = host.getByRole("region", { name: /Payment to check/ });
  await expect(toCheck).toContainText(reference);
  await toCheck.getByRole("button", { name: "Confirm payment" }).dblclick();
  await expect(host.getByRole("region", { name: /^In/ })).toContainText(name);
  const inMail = await waitForEmail(email, "You're in");
  expect(inMail.text).toContain(`Venue Pay night`);
  expect(await outboxCount(name, "you_are_in")).toBe(1);
  const { requests: rows, payments } = await requestRow(event.id, name);
  expect(rows[0]).toMatchObject({ status: "in", approved_by: "host" });
  expect(payments).toHaveLength(1);
  expect(payments[0]).toMatchObject({ status: "paid", confirmed_by: "host", upi_reference: reference, amount_paise: 80000 });

  await page.reload();
  await expect(page.getByText("You're in", { exact: true })).toBeVisible();
  await expect(page.getByTestId("venue")).toContainText("Address Pay night");

  // Every step left its analytics row.
  const { data: events } = await admin().from("analytics_events").select("name").in("user_id", [await userId(name), await userId("Hana")]);
  const names = new Set((events ?? []).map((e) => e.name));
  for (const n of ["socials_saved", "request_sent", "request_approved", "payment_submitted", "payment_confirmed"]) expect(names, n).toContain(n);
  await noSeriousAxe(host);
});

test("proof: a screenshot alone is enough; a reused reference and a wrong file get inline errors", async ({ browser }) => {
  const event = await createEvent({ title: `Shot night ${uid()}`, pricePaise: 50000 });
  const a = await requester(browser, event.code, "shota");
  const b = await requester(browser, event.code, "shotb");
  await admin().from("requests").update({ status: "approved_unpaid", approved_by: "host", approved_at: new Date().toISOString() }).eq("event_id", event.id);

  await a.page.reload();
  await a.page.locator("#screenshot").setInputFiles({ name: "paid.png", mimeType: "image/png", buffer: PNG });
  await expect(a.page.getByRole("img", { name: "Your payment screenshot" })).toBeVisible();
  await a.page.getByRole("button", { name: "Send payment" }).click();
  await expect(a.page.getByText(/Payment sent/)).toBeVisible();
  const { payments } = await requestRow(event.id, a.name);
  expect(payments[0].upi_reference).toBeNull();
  expect(payments[0].screenshot_path).toMatch(new RegExp(`^${event.id}/[0-9a-f-]{36}/`));
  // Correcting the proof: add a reference to the same payment.
  const reference = ref12(6);
  await a.page.getByText("Fix your reference or screenshot").click();
  await a.page.getByLabel("UPI reference (12 digits)").fill(reference);
  await a.page.getByRole("button", { name: "Send corrected payment" }).click();
  await expect.poll(async () => (await requestRow(event.id, a.name)).payments[0].upi_reference).toBe(reference);

  await b.page.reload();
  await b.page.locator("#screenshot").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(b.page.locator("#screenshot-error")).toHaveText("Use a JPG, PNG, WebP or HEIC image.");
  await b.page.locator("#screenshot").setInputFiles({ name: "big.png", mimeType: "image/png", buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
  await expect(b.page.locator("#screenshot-error")).toHaveText("That image is over 5 MB. Use a smaller screenshot.");
  await b.page.getByLabel("UPI reference (12 digits)").fill(reference);
  await b.page.getByRole("button", { name: "Send payment" }).click();
  await expect(b.page.locator("#reference-error")).toHaveText(/already used for this event/);
  expect((await requestRow(event.id, b.name)).requests[0].status).toBe("approved_unpaid");
});

test("decline before any payment is kind; release asks first after a payment was sent", async ({ browser }) => {
  const event = await createEvent({ title: `Decide night ${uid()}`, pricePaise: 80000 });
  const skip = await requester(browser, event.code, "skip");
  const keep = await requester(browser, event.code, "keep");
  const host = await hostTab(browser, event.id);

  await host.getByRole("button", { name: `Decline ${skip.name}` }).click();
  await expect(host.getByText(`Declined or released (1)`)).toBeVisible();
  const declined = await waitForEmail(skip.email, "About");
  expect(declined.text).toContain("Thank you for asking");
  expect(declined.text).not.toMatch(/refund/i);
  await skip.page.reload();
  await expect(skip.page.getByText(/couldn\'t fit you in this time\./)).toBeVisible();

  await host.getByRole("button", { name: `Approve ${keep.name}` }).click();
  await expect(host.getByRole("region", { name: /awaiting payment/ })).toContainText(keep.name);
  await keep.page.reload();
  await keep.page.getByLabel("UPI reference (12 digits)").fill(ref12(7));
  await keep.page.getByRole("button", { name: "Send payment" }).click();
  await expect(keep.page.getByText(/Payment sent/)).toBeVisible();

  await host.reload();
  await host.getByRole("region", { name: /Payment to check/ }).getByRole("button", { name: "Release seat" }).click();
  const dialog = host.getByRole("dialog");
  await expect(dialog).toContainText(`You didn't find ₹800 from ${keep.name} in your UPI app?`);
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect((await requestRow(event.id, keep.name)).requests[0].status).toBe("payment_submitted");
  await host.getByRole("region", { name: /Payment to check/ }).getByRole("button", { name: "Release seat" }).click();
  await host.getByRole("dialog").getByRole("button", { name: "Release seat" }).click();
  await expect(host.getByText(`Declined or released (2)`)).toBeVisible();
  const released = await waitForEmail(keep.email, "Your seat at");
  expect(released.text).not.toMatch(/refund/i);
  expect(released.text).not.toMatch(/@/);
  const { requests, payments } = await requestRow(event.id, keep.name);
  expect(requests[0].status).toBe("released");
  expect(payments[0].status).toBe("void");
  await keep.page.reload();
  await expect(keep.page.getByText(/released your seat/)).toBeVisible();
  await expect(keep.page.getByRole("button", { name: "Send payment" })).toHaveCount(0);
  await noSeriousAxe(host);
});

test("two host tabs approving the last seat at once: one wins, the other says it's full", async ({ browser }) => {
  const event = await createEvent({ title: `Race night ${uid()}`, pricePaise: 80000, capacity: 2 });
  const a = await requester(browser, event.code, "racea");
  const b = await requester(browser, event.code, "raceb");
  const c = await requester(browser, event.code, "racec");
  const first = await hostTab(browser, event.id);
  await first.getByRole("button", { name: `Approve ${a.name}` }).click();
  await expect(first.getByRole("region", { name: /awaiting payment/ })).toContainText(a.name);

  const tabs = await Promise.all([hostTab(browser, event.id), hostTab(browser, event.id)]);
  await Promise.all([
    tabs[0].getByRole("button", { name: `Approve ${b.name}` }).click(),
    tabs[1].getByRole("button", { name: `Approve ${c.name}` }).click(),
  ]);
  const db = admin();
  await expect.poll(async () => (await db.from("requests").select("id").eq("event_id", event.id).eq("status", "approved_unpaid")).data?.length).toBe(2);
  await new Promise((r) => setTimeout(r, 1500));
  expect((await db.from("requests").select("id").eq("event_id", event.id).eq("status", "approved_unpaid")).data?.length).toBe(2);
  await expect
    .poll(async () => (await tabs[0].getByText("The event is full.").count()) + (await tabs[1].getByText("The event is full.").count()))
    .toBeGreaterThan(0);
});

test("a stale tab names what happened and changes nothing", async ({ browser }) => {
  const event = await createEvent({ title: `Stale night ${uid()}`, pricePaise: 80000 });
  const guest = await requester(browser, event.code, "stale");
  await admin().from("requests").update({ status: "approved_unpaid", approved_by: "host", approved_at: new Date().toISOString() }).eq("event_id", event.id);
  await guest.page.reload();
  await guest.page.getByLabel("UPI reference (12 digits)").fill(ref12(8));
  await guest.page.getByRole("button", { name: "Send payment" }).click();
  await expect(guest.page.getByText(/Payment sent/)).toBeVisible();

  const [a, b] = await Promise.all([hostTab(browser, event.id), hostTab(browser, event.id)]);
  await a.getByRole("region", { name: /Payment to check/ }).getByRole("button", { name: "Release seat" }).click();
  await a.getByRole("dialog").getByRole("button", { name: "Release seat" }).click();
  await expect(a.getByText("Declined or released (1)")).toBeVisible();
  await b.getByRole("button", { name: "Confirm payment" }).click();
  await expect(b.getByText(`${guest.name}'s seat was already released.`)).toBeVisible();
  expect((await requestRow(event.id, guest.name)).requests[0].status).toBe("released");
});

test("free with approval off: in at once, up to capacity; links stay private from other guests", async ({ page, browser }) => {
  const event = await createEvent({ title: `Free walk ${uid()}`, pricePaise: 0, approval: "auto", capacity: 2 });
  const email = uniqueEmail("walker");
  const name = `Walker${uid()}`;
  await signUp(page, email, name, `/e/${event.code}`);
  // The first walker has private links and a weekends line.
  const id = await userId(name);
  await admin().from("member_contacts").upsert({ user_id: id, instagram: "secret.walker", linkedin: "https://www.linkedin.com/in/secret-walker" });
  await admin().from("profiles").update({ weekends: "On a long walk" }).eq("user_id", id);
  await expect(page.getByLabel("Instagram handle")).toHaveCount(0); // free events ask for no link
  await page.getByRole("button", { name: "Request to join" }).click();
  await expect(page.getByText("You're in", { exact: true })).toBeVisible();
  const inEmail = await waitForEmail(email, "You're in");
  expect(inEmail.text).toContain("Address Free walk");

  const second = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p2 = await second.newPage();
  const responses: string[] = [];
  p2.on("response", async (r) => {
    if (r.url().includes("localhost")) responses.push(await r.text().catch(() => ""));
  });
  await signUp(p2, uniqueEmail("walker2"), `Walkertwo${uid()}`, `/e/${event.code}`);
  await p2.getByRole("button", { name: "Request to join" }).click();
  await expect(p2.getByRole("heading", { name: "Who's going" })).toBeVisible();
  const going = p2.getByRole("region", { name: "Who's going" });
  await expect(going).toContainText(name);
  await expect(going).toContainText("Weekends: On a long walk");
  await p2.reload();
  const html = await p2.content();
  expect(html).not.toContain("secret.walker");
  expect(html).not.toContain("secret-walker");
  expect(responses.join("\n")).not.toMatch(/secret[.-]walker/);

  const third = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p3 = await third.newPage();
  await signUp(p3, uniqueEmail("walker3"), `Walkerthree${uid()}`, `/e/${event.code}`);
  await expect(p3.getByText("All spots are taken.")).toBeVisible();
});

test("free with approval on: approve is straight in", async ({ browser }) => {
  const event = await createEvent({ title: `Free chess ${uid()}`, pricePaise: 0, approval: "host" });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const guest = await ctx.newPage();
  const email = uniqueEmail("chess");
  const name = `Chess${uid()}`;
  await signUp(guest, email, name, `/e/${event.code}`);
  await guest.getByRole("button", { name: "Request to join" }).click();
  await expect(guest.getByText(/Waiting for \S+ to approve/)).toBeVisible();
  const host = await hostTab(browser, event.id);
  await host.getByRole("button", { name: `Approve ${name}` }).click();
  await expect(host.getByRole("region", { name: /^In/ })).toContainText(name);
  await waitForEmail(email, "You're in");
  expect(await outboxCount(name, "approved_pay")).toBe(0);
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
