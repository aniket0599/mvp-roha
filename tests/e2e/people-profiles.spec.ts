import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { indiaToday } from "../../src/lib/profile/age";
import { fillDetails, interest, signIn, uniqueEmail } from "./helpers";
import { E3, admin, clientAs, codeOf, createEvent, createMember, createOldMember, eventCount, signInAs, userIdByName } from "./admin";

// Sprint 07: sprints/07-people-profiles/contract.md. Criterion numbers are in the test names.

async function noSeriousAxe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, serious.map((v) => `${v.id}: ${v.help}`).join("\n")).toEqual([]);
}
const next = (page: Page) => page.getByRole("button", { name: "Next" }).click();
const alert = (page: Page, text: string | RegExp) => page.getByRole("alert").filter({ hasText: text });
/** Today in India, moved by years and days. */
function birthday(years: number, days = 0): string {
  const [y, m, d] = indiaToday().split("-").map(Number);
  return new Date(Date.UTC(y - years, m - 1, d + days)).toISOString().slice(0, 10);
}
async function details(id: string) {
  const { data } = await admin().from("member_private").select("birth_date, discoverable, details_skipped_at").eq("user_id", id).maybeSingle();
  return data;
}
async function toStepTwo(page: Page, name: string, landing = "/events") {
  await signIn(page, uniqueEmail("steps"), landing, "/welcome");
  await page.getByRole("button", { name: "I'm 18 or older" }).click();
  await page.getByLabel("First name").fill(name);
  await page.getByLabel("Your one-line pitch").fill("Swims in winter");
  await next(page);
  await expect(page.getByRole("heading", { level: 1, name: "About you." })).toBeFocused();
}

