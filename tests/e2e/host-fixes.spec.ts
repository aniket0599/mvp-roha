import { expect, test, type Browser, type Page } from "@playwright/test";
import { E2, E9, admin, codeOf, signInAs } from "./admin";
import { fillDetails, latestSignInLink } from "./helpers";

// Regression tests from sprint 02 QA round 1.

async function pageAs(browser: Browser, email: string | null, width = 390): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  if (email) await signInAs(page, email);
  return page;
}

/**
 * Pixels that differ by more than 24 of 255 in any channel. Byte-exact screenshots vary by
 * machine (anti-aliasing on CI's Linux differs by a step or two); a visible change doesn't.
 */
async function visibleDifference(page: Page, one: Buffer, two: Buffer): Promise<number> {
  return page.evaluate(
    async ([a, b]) => {
      const load = async (b64: string) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, img.width, img.height).data;
      };
      const [x, y] = await Promise.all([load(a), load(b)]);
      if (x.length !== y.length) return Number.POSITIVE_INFINITY;
      let count = 0;
      for (let i = 0; i < x.length; i += 4) {
        if (Math.abs(x[i] - y[i]) > 24 || Math.abs(x[i + 1] - y[i + 1]) > 24 || Math.abs(x[i + 2] - y[i + 2]) > 24) count++;
      }
      return count;
    },
    [one.toString("base64"), two.toString("base64")] as const,
  );
}

test("B1: at laptop width the preview and the guest page are the same size and pixels", async ({ browser }) => {
  const code = await codeOf(E9);
  for (const width of [390, 1280]) {
    const hana = await pageAs(browser, "hana@huco.test", width);
    const sam = await pageAs(browser, "sam@huco.test", width);
    await hana.goto(`/host/events/${E9}/preview?as=guest`);
    await sam.goto(`/e/${code}`);
    const a = hana.getByTestId("event-page");
    const b = sam.getByTestId("event-page");
    const [boxA, boxB] = [await a.boundingBox(), await b.boundingBox()];
    // A half-pixel offset re-anti-aliases every edge (seen on CI's Linux), so both posters
    // must start on a whole pixel.
    expect(Number.isInteger(boxA!.y), `${width}px: preview starts at y=${boxA!.y}`).toBe(true);
    expect(Number.isInteger(boxB!.y), `${width}px: guest page starts at y=${boxB!.y}`).toBe(true);
    expect(boxA!.width, `${width}px width`).toBe(boxB!.width);
    expect(boxA!.height, `${width}px height`).toBe(boxB!.height);
    // The QR encodes the viewer's first name: the one allowed difference (sprint 03), masked.
    const [shotA, shotB] = [
      await a.screenshot({ animations: "disabled", mask: [hana.getByRole("img", { name: /QR code/ })] }),
      await b.screenshot({ animations: "disabled", mask: [sam.getByRole("img", { name: /QR code/ })] }),
    ];
    const visible = await visibleDifference(hana, shotA, shotB);
    if (visible > 0) {
      // Keep both images in the report so a failure can be looked at, not guessed at.
      await test.info().attach(`preview-${width}.png`, { body: shotA, contentType: "image/png" });
      await test.info().attach(`guest-${width}.png`, { body: shotB, contentType: "image/png" });
    }
    // Allow renderer noise (0.1% of the area: tile seams anti-alias a border edge a little
    // differently by absolute position); the half-pixel bug from CI was 1.7%.
    const allowed = Math.ceil((boxA!.width * boxA!.height) / 1000);
    expect(visible, `${width}px: pixels that differ visibly (preview at y=${boxA!.y}, guest at y=${boxB!.y})`).toBeLessThanOrEqual(allowed);
    await hana.context().close();
    await sam.context().close();
  }
});

