import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { admin, clientAs, createEvent, createMember, eventCount, signInAs } from "./admin";

const HANA = "00000000-0000-0000-0000-000000000001";

async function noSeriousAxe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, serious.map((v) => `${v.id}: ${v.help}`).join("\n")).toEqual([]);
}

async function pageAs(browser: Browser, email: string, next: string, viewport = { width: 375, height: 812 }): Promise<Page> {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await signInAs(page, email, next);
  return page;
}

/** Taps once any earlier save is done: a tap on a button that's still saving does nothing. */
async function tap(button: Locator) {
  await expect(button).toHaveAttribute("aria-busy", "false");
  await button.click();
}

async function startedAgo(eventId: string, hours: number) {
  const { error } = await admin().from("events").update({ starts_at: new Date(Date.now() - hours * 3_600_000).toISOString() }).eq("id", eventId);
  if (error) throw error;
}

async function putIn(eventId: string, userId: string, status = "in") {
  const db = admin();
  const { data, error } = await db
    .from("requests")
    .insert({ event_id: eventId, user_id: userId, status, approved_by: status === "in" ? "host" : null })
    .select("id")
    .single();
  if (error) throw error;
  // These guests' emails would fill the queue ahead of the ones other tests wait for.
  await db.from("notification_outbox").delete().eq("user_id", userId);
  await db.from("notification_outbox").delete().eq("payload->>request_id", data.id);
}

test("the host marks who came and takes it back; the guest's You counts it the morning after (08: 8, 25)", async ({ browser }) => {
  const event = await createEvent({ title: `Came ${Date.now()}`, pricePaise: 0 });
  const [one, two] = [await createMember("came1"), await createMember("came2")];
  await putIn(event.id, one.id);
  await putIn(event.id, two.id);
  const url = `/host/events/${event.id}`;
  const before = await eventCount(HANA, "guest_marked_came");

  const host = await pageAs(browser, "hana@huco.test", url);
  const group = host.getByRole("region", { name: /^In/ });
  await expect(group.getByRole("listitem")).toHaveCount(2);
  await expect(host.getByRole("button", { name: /^Came/ })).toHaveCount(0);

  await startedAgo(event.id, 1);
  await host.reload();
  const button = host.getByRole("button", { name: `Came, ${one.name}` });
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(group.getByRole("heading", { name: /^Came/ })).toHaveText(/Came\s*0/);
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);

  await button.dblclick();
  await expect(group.getByRole("heading", { name: /^Came/ })).toHaveText(/Came\s*1/);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await noSeriousAxe(host);
  await host.reload();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  expect((await eventCount(HANA, "guest_marked_came")) - before).toBeGreaterThanOrEqual(1);
  const { count } = await admin().from("check_ins").select("user_id", { count: "exact", head: true }).eq("event_id", event.id);
  expect(count).toBe(1);

  // On the night the guest's own number hasn't moved; the morning after it has.
  const guest = await pageAs(browser, one.email, "/you");
  await expect(guest.getByText("Your first stamp comes the morning after your first event.")).toBeVisible();
  await startedAgo(event.id, 48);
  await guest.reload();
  await expect(guest.getByText("show-up", { exact: true })).toBeVisible();
  await expect(guest.getByRole("article").getByText("1 show-up")).toBeVisible();
  await expect(guest.getByRole("list", { name: "Stamps" }).getByRole("listitem")).toHaveCount(1);
  await expect(guest.getByRole("list", { name: "Stamps" })).toContainText("Sunday Supper");

  // A past event can still be changed.
  await button.click();
  await expect(group.getByRole("heading", { name: /^Came/ })).toHaveText(/Came\s*0/);
  await host.reload();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await guest.reload();
  await expect(guest.getByText("Your first stamp comes the morning after your first event.")).toBeVisible();
});