test("first run: birthdays, interests, Back, refresh, then the event it started from (1, 3, 18, 19)", async ({ page }) => {
  const name = `Step${Date.now() % 1e6}`;
  const link = `/e/${await codeOf(E3)}`;
  await toStepTwo(page, name, link);
  await expect(page.getByRole("img", { name: "Step 2 of 3" })).toBeVisible();
  await noSeriousAxe(page);

  await next(page);
  await expect(alert(page, "Add your birthday.")).toBeVisible();
  await expect(alert(page, "Pick at least one.")).toBeVisible();
  await expect(page.getByLabel("Birthday")).toBeFocused();
  await noSeriousAxe(page);

  for (const [value, message] of [
    [birthday(17), /18 and over/],
    [birthday(18, 1), /18 and over/],
    [birthday(-1), /hasn't happened/],
    ["1900-01-01", /100 years/],
  ] as const) {
    await page.getByLabel("Birthday").fill(value);
    await next(page);
    await expect(alert(page, message)).toBeVisible();
  }
  // 31 Feb, typed like a person would.
  await page.getByLabel("Birthday").fill("");
  await page.getByLabel("Birthday").focus();
  await page.keyboard.type("02312001");
  await next(page);
  await expect(alert(page, /doesn't exist/)).toBeVisible();

  await page.getByLabel("Birthday").fill(birthday(18));
  await expect(alert(page, /doesn't exist/)).toHaveCount(0); // fixing it takes the message away
  const chips = page.getByRole("group", { name: /What you're into/ }).getByRole("button");
  await expect(chips).toHaveText(["Therapy", "Mindfulness", "Active", "Sports", "Running", "Padel", "Pickleball", "Movies", "TV shows", "Cooking", "Baking", "Formula 1", "Go-karting"]);
  for (let i = 0; i < 8; i++) await chips.nth(i).click();
  await chips.nth(8).click();
  await expect(chips.nth(8)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("status").filter({ hasText: "That's 8." })).toBeVisible();
  await next(page);
  await expect(page.getByRole("heading", { level: 1, name: "A little more." })).toBeFocused();
  await noSeriousAxe(page);

  // Back, by button and by browser, keeps what was typed.
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByLabel("Birthday")).toHaveValue(birthday(18));
  await page.goBack();
  await expect(page.getByLabel("First name")).toHaveValue(name);
  await next(page);

  // A refresh midway starts again with nothing half-saved.
  await page.reload();
  await expect(page.getByLabel("First name")).toHaveValue("");
  const { data: rows } = await admin().from("profiles").select("user_id").eq("name", name);
  expect(rows).toEqual([]);

  await page.getByLabel("First name").fill(name);
  await page.getByLabel("Your one-line pitch").fill("Swims in winter");
  await next(page);
  await fillDetails(page, birthday(18));
  await next(page);
  await page.getByRole("button", { name: "Done" }).dblclick();
  await expect(page).toHaveURL(link);
  const id = await userIdByName(name);
  expect(await details(id)).toEqual({ birth_date: birthday(18), discoverable: true, details_skipped_at: null });
  expect(await eventCount(id, "profile_completed")).toBe(1);
  expect(await eventCount(id, "interest_selected")).toBe(1);
  const { data: mail } = await admin().from("notification_outbox").select("id").eq("user_id", id).eq("template", "welcome");
  expect(mail).toHaveLength(1);
});

test("first run by keyboard only (9)", async ({ page }) => {
  await toStepTwo(page, `Key${Date.now() % 1e6}`);
  await page.keyboard.press("Tab");
  if (!(await page.getByLabel("Birthday").evaluate((el) => el === document.activeElement))) await page.keyboard.press("Tab");
  await expect(page.getByLabel("Birthday")).toBeFocused();
  await page.keyboard.type("03141998");
  await page.getByLabel(/What you do/).focus();
  await page.keyboard.press("Tab");
  await expect(interest(page, "Therapy")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(interest(page, "Therapy")).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel(/What you do/).press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "A little more." })).toBeFocused();
  await page.getByLabel("Instagram handle").press("Enter");
  await expect(page).toHaveURL("/events");
});

test("completeness goes from 1/5 to 5/5, each missing item linking to its field (5, 11, 12, 21)", async ({ page }) => {
  const me = await createMember("complete", ["baking", "movies"]);
  await signInAs(page, me.email, "/you");
  const card = page.getByRole("article");
  await expect(card.getByRole("heading", { level: 2, name: new RegExp(`^${me.name}, \\d+$`) })).toBeVisible();
  await expect(card).toHaveText(new RegExp(`^${me.name[0]}${me.name}, \\d+Repairs old radiosMoviesBaking$`)); // nothing for empty fields
  await expect(page.getByText("1 of 5 done")).toBeAttached();
  await noSeriousAxe(page);

  await page.getByRole("link", { name: "Add a photo" }).click();
  await expect(page.locator("#photo")).toBeFocused();
  await page.locator("#photo").setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer: readFileSync("supabase/seed-assets/maya.jpg") });
  await expect(page.getByRole("button", { name: "Remove photo" })).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("2 of 5 done")).toBeAttached();

  await page.getByRole("link", { name: "Add 3 interests" }).click();
  await expect(interest(page, "Therapy")).toBeFocused();
  await interest(page, "Running").click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("3 of 5 done")).toBeAttached();

  await page.getByRole("link", { name: "Add a bio" }).click();
  await expect(page.getByLabel("Short bio")).toBeFocused();
  await page.getByLabel("Short bio").fill("Moved here for work.");
  await page.getByLabel(/What you do/).fill("Florist");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("4 of 5 done")).toBeAttached();
  await expect(card).toContainText("Florist");

  await page.getByRole("link", { name: "Add a prompt" }).click();
  await expect(page.locator("#answer")).toBeFocused();
  await page.locator("#answer").fill("a cricket pitch");
  await page.getByLabel("Ask me about…").first().check();
  await expect(page.locator("#answer")).toHaveValue("");
  await page.locator("#answer").fill("night trains");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("5 of 5 done")).toBeAttached();
  await expect(page.getByRole("link", { name: /^Add/ })).toHaveCount(0);
  await expect(card).toContainText("Ask me about…night trains");
  await noSeriousAxe(page);

  // Looking at the other prompt and saving keeps the answer.
  await page.goto("/you/edit");
  await page.getByLabel("My third place growing up was…").first().check();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(card).toContainText("Ask me about…night trains");

  // Clearing the optional ones removes them.
  await page.goto("/you/edit");
  await page.locator("#answer").fill("");
  await page.getByLabel("Short bio").fill("   ");
  await page.getByLabel(/What you do/).fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("3 of 5 done")).toBeAttached();
  await expect(card).not.toContainText("Florist");
  const { data: answers } = await admin().from("prompt_answers").select("answer").eq("user_id", me.id);
  expect(answers).toEqual([]);
});