test("B2: someone new signing in from a shared event goes through first run, then back to it", async ({ page }) => {
  const code = await codeOf(E9);
  const email = `share-${Date.now()}@huco.test`;
  await page.goto(`/e/${code}`);
  await page.getByRole("link", { name: "Request to join" }).click();
  await expect(page).toHaveURL(new RegExp(`/sign-in\\?next=%2Fe%2F${code}`));
  const since = new Date(Date.now() - 1000);
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await page.goto(await latestSignInLink(email, since));
  await expect(page).toHaveURL(new RegExp(`/welcome\\?next=%2Fe%2F${code}`));
  await page.getByRole("button", { name: "I'm 18 or older" }).click();
  await page.getByLabel("First name").fill("Zoya");
  await page.getByLabel("Your one-line pitch").fill("Bakes bread");
  await page.getByRole("button", { name: "Next" }).click();
  await fillDetails(page);
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page).toHaveURL(`/e/${code}`);
});

test("B3: no hydration errors on host pages where the browser can share", async ({ browser }) => {
  const hana = await pageAs(browser, "hana@huco.test");
  await hana.addInitScript(() => {
    (navigator as unknown as { share: () => Promise<void> }).share = () => Promise.resolve();
  });
  const errors: string[] = [];
  hana.on("pageerror", (e) => errors.push(e.message));
  hana.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await hana.goto(`/host/events/${E9}`);
  await expect(hana.getByRole("button", { name: "Share" })).toBeVisible();
  await hana.goto(`/host/events/${E9}/preview`);
  await expect(hana.getByRole("button", { name: "Share" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("B4: the link preview image is a PNG at the site's own URL", async ({ page }) => {
  const code = await codeOf(E9);
  await page.goto(`/e/${code}`);
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  const url = await page.locator('meta[property="og:url"]').getAttribute("content");
  expect(new URL(image!).origin).toBe(new URL(url!).origin);
  const res = await page.request.get(image!);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
});

test("B5 and B6: posters show the area; long unbroken values never widen the page", async ({ browser }) => {
  const db = admin();
  const long = { hosted_by: "H".repeat(40), area: "A".repeat(40) };
  const { data: before } = await db.from("events").select("hosted_by, area").eq("id", E9).single();
  const { data: venueBefore } = await db.from("event_private").select("venue_name").eq("event_id", E9).single();
  await db.from("events").update(long).eq("id", E9);
  await db.from("event_private").update({ venue_name: "V".repeat(80) }).eq("event_id", E9);
  try {
    const code = await codeOf(E9);
    for (const who of [null, "maya@huco.test"]) {
      const page = await pageAs(browser, who);
      await page.goto(`/e/${code}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), who ?? "anon").toBeLessThanOrEqual(0);
      await page.context().close();
    }
    const sam = await pageAs(browser, "sam@huco.test");
    await sam.goto("/events");
    await expect(sam.getByText(long.area)).toBeVisible();
    expect(await sam.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  } finally {
    await db.from("events").update(before!).eq("id", E9);
    await db.from("event_private").update(venueBefore!).eq("event_id", E9);
  }
});

test("B7: host links and the time field fit a phone", async ({ browser }) => {
  const hana = await pageAs(browser, "hana@huco.test");
  for (const [path, name] of [
    [`/host/events/${E9}`, "Your events"],
    [`/host/events/${E9}/edit`, "Back to the event"],
    [`/host/events/${E9}/preview`, "Edit"],
  ] as const) {
    await hana.goto(path);
    const box = await hana.getByRole("link", { name, exact: true }).first().boundingBox();
    expect(box!.height, `${name} on ${path}`).toBeGreaterThanOrEqual(44);
    expect(await hana.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
  }
  await expect(hana.locator("main")).toHaveCount(1);
});

test("B8: old event links keep real status codes", async ({ browser }) => {
  const sam = await pageAs(browser, "sam@huco.test");
  expect((await sam.request.get(`/events/${E2}`, { maxRedirects: 0 })).status()).toBe(404);
  const ok = await sam.request.get(`/events/${E9}`, { maxRedirects: 0 });
  expect([307, 308]).toContain(ok.status());
  expect(ok.headers()["location"]).toContain(`/e/${await codeOf(E9)}`);
});