test("a mark that doesn't save goes back and says so (08: 25)", async ({ browser }) => {
  const event = await createEvent({ title: `Fail ${Date.now()}`, pricePaise: 0 });
  const guest = await createMember("fail");
  await putIn(event.id, guest.id);
  await startedAgo(event.id, 1);
  const host = await pageAs(browser, "hana@huco.test", `/host/events/${event.id}`, { width: 1280, height: 800 });
  const button = host.getByRole("button", { name: `Came, ${guest.name}` });

  // No connection, a server error, a missing page, an empty answer: always back, always a message.
  for (const answer of ["abort", 500, 504, 404, 401] as const) {
    await host.route("**/api/came", (route) => (answer === "abort" ? route.abort() : route.fulfill({ status: answer, body: "" })));
    await tap(button);
    await expect(host.getByText(/That didn't save/)).toBeVisible();
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(host.getByRole("heading", { name: /^Came/ })).toHaveText(/Came\s*0/);
    await host.unroute("**/api/came");
  }

  // The whole connection gone: still on the page seconds later, with the message, and it works again after.
  const heading = host.getByRole("heading", { name: /^Came/ });
  await host.context().setOffline(true);
  await tap(button);
  await expect(host.getByText(/Check your connection/)).toBeVisible();
  await host.waitForTimeout(3000);
  await expect(host.getByText(/Check your connection/)).toBeVisible();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await host.context().setOffline(false);
  await tap(button);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(host.getByText(/That didn't save/)).toHaveCount(0);
  await expect(heading).toHaveText(/Came\s*1/);
  await tap(button);
  await expect(heading).toHaveText(/Came\s*0/);
  await expect(button).toHaveAttribute("aria-busy", "false");

  // Signed out in the meantime: told so, and not thrown off the page.
  const cookies = await host.context().cookies();
  await host.context().clearCookies();
  await tap(button);
  await expect(host.getByText(/You're signed out/)).toBeVisible();
  await host.waitForTimeout(3000);
  await expect(host.getByText(/You're signed out/)).toBeVisible();
  await expect(host).toHaveURL(`/host/events/${event.id}`);
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await host.context().addCookies(cookies);

  // The save arrives but its answer is lost: trying again keeps the mark, and the message goes.
  await host.route("**/api/came", async (route) => {
    await route.fetch();
    await route.abort();
  });
  await tap(button);
  await expect(host.getByText(/Check your connection/)).toBeVisible();
  await host.unroute("**/api/came");
  await tap(button);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(host.getByText(/That didn't save/)).toHaveCount(0);
  await tap(button);
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(button).toHaveAttribute("aria-busy", "false");
  await host.reload();

  // The guest is no longer in: the database refuses, and the button goes back.
  await admin().from("requests").delete().eq("event_id", event.id).eq("user_id", guest.id);
  await tap(button);
  await expect(host.getByText(/That didn't save/)).toBeVisible();
  await expect(button).toHaveAttribute("aria-pressed", "false");
});

test("only the event's host can mark, also by a direct call (08: 25, 27)", async () => {
  const event = await createEvent({ title: `Direct ${Date.now()}`, pricePaise: 0 });
  const guest = await createMember("direct");
  await putIn(event.id, guest.id);
  await startedAgo(event.id, 1);
  const row = { event_id: event.id, user_id: guest.id, method: "host" };
  const { data: cohost } = await admin().auth.admin.getUserById("00000000-0000-0000-0000-000000000008");
  for (const email of [guest.email, "omar@huco.test", cohost.user!.email!, "sam@huco.test"]) {
    const { error } = await (await clientAs(email)).from("check_ins").insert(row);
    expect(error?.code, email).toBe("42501");
  }
  const hana = await clientAs("hana@huco.test");
  expect((await hana.from("check_ins").insert(row)).error).toBeNull();
  const { data: seen } = await (await clientAs("sam@huco.test")).from("check_ins").select("user_id").eq("event_id", event.id);
  expect(seen).toEqual([]);
});

test("fifteen quick taps all save, even when the host leaves at once (08: 25)", async ({ browser }) => {
  const event = await createEvent({ title: `Fast ${Date.now()}`, pricePaise: 0, capacity: 20 });
  const guests = await Promise.all(Array.from({ length: 15 }, (_, i) => createMember(`fast${i}`)));
  await Promise.all(guests.map((g) => putIn(event.id, g.id)));
  await startedAgo(event.id, 1);
  const host = await pageAs(browser, "hana@huco.test", `/host/events/${event.id}`);
  await host.route("**/api/came", async (route) => {
    await new Promise((r) => setTimeout(r, 300));
    await route.continue().catch(() => undefined);
  });
  const buttons = host.getByRole("button", { name: /^Came, / });
  await expect(buttons).toHaveCount(15);
  await buttons.evaluateAll((all) => all.forEach((b) => (b as HTMLButtonElement).click()));
  await expect(host.getByRole("heading", { name: /^Came/ })).toHaveText(/Came\s*15/);
  const saved = async () => (await admin().from("check_ins").select("user_id", { count: "exact", head: true }).eq("event_id", event.id)).count;
  await expect.poll(saved, { timeout: 8000 }).toBe(15);

  // Take them all back without the delay, and close the tab straight away.
  await host.unroute("**/api/came");
  await buttons.evaluateAll((all) => all.forEach((b) => (b as HTMLButtonElement).click()));
  await host.close();
  await expect.poll(saved, { timeout: 8000 }).toBe(0);
});

test("leaving mid-save and coming back shows the right count; rows don't move when marked (08: 25)", async ({ browser }) => {
  const event = await createEvent({ title: `Back ${Date.now()}`, pricePaise: 0 });
  const guests = await Promise.all(Array.from({ length: 5 }, (_, i) => createMember(`back${i}`)));
  await Promise.all(guests.map((g) => putIn(event.id, g.id)));
  await startedAgo(event.id, 1);
  const host = await pageAs(browser, "hana@huco.test", "/host");
  await host.goto("/host");
  await host.locator(`a[href="/host/events/${event.id}"]`).first().click();
  const buttons = host.getByRole("button", { name: /^Came, / });
  await expect(buttons).toHaveCount(5);
  const list = host.getByRole("region", { name: /^In/ }).getByRole("list");

  for (const width of [375, 320]) {
    await host.setViewportSize({ width, height: 812 });
    const before = await list.evaluate((el) => [...el.children].map((c) => c.getBoundingClientRect().height));
    await tap(buttons.first());
    await expect(buttons.first()).toHaveAttribute("aria-pressed", "true");
    expect(await list.evaluate((el) => [...el.children].map((c) => c.getBoundingClientRect().height))).toEqual(before);
    expect(await host.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await tap(buttons.first());
    await expect(buttons.first()).toHaveAttribute("aria-busy", "false");
  }

  await host.route("**/api/came", async (route) => {
    await new Promise((r) => setTimeout(r, 300));
    await route.continue().catch(() => undefined);
  });
  await buttons.evaluateAll((all) => all.forEach((b) => (b as HTMLButtonElement).click()));
  await host.getByRole("link", { name: "Your events" }).click();
  await expect(host).toHaveURL("/host");
  await host.goBack();
  await expect(host.getByRole("heading", { name: /^Came/ })).toHaveText(/Came\s*5/);
  await host.waitForTimeout(1500);
  await expect(host.getByRole("heading", { name: /^Came/ })).toHaveText(/Came\s*5/);
});

test("the signal dropping mid-tap never takes the page away, and every failed tap says so (08: 25)", async ({ browser }) => {
  const event = await createEvent({ title: `Drop ${Date.now()}`, pricePaise: 0 });
  const guests = await Promise.all(Array.from({ length: 6 }, (_, i) => createMember(`drop${i}`)));
  await Promise.all(guests.map((g) => putIn(event.id, g.id)));
  await startedAgo(event.id, 1);
  const url = `/host/events/${event.id}`;
  const host = await pageAs(browser, "hana@huco.test", "/host");
  await host.locator(`a[href="${url}"]`).first().click();
  const buttons = host.getByRole("button", { name: /^Came, / });
  const heading = host.getByRole("heading", { name: /^Came/ });
  await expect(buttons).toHaveCount(6);

  // Anything the page asks for by itself is held, then dies with the connection.
  let asked = 0;
  await host.route((u) => u.pathname === url || (u.pathname === "/api/came" && u.search !== ""), async (route) => {
    asked += 1;
    await new Promise((r) => setTimeout(r, 800));
    await route.abort().catch(() => undefined);
  });
  for (let i = 0; i < 3; i += 1) {
    await tap(buttons.nth(i));
    await expect(buttons.nth(i)).toHaveAttribute("aria-busy", "false");
  }
  await host.waitForTimeout(150);
  await host.context().setOffline(true);
  for (let i = 3; i < 6; i += 1) await tap(buttons.nth(i));
  await expect(host.getByText(/Check your connection/)).toHaveCount(3);
  await host.waitForTimeout(3000);
  await expect(host.getByText(/Check your connection/)).toHaveCount(3);
  await expect(heading).toHaveText(/Came\s*3/);
  expect(asked, "a save asks for nothing else").toBe(0);

  // Leave and come back while the page's own question still fails: the list stays, and works.
  await host.context().setOffline(false);
  await host.getByRole("link", { name: "Your events" }).click();
  await expect(host).toHaveURL("/host");
  await host.goBack();
  await expect(buttons).toHaveCount(6);
  await expect.poll(() => asked).toBeGreaterThan(0);
  await host.waitForTimeout(2000);
  await expect(buttons).toHaveCount(6);
  await host.unrouteAll({ behavior: "ignoreErrors" });
  await tap(buttons.nth(5));
  await expect(heading).toHaveText(/Came\s*4/);
  const { count } = await admin().from("check_ins").select("user_id", { count: "exact", head: true }).eq("event_id", event.id);
  expect(count).toBe(4);
});

test("only the event's hosts can read the marks (08: 25, 27)", async ({ browser, baseURL }) => {
  const event = await createEvent({ title: `Read ${Date.now()}`, pricePaise: 0 });
  const guest = await createMember("read");
  await putIn(event.id, guest.id);
  await startedAgo(event.id, 48);
  await admin().from("check_ins").insert({ event_id: event.id, user_id: guest.id, method: "host" });
  const path = `${baseURL}/api/came?event=${event.id}`;
  const anyone = await browser.newContext();
  expect((await anyone.request.get(path)).status()).toBe(401);
  for (const [email, status] of [[guest.email, 403], ["sam@huco.test", 403], ["omar@huco.test", 403], ["hana@huco.test", 200]] as const) {
    const page = await pageAs(browser, email, "/events");
    const answer = await page.request.get(path);
    expect(answer.status(), email).toBe(status);
    const { came } = (await answer.json()) as { came?: string[] };
    expect(came?.length, email).toBe(status === 200 ? 1 : undefined);
    if (status === 200) for (const bad of ["", "x", `${event.id}'`]) expect((await page.request.get(`${baseURL}/api/came?event=${encodeURIComponent(bad)}`)).status()).toBe(400);
    await page.context().close();
  }
});
