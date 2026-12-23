import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { fillDetails, signIn, signUp, uniqueEmail } from "./helpers";
import { E3, MAYA, avatarFiles, clientAs, eventCount, signInAs, userIdByName } from "./admin";

const JPEG = readFileSync("supabase/seed-assets/maya.jpg");
const PNG = readFileSync("public/brand/icon-192.png");
const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

async function noSeriousAxe(page: import("@playwright/test").Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, serious.map((v) => `${v.id}: ${v.help}`).join("\n")).toEqual([]);
}

test("first run: 18+, profile errors, then back to the shared event", async ({ page }) => {
  const name = `Neha${Date.now() % 100000}`;
  await signIn(page, uniqueEmail("first-run"), `/events/${E3}`, "/welcome");
  await expect(page.getByRole("heading", { level: 1, name: "Are you 18 or older?" })).toBeVisible();
  await noSeriousAxe(page);

  // Every member route waits on first run.
  await page.goto("/you");
  await expect(page).toHaveURL(/\/welcome\?next=%2Fyou$/);
  await page.goto(`/welcome?next=${encodeURIComponent(`/events/${E3}`)}`);

  await page.getByRole("button", { name: "I'm 18 or older" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Who's coming?" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Who's coming?" })).toBeVisible();

  // Required fields: inline, announced, focus on the first error, typed text kept.
  await page.getByLabel("Your one-line pitch").fill("Swims in winter");
  await page.getByLabel("First name").fill("   ");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Add your first name." })).toBeVisible();
  await expect(page.getByLabel("First name")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("First name")).toBeFocused();
  await expect(page.getByLabel("Your one-line pitch")).toHaveValue("Swims in winter");
  await noSeriousAxe(page);

  await page.getByLabel("First name").fill(name);
  await page.getByRole("button", { name: "Next" }).click();
  await fillDetails(page);
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  // /events/<id> now redirects to the event's share link (sprint 02).
  await expect(page).toHaveURL(/\/e\/[a-hjkmnp-z2-9]{8}$/);

  // Done: /welcome no longer leads back into the flow.
  await page.goto("/welcome");
  await expect(page).toHaveURL("/events");

  const id = await userIdByName(name);
  expect(await eventCount(id, "adult_confirmed")).toBe(1);
  expect(await eventCount(id, "profile_completed")).toBe(1);
});

test("declining 18+ signs out and says why", async ({ page }) => {
  await signIn(page, uniqueEmail("decline"), "/events", "/welcome");
  await page.getByRole("button", { name: "I'm not" }).click();
  await expect(page).toHaveURL(/\/sign-in\?error=adult/);
  await expect(page.getByRole("alert").filter({ hasText: "huco is for people 18 and over." })).toBeVisible();
  await page.goto("/you");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fyou$/);
});

test("photo: an iPhone HEIC photo is converted and saved, typed or untyped (7 Dec)", async ({ page }) => {
  const HEIC = readFileSync("tests/fixtures/photo.heic");
  const name = `Heic${Date.now() % 100000}`;
  await signUp(page, uniqueEmail("heic"), name, "/you");
  const id = await userIdByName(name);
  await page.goto("/you/edit");
  const picker = page.locator("#photo");
  // Chrome on a Mac gives HEIC files no type, only the name.
  await picker.setInputFiles({ name: "IMG_0001.HEIC", mimeType: "", buffer: HEIC });
  await expect(page.getByRole("button", { name: "Remove photo" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Remove photo" }).click();
  await picker.setInputFiles({ name: "IMG_0002.heic", mimeType: "image/heic", buffer: HEIC });
  await expect(page.getByRole("button", { name: "Remove photo" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL("/you");
  const files = await avatarFiles(id);
  expect(files).toHaveLength(1);
  expect(files[0]).toMatch(/\.(webp|jpg)$/); // re-encoded: the bucket never sees HEIC
});

test("photo: bad files are refused, a replacement leaves exactly one file", async ({ page }) => {
  const name = `Pia${Date.now() % 100000}`;
  await signUp(page, uniqueEmail("photo"), name, "/you");
  const id = await userIdByName(name);
  await page.goto("/you/edit");
  const picker = page.locator("#photo");

  await picker.setInputFiles({ name: "x.gif", mimeType: "image/gif", buffer: GIF });
  await expect(page.getByRole("alert").filter({ hasText: "JPEG, PNG, WebP or HEIC" })).toBeVisible();
  await picker.setInputFiles({ name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("%PDF-1.4 not a photo") });
  await expect(page.getByRole("alert").filter({ hasText: "isn't a photo" })).toBeVisible();
  await picker.setInputFiles({ name: "big.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(6 * 1024 * 1024, 1) });
  await expect(page.getByRole("alert").filter({ hasText: "under 5 MB" })).toBeVisible();
  expect(await avatarFiles(id)).toEqual([]);

  await picker.setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer: JPEG });
  await expect(page.getByRole("button", { name: "Remove photo" })).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL("/you");
  await expect(page.getByRole("img", { name })).toBeVisible();
  expect(await avatarFiles(id)).toHaveLength(1);

  await page.goto("/you/edit");
  await picker.setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("button", { name: "Remove photo" })).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL("/you");
  const files = await avatarFiles(id);
  expect(files).toHaveLength(1);
  expect(files[0]).toMatch(/\.(webp|jpg)$/);
  expect(await eventCount(id, "photo_uploaded")).toBe(2);

  await page.goto("/you/edit");
  await page.getByRole("button", { name: "Remove photo" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL("/you");
  expect(await avatarFiles(id)).toEqual([]);
});

test("Maya's standing: 5 show-ups, a Regular C1 stamp, a C2 stamp", async ({ page }) => {
  // Seeded people sign in directly: parallel email links for one person cancel each other.
  await signInAs(page, "maya@huco.test", "/you");
  await expect(page.locator("main")).toContainText("5");
  const stamps = page.getByRole("list", { name: "Stamps" }).getByRole("listitem");
  await expect(stamps).toHaveCount(2);
  await expect(stamps.filter({ hasText: "Sunday Supper" })).toContainText("Streak 3");
  await expect(stamps.filter({ hasText: "Sunday Supper" })).toContainText("Regular");
  await expect(stamps.filter({ hasText: "Board Game Night" })).toContainText("Streak 1");
  await expect(stamps.filter({ hasText: "Board Game Night" })).not.toContainText("Regular");
  await expect(page.locator("main")).not.toContainText("@huco.test");
  await noSeriousAxe(page);
});

test("storage: Sam cannot delete, move or overwrite Maya's photo", async () => {
  const sam = await clientAs("sam@huco.test");
  const path = `${MAYA}/seed-maya.jpg`;
  await sam.storage.from("avatars").remove([path]);
  await sam.storage.from("avatars").move(path, `00000000-0000-0000-0000-000000000006/stolen.jpg`);
  const { error: overwrite } = await sam.storage.from("avatars").upload(path, JPEG, { contentType: "image/jpeg", upsert: true });
  expect(overwrite).not.toBeNull();
  const { error: sign } = await sam.storage.from("avatars").createSignedUrl(path, 60);
  expect(sign).not.toBeNull();
  expect(await avatarFiles(MAYA)).toEqual(["seed-maya.jpg"]);

  const ravi = await clientAs("ravi@huco.test");
  const { data } = await ravi.storage.from("avatars").createSignedUrl(path, 3600);
  expect(data?.signedUrl).toBeTruthy();
});

test("a photo picked but not saved is visible only to its owner (B1)", async () => {
  const maya = await clientAs("maya@huco.test");
  const unsaved = `${MAYA}/picked-not-saved.webp`;
  const { error } = await maya.storage.from("avatars").upload(unsaved, JPEG, { contentType: "image/jpeg", upsert: true });
  expect(error).toBeNull();
  try {
    for (const email of ["ravi@huco.test", "hana@huco.test"]) {
      const other = await clientAs(email);
      const { data: listed } = await other.storage.from("avatars").list(MAYA);
      expect((listed ?? []).map((f) => f.name)).toEqual(["seed-maya.jpg"]);
      const { error: signError } = await other.storage.from("avatars").createSignedUrl(unsaved, 60);
      expect(signError).not.toBeNull();
    }
  } finally {
    await maya.storage.from("avatars").remove([unsaved]);
  }
});

test("Google off: an inline error, no raw error page; a cancelled Google sign-in has its own line", async ({ page }) => {
  await page.goto("/sign-in?next=%2Fwaves");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Google sign-in isn't available" })).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in/);

  await page.goto("/auth/callback?error=access_denied&error_description=cancelled&next=%2Fwaves");
  await expect(page).toHaveURL(/\/sign-in\?error=google&next=%2Fwaves/);
  await expect(page.getByRole("alert").filter({ hasText: "Google sign-in didn't finish" })).toBeVisible();
});

test("profile: pitch, weekends and private links; hosts add a bio and choose to show Instagram (sprint 05, criterion 17)", async ({ page, browser }) => {
  const email = uniqueEmail("pitch");
  const name = `Pitch${Date.now() % 100000}`;
  await signUp(page, email, name, "/you");
  await expect(page.getByText("Plays the ukulele badly")).toBeVisible();
  await page.goto("/you/edit");
  await expect(page.getByText("Imagine you're being introduced to the table. Pitch yourself in one line.")).toBeVisible();
  await expect(page.getByLabel("Short bio")).toBeVisible(); // every member since sprint 07
  await expect(page.getByLabel("Show my Instagram on my host profile")).toHaveCount(0);
  await page.getByLabel("Your one-line pitch").fill("x".repeat(91));
  expect((await page.getByLabel("Your one-line pitch").inputValue()).length).toBe(90);
  // QA B1: an emoji is one character, as in the database (not two, as HTML maxLength counts).
  await page.getByLabel("Your one-line pitch").fill("🍵".repeat(60));
  expect([...(await page.getByLabel("Your one-line pitch").inputValue())].length).toBe(60);
  await page.getByLabel(/Find me on weekends/).fill("🌿".repeat(50));
  expect([...(await page.getByLabel(/Find me on weekends/).inputValue())].length).toBe(50);
  await page.getByLabel("Your one-line pitch").fill("Cooks for twelve, eats for two");
  await page.getByLabel(/Find me on weekends/).fill("at the Sunday flea market");
  await page.getByLabel("Instagram handle").fill("tara reads");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Use your Instagram handle" })).toBeVisible();
  await expect(page.getByLabel("Instagram handle")).toBeFocused();
  await page.getByLabel("Instagram handle").fill("https://www.instagram.com/Pitch.Person/?hl=en");
  await page.getByLabel("LinkedIn profile link").fill("in.linkedin.com/in/pitch-person/");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL("/you");
  await expect(page.getByText("Find me on weekends: at the Sunday flea market")).toBeVisible();
  const me = await clientAs(email);
  const { data: links } = await me.from("member_contacts").select("instagram, linkedin").single();
  expect(links).toEqual({ instagram: "pitch.person", linkedin: "https://www.linkedin.com/in/pitch-person" });
  await noSeriousAxe(page);

  // A host also has a bio and the Instagram switch.
  const ctx = await browser.newContext();
  const hana = await ctx.newPage();
  await signInAs(hana, "hana@huco.test", "/you/edit");
  await expect(hana.getByLabel("Short bio")).toHaveValue(/Supper clubs in Sector 29/);
  await expect(hana.getByLabel("Show my Instagram on my host profile")).toBeChecked();
  await noSeriousAxe(hana);
});
