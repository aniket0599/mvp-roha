import { readFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { E2, E9, E9_ADDRESS, E9_UPI, E9_VENUE, admin, codeOf, signInAs } from "./admin";

const JPEG = readFileSync("supabase/seed-assets/e3-cover.jpg");

async function noSeriousAxe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, serious.map((v) => `${v.id}: ${v.help}`).join("\n")).toEqual([]);
}

async function pageAs(browser: Browser, email: string | null): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  if (email) await signInAs(page, email);
  return page;
}

/** Page HTML plus its RSC payload, as this person gets them. */
async function htmlAndRsc(page: Page, path: string): Promise<string> {
  const html = await (await page.request.get(path)).text();
  const rsc = await (await page.request.get(path, { headers: { RSC: "1" } })).text();
  return html + rsc;
}

/**
 * The one difference the sprint 03 contract allows between the host's preview and a guest's
 * view: the guest's first name in the UPI note (`tn=`), and so the QR code that encodes it.
 */
const normalise = (html: string) =>
  html
    .replace(/tn=[^"&]*/g, "tn=NOTE")
    .replace(/(aria-label="QR code to pay[^"]*"[^>]*>)<svg[\s\S]*?<\/svg>/g, "$1<svg>QR</svg>");

test("preview equals the guest page, in both modes (criterion 9)", async ({ browser }) => {
  const code = await codeOf(E9);
  const hana = await pageAs(browser, "hana@huco.test");
  const sam = await pageAs(browser, "sam@huco.test");
  const maya = await pageAs(browser, "maya@huco.test");

  for (const width of [390, 1280]) {
    for (const p of [hana, sam, maya]) await p.setViewportSize({ width, height: 900 });
    await hana.goto(`/host/events/${E9}/preview?as=guest`);
    await sam.goto(`/e/${code}`);
    const asGuest = normalise(await hana.getByTestId("event-page").evaluate((el) => el.outerHTML));
    expect(normalise(await sam.getByTestId("event-page").evaluate((el) => el.outerHTML))).toBe(asGuest);

    await hana.goto(`/host/events/${E9}/preview?as=in`);
    await maya.goto(`/e/${code}`);
    const asIn = await hana.getByTestId("event-page").evaluate((el) => el.outerHTML);
    expect(await maya.getByTestId("event-page").evaluate((el) => el.outerHTML)).toBe(asIn);
    expect(asIn).toContain(E9_VENUE.replace("&", "&amp;"));
    expect(asGuest).not.toContain("Kettle");
  }
  await noSeriousAxe(hana);
});

test("E9's venue name, address and UPI ID never reach people who aren't approved (criteria 13, 15; sprint 05 A1)", async ({ browser }) => {
  const code = await codeOf(E9);
  // Sprint 05 (A1): the UPI ID appears only once the host approves (none of these viewers
  // is approved and unpaid on E9); the venue never reaches anyone who isn't in.
  const leaks = (text: string, _signedIn: boolean) =>
    ["Kettle", E9_ADDRESS, E9_UPI, "upi://"].filter((s) => text.includes(s));

  for (const who of [null, "nia@huco.test", "sam@huco.test", "tara@huco.test", "ravi@huco.test", "ben@huco.test", "omar@huco.test"]) {
    const page = await pageAs(browser, who);
    const surfaces = await htmlAndRsc(page, `/e/${code}`);
    expect(leaks(surfaces, Boolean(who)), `${who ?? "anon"} on /e`).toEqual([]);
    if (who) expect(leaks(await htmlAndRsc(page, "/events"), false), `${who} on /events`).toEqual([]);
    const og = await page.request.get(`/e/${code}/opengraph-image`);
    expect(og.status()).toBe(200);
    await page.context().close();
  }

  const hana = await pageAs(browser, "hana@huco.test");
  const preview = await htmlAndRsc(hana, `/host/events/${E9}/preview?as=guest`);
  expect(leaks(preview, true), "Hana's guest preview").toEqual([]);

  const maya = await pageAs(browser, "maya@huco.test");
  const mayaView = await htmlAndRsc(maya, `/e/${code}`);
  expect(mayaView).toContain(E9_ADDRESS);
  expect(mayaView).not.toContain(E9_UPI); // she's in: no Pay area
  expect((await maya.request.get(`/e/${code}`)).headers()["cache-control"]).toMatch(/private|no-store/);
});

test("Ira's first event from her phone: draft, errors, publish, share (criteria 1, 2, 11)", async ({ browser }) => {
  const ira = await pageAs(browser, "ira@huco.test");
  await ira.goto("/host");
  await expect(ira.getByRole("heading", { level: 1, name: "Your first event." })).toBeVisible();
  await ira.getByRole("link", { name: "Create an event" }).click();
  await expect(ira).toHaveURL("/host/events/new");
  await expect(ira.getByLabel("Hosted by")).toHaveValue("Ira");

  const title = `Ira's café night ${Date.now() % 10000}`;
  await ira.getByLabel("Title").fill(title);
  await ira.getByRole("button", { name: "Publish" }).click();
  // Missing fields: inline, focus on the first.
  await expect(ira.getByLabel("Date")).toHaveAttribute("aria-invalid", "true");
  await expect(ira.getByLabel("Date")).toBeFocused();
  await expect(ira.getByLabel("Title")).toHaveValue(title);

  await ira.locator('input[type="file"]').first().setInputFiles({ name: "cover.jpg", mimeType: "image/jpeg", buffer: JPEG });
  await expect(ira.getByRole("button", { name: "Remove cover" })).toBeVisible();
  const day = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);
  await ira.getByLabel("Date").fill(day);
  await ira.getByLabel("Start time").fill("19:30");
  await ira.getByLabel("Area (everyone sees this)").fill("Sector 44");
  await ira.getByLabel("Venue name (only people who are in)").fill("Blue Door Café");
  await ira.getByLabel("Address (only people who are in)").fill("12 Galleria, Sector 44");
  await ira.getByLabel("Description").fill("Coffee, cake and twelve new people.");
  await ira.getByLabel("Price in rupees (0 for free)").fill("800");
  await ira.getByLabel("Your UPI ID (guests pay you here)").fill("ira@okaxis");
  await ira.getByLabel("How many people can come").fill("15");
  await ira.getByLabel("One question for guests (optional)").fill("What's your coffee order?");
  await ira.getByRole("button", { name: "Publish" }).click();
  await expect(ira).toHaveURL(/\/host\/events\/[0-9a-f-]{36}$/);
  await expect(ira.getByRole("button", { name: "Copy link" })).toBeVisible();

  const id = ira.url().split("/").pop()!;
  const db = admin();
  const { data: ev } = await db.from("events").select("code, status, community_id, starts_at").eq("id", id).single();
  expect(ev!.status).toBe("published");
  expect(new Date(ev!.starts_at).toISOString()).toBe(new Date(`${day}T19:30:00+05:30`).toISOString());
  const { count } = await db.from("community_members").select("*", { count: "exact", head: true }).eq("user_id", "00000000-0000-0000-0000-000000000010").eq("role", "host");
  expect(count).toBe(1);

  // Signed out, the share link shows the poster but not the venue.
  const anon = await pageAs(browser, null);
  const res = await anon.goto(`/e/${ev!.code}`);
  expect(res?.status()).toBe(200);
  await expect(anon.getByRole("heading", { level: 1, name: title })).toBeVisible();
  const html = await anon.content();
  expect(html).not.toContain("Blue Door");
  expect(html).not.toContain("12 Galleria");
  expect(html).toContain('name="robots" content="noindex');
  await noSeriousAxe(anon);
});

test("dashboard: guests grouped by status with counts; links only for the host (sprint 05, criterion 11)", async ({ browser }) => {
  const hana = await pageAs(browser, "hana@huco.test");
  await hana.goto(`/host/events/${E9}`);
  const requests = hana.getByRole("region", { name: /^Requests/ });
  await expect(requests.getByRole("heading")).toHaveText(/^Requests\s*1$/);
  await expect(requests.getByRole("listitem")).toHaveCount(1);
  await expect(requests).toContainText("Tara");
  await expect(requests).toContainText("A big pot of rajma");
  await expect(requests.getByRole("link", { name: "@tara.reads on Instagram" })).toBeVisible();
  await expect(hana.getByRole("region", { name: /awaiting payment/ }).getByRole("heading")).toContainText("0");
  const toCheck = hana.getByRole("region", { name: /Payment to check/ });
  await expect(toCheck).toContainText("Ravi");
  await expect(toCheck).toContainText("They say they paid ₹800");
  await expect(toCheck.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", "https://www.linkedin.com/in/ravi-test");
  await expect(toCheck.getByRole("button", { name: "See Ravi's payment screenshot" })).toBeVisible();
  await expect(hana.getByRole("region", { name: /^In/ })).toContainText("Maya");
  expect(await hana.content()).not.toContain("@huco.test");
  await noSeriousAxe(hana);
});

test("drafts are 404 to everyone but their host; the list shows upcoming first, then past (criteria 10, 18; past events decided 8 Dec)", async ({ browser }) => {
  const e2 = await codeOf(E2);
  for (const who of [null, "sam@huco.test", "omar@huco.test"]) {
    const page = await pageAs(browser, who);
    expect((await page.request.get(`/e/${e2}`)).status(), who ?? "anon").toBe(404);
    await page.context().close();
  }
  const hana = await pageAs(browser, "hana@huco.test");
  expect((await hana.request.get(`/e/${e2}`)).status()).toBe(200);
  const omar = await pageAs(browser, "omar@huco.test");
  expect((await omar.request.get(`/host/events/${E2}`)).status()).toBe(404);

  const sam = await pageAs(browser, "sam@huco.test");
  await sam.goto("/events");
  const posters = sam.getByRole("listitem").getByRole("heading", { level: 2 });
  await expect(posters.first()).toHaveText("Winter Supper Club");
  // Past events follow the upcoming ones; drafts never show.
  await expect(posters.last()).toHaveText(/Supper No\. [0-9]|Catan/);
  await expect(posters.filter({ hasText: "Supper No. 4" })).toHaveCount(1);
  await expect(sam.getByText("Supper No. 5")).toHaveCount(0);
  await sam.goto(`/events/${E9}`);
  await expect(sam).toHaveURL(`/e/${await codeOf(E9)}`);
});