test("Show me in People: a switch that saves, and goes back when it can't (6)", async ({ page }) => {
  const me = await createMember("switch");
  await signInAs(page, me.email, "/you");
  const toggle = page.getByRole("switch", { name: "Show me in People" });
  await expect(toggle).toBeChecked();
  await toggle.press("Space");
  await expect(toggle).not.toBeChecked();
  await expect.poll(async () => (await details(me.id))?.discoverable).toBe(false);
  await page.reload();
  await expect(toggle).not.toBeChecked();
  await page.route("**/you", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
  await toggle.click();
  await expect(alert(page, "That didn't save.")).toBeVisible();
  await expect(toggle).not.toBeChecked();
  expect((await details(me.id))?.discoverable).toBe(false);
});

test("the gate: shown until Later, once per person; then before requesting (7, 14, 16)", async ({ page, browser }) => {
  const me = await createOldMember("gate");
  const event = await createEvent({ title: `Gate ${me.name}`, pricePaise: 0 });
  await signInAs(page, me.email, "/you");
  await expect(page).toHaveURL("/details?next=%2Fyou");
  await noSeriousAxe(page);
  await page.goto("/events"); // leaving without tapping doesn't use it up
  await expect(page).toHaveURL("/details?next=%2Fevents");
  await page.goto(`/e/${event.code}`);
  await expect(page).toHaveURL(`/details?next=${encodeURIComponent(`/e/${event.code}`)}`);
  await page.getByRole("button", { name: "Later" }).click();
  await expect(page).toHaveURL(`/e/${event.code}`);

  const second = await (await browser.newContext()).newPage();
  await signInAs(second, me.email, "/you");
  await expect(second).toHaveURL("/you");
  await expect(second.getByRole("heading", { level: 2, name: me.name, exact: true })).toBeVisible(); // no age, no comma

  const api = await clientAs(me.email);
  const { error: rpc } = await api.rpc("request_to_join", { p_event: event.id });
  expect(rpc?.message).toContain("birthday and interests");
  const { error: insert } = await api.from("requests").insert({ event_id: event.id, user_id: me.id });
  expect(insert?.message).toContain("birthday and interests");

  await page.getByRole("link", { name: "Request to join" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "About you." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Later" })).toHaveCount(0);
  await fillDetails(page, "1990-05-05", ["Padel", "Movies"]);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(`/e/${event.code}`);
  // The older request form can be tapped before the page is interactive, so try until it's sent.
  await expect(async () => {
    const request = page.getByRole("button", { name: "Request to join" });
    if (await request.isVisible()) await request.click();
    await expect(request).toHaveCount(0, { timeout: 2000 });
  }).toPass();
  expect(await eventCount(me.id, "profile_completed")).toBe(1);
  const { data: picked } = await admin().from("analytics_events").select("props").eq("user_id", me.id).eq("name", "interest_selected");
  expect(picked).toHaveLength(2);
  expect(JSON.stringify(picked)).not.toMatch(/padel|movies|1990/i);
});

test("a save that fails keeps the form; signed out meanwhile goes to sign in (20, 23)", async ({ page, context }) => {
  const me = await createMember("fail");
  await signInAs(page, me.email, "/you/edit");
  await expect(page.getByLabel("Birthday")).toHaveValue("1998-03-14");
  await page.getByLabel("Short bio").fill("Typed and kept");
  const failing = (r: import("@playwright/test").Route) => (r.request().method() === "POST" ? r.abort() : r.continue());
  await page.route("**/you/edit", failing);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(alert(page, "That didn't save.")).toBeVisible();
  await expect(page.getByLabel("Short bio")).toHaveValue("Typed and kept");
  await page.unroute("**/you/edit", failing);

  // 18+ and the birthday can't disagree later either.
  await page.getByLabel("Birthday").fill(birthday(17));
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(alert(page, /18 and over/)).toBeVisible();
  await page.getByLabel("Birthday").fill("1998-03-14");
  await context.clearCookies();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL("/sign-in?next=%2Fyou%2Fedit");
  const { data } = await admin().from("profiles").select("bio").eq("user_id", me.id).single();
  expect(data?.bio).toBeNull();
  for (const path of ["/you", "/you/edit", "/details"]) {
    await page.goto(path);
    await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent(path)}`);
  }
});

test("the birthday reaches nobody else, and not the You page (2, 16)", async ({ page }) => {
  await signInAs(page, "maya@huco.test", "/you");
  expect(await (await page.request.get("/you")).text()).not.toMatch(/1998-03-14|birth_date/);
  for (const email of ["hana@huco.test", "ravi@huco.test", "sam@huco.test"]) {
    const other = await clientAs(email);
    const { data } = await other.from("member_private").select("*").eq("user_id", "00000000-0000-0000-0000-000000000003");
    expect(data).toEqual([]);
  }
});

test("long text never clips or scrolls sideways (22)", async ({ page }) => {
  const me = await createMember("long", ["therapy", "mindfulness", "active", "sports", "running", "pickleball", "tv-shows", "go-karting"]);
  const long = { name: "W".repeat(40), hook: "🍵".repeat(90), profession: "Principal".repeat(6) + "Design", bio: "Unbroken".repeat(37) };
  const { error } = await admin().from("profiles").update(long).eq("user_id", me.id);
  expect(error).toBeNull();
  await signInAs(page, me.email, "/you");
  const fits = async (where: string) => {
    // The name sits below the big initial, never on it.
    const gap = await page.evaluate(() => {
      const initial = document.querySelector('article [role="img"] span')?.getBoundingClientRect();
      const name = document.querySelector("article h2")?.getBoundingClientRect();
      return initial && name ? name.top - initial.bottom : 0;
    });
    expect(gap, `${where}: name over the initial`).toBeGreaterThanOrEqual(0);
    const over = await page.evaluate(() => {
      const wide = document.documentElement.scrollWidth - window.innerWidth;
      const cut = [...document.querySelectorAll("main h1, main h2, main p, main li, main button, main label, main a")].filter(
        (e) => !e.classList.contains("sr-only") && !e.hasAttribute("aria-pressed") /* its tick sits on the corner */ && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline",
      );
      return { wide, cut: cut.map((e) => e.textContent?.slice(0, 30)) };
    });
    expect(over, where).toEqual({ wide: 0, cut: [] });
  };
  for (const path of ["/you", "/you/edit"]) {
    for (const width of [375, 320]) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto(path);
      await fits(`${path} at ${width}`);
    }
    await page.setViewportSize({ width: 375, height: 812 });
    await page.evaluate(() => {
      const els = [...document.querySelectorAll<HTMLElement>("main *")].map((e) => [e, parseFloat(getComputedStyle(e).fontSize)] as const);
      for (const [e, size] of els) if (size <= 18) e.style.fontSize = `${size * 2}px`;
    });
    await fits(`${path} with text doubled`);
  }
});
