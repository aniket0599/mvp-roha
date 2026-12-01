# QA round 2 — 2026-12-01
Result: PASS

I re-tested the round 1 fixes (`fixes.md`, B1–B10) on the new production build. As in round 1, I ran a second server from the same build at `TZ=UTC` on :3100, used Chromium at 390×844 and 1280×800 with one context per person, and checked the database as the service role. I re-ran my full round 1 scripts, not only the checks for the fixes, so every criterion was re-checked in the running app. I reset the database between runs and at the end, then stopped :3100. I edited no product code.

## Criteria
| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Ira's first event from a phone | PASS | Re-ran the full flow at 390 with a 13.7 MB GPS JPEG cover, 6 photos (one removed and replaced), every field, ₹800 and a double tap on Publish. Result: 1 community (`host`), 1 event (`starts_at 2026-12-12T14:00Z`), 1 `event_private` row and 1 `event_payment_details` row; Copy link gives `http://localhost:3000/e/<code>`. 0 console errors. |
| 2 | Drafts and inline errors | PASS | A double tap on Save draft creates 1 row. Publishing a title-only draft marks 6 fields `aria-invalid`, each with `aria-describedby`; the live region reads them all, focus goes to Date, typed text is kept and the status stays `draft`. E2 gives only "Add the address." A refresh shows the last saved values. |
| 3 | Validation matches the database | PASS | The form refuses every case with an inline message and creates no row. REST refuses all 15 cases (no migration changes since round 1; the REST script re-ran 65/65 OK). |
| 4 | Locks; creator only | PASS | REST script: E9's price and UPI ID are locked, capacity 2 with 3 people in is refused, Ira can change hers, and Omar as a second host can edit the title but not the price or UPI ID. The E9 form shows both fields locked with the reason. |
| 5 | Photos | PASS | 7 objects in storage = 7 referenced. Cover is 2000×1500 WebP (1.6 MB), photos are 1600×1200 WebP; none has EXIF. PDF, GIF and HEIC are refused inline. "Uploading…" shows and Publish is disabled during upload. |
| 6 | Edits show at once | PASS | After Hana's UI edit, anon and Sam see the new title, description and area but not the venue; Maya and "Once they're in" see the new venue; the code is unchanged; `event_updated` logged once. |
| 7 | India time | PASS | Browser in New York, server at `TZ=UTC`: 12 Dec 23:30 is stored as `18:00Z`. The form, preview, `/e`, `/events`, `/host`, the host event page and `og:description` all show 12 Dec, 11:30 pm. The time field is now 130 px wide and inside the gutter (date 20–228, time 240–370). |
| 8 | Who can write | PASS | REST and storage script: 65/65 OK, covering Cleo, Sam, Maya, Omar and Hana in C2. Redirects to `/host/apply` and `/welcome` are as in round 1. |
| 9 | Preview is exact | PASS | **E9:** element outerHTML is byte-identical and the boxes are the same size: 350×958 at 390 and 520×1088 at 1280 for "As a guest" vs Sam; 350×1084 and 520×1214 for "Once they're in" vs Maya. Pixel diff is **0** for both "As a guest" widths and for "Once they're in" at 1280; at 390 "Once they're in" differs by 20 pixels (≤3/765 each). **Ira's event (cover + 6 photos):** same size at both widths, with deltas at most 3 (390) and 11 (1280) out of 765. That is resampling of my pure-noise test cover; it can't be seen. Before the fix the 1280 widths were 560 vs 520. The host bar sits outside the element. The mode is kept in the URL, and survives back and refresh. |
| 10 | Drafts | PASS | Both modes preview. The draft's `/e/<code>` returns 404 with `Not found · huco` and no draft title for anon, Sam, Maya and Omar, and renders for Hana. After publishing, the guest element is byte-identical to the last draft preview in UTC and in New York. |
| 11 | Share link | PASS | **Copy link:** puts the site URL on the clipboard and logs once. With `navigator.share` defined, Share opens with the same URL and **0 page errors** (B3 fixed). **Meta tags:** `noindex, nofollow`; `og:image` and `og:url` now share the site origin (`metadataBase`), and the image is 200 `image/png` for anon. **Bad codes:** `/e/zzzzzzzz` gives 404. **Old links:** `/events/<E9>` now returns a real **307** to `/e/<code>`; `/events/<E2>` and `/events/not-a-uuid` a real **404** (B8 fixed). |
| 12 | Back to the event after sign-in | PASS | Signed out, Request to join goes to `/sign-in?next=/e/<code>`. Sam returns to `/e/<code>`. **Nia now goes to `/welcome?next=/e/<code>`** (307, `no-store`), confirms 18+, saves her profile and lands on `/e/<code>`. Anon still gets 200 on the public page. |
| 13 | Venue name and address matrix | PASS | Re-ran the full grep across 11 people and every surface after a reset. E9's venue name and address appear only for Hana, Cleo and Maya, now including `/events/E9`, which redirects to `/e`. They are absent for anon, Nia (now routed to `/welcome` on every page), Sam, Tara, Ravi, Ben, Omar and Ira. The per-event checks hold: Ravi and Ben see E1's but not E9's, and Tara sees neither. Hana's "As a guest" preview carries neither. The new OG image shows area only. |
| 14 | State changes and caching | PASS | Declining Maya removes both on her next load, and setting her back to `in` restores them. Every viewer gets `private, no-cache, no-store`. |
| 15 | UPI ID | PASS | Readable by every signed-in person and by no one signed out; it is in no page. E2's UPI ID is readable only by Hana and Cleo. |
| 16 | Request data with hosts | PASS | Tara's answer and reference are readable only by Tara, Hana and Cleo, and appear only on Hana's host page. Analytics props are `{event: uuid}` only. |
| 17 | Dashboard | PASS | Same as round 1: order, "2 waiting, 1 going of 15", Ravi then Tara with ₹800.31 and ₹800.42 and their references, Maya under Going, both empty states. No emails or phones, and no horizontal scroll at 390 or 1280. |
| 18 | Event list | PASS | Posters soonest first, **each with its area under it** (Sector 29, Golf Course Road; B5 fixed), each linking to `/e/<code>`. No past or draft events. A 40-character area doesn't widen the page (`scrollWidth` 390). The empty state was verified in round 1 and is unchanged. |
| 19 | No-store redirects; B4 loop | PASS | Every middleware and callback redirect, including the new `/e/*` → `/welcome`, sends `no-store`. The B4 replay (decline, `/you`, sign in again, confirm, back, back) never loops. |
| 20 | Analytics | PASS | `event_draft_saved` and `event_published` log once on a double tap. `event_page_viewed` is never logged from the preview, and has a null id when signed out. |
| 21 | Robustness | PASS | **Long text:** with an unbroken 40-character hosted-by and area, an 80-character venue name and a 60-character title, there is **no overflow** on either preview mode, `/e`, `/host`, the host event page or the edit page, at 390 and 1280 (B6 fixed). **Script in the title:** shown as text and escaped in `<title>` and the OG tags, with 0 dialogs. **Network cut:** Save shows an inline error and keeps the text. **Back:** after publishing it doesn't resubmit. |
| 22 | Design | PASS | **Guest page and list:** they follow the direction, and the list now shows the area. **Link preview (B4 fixed):** it is now the poster, with Bricolage title, Figtree area, price and date stickers, and a dark scrim that keeps white type readable over E3's cover. A realistic 58-character title wraps to two lines. **Form:** the placeholders no longer look like values (B10: price and capacity have none; area and UPI ID read "For example, …"). See R2-1 for one cosmetic point. |
| 23 | Accessibility | PASS | **axe:** 0 serious or critical violations on every screen at both widths; the preview now has `<main>`. **Targets:** "Back to the event", "Your events" and the preview "Edit" are now 44 px tall. The only element under 44 px is the 24 px checkbox, which sits inside a 44 px label. **Focus:** picking a cover before a title now marks Title `aria-invalid` and focuses it (B9 fixed). **Keyboard and toggle:** unchanged from round 1. |
| 24 | Tooling | PASS (CI not verified) | `typecheck` and `lint` are clean; `next build` compiles on a clean copy of the working tree. `test:db` passes 250/250 after a reset; `playwright test` passes 32/32 against :3000. CI can't be checked because the branch isn't pushed. |

## Bugs
Every round 1 bug (B1–B10) is fixed and verified in the running app. B9 and B10, which have no automated test, were checked by hand as asked.

### R2-1 — The date sticker in the link preview is tight for two-digit days (severity: minor)
Steps:
1. Fetch `og:image` for an event on 20 Dec.

Expected: the date sits inside the circle.

Actual: "Dec" reaches the circle's right edge. On 12 Dec (the first event's date) it just fits. This is polish only; it doesn't block.

### R2-2 — Nia's Open Graph image request also goes to `/welcome` (severity: note)
The new `/e/*` gate also catches `/e/<code>/opengraph-image` for signed-in people who haven't finished first run. Link previewers are signed out, so nothing user-facing breaks.

## Scores (minimum)
Functionality 9/10 (9) · Product depth 8/10 (7) · Design 7/10 (7) · Code quality 8/10 (7)

- **Functionality 9:** all 24 criteria pass in the running app, including both founder watch points. CI is still unverified.
- **Product depth 8:** real states throughout: drafts, locks, empty states, offline, double taps, first run from the shared link, and a proper link preview.
- **Design 7:** the guest page, list and link preview now carry the Invite direction. Calm host form. The OG title isn't condensed and the date sticker is tight, so this is at the minimum, not above it.
- **Code quality 8:** the rules live in the database with 250 pgTAP tests. The preview and guest page share one component and loader, with a size and pixel test. Hydration is clean and the status codes are real.

## Notes for the founder
- **Your watch point 1, venue name and address:** still holds after the fixes. Only Hana, Maya (in) and Cleo (cohost read rule) ever receive E9's venue name or address, on any surface.
- **Your watch point 2, the preview:** it now matches the guest page at both phone and laptop width, down to the pixel for E9. One product choice remains open from round 1: "As a guest" shows the signed-in view ("Joining opens soon."). Most people on 8 Dec arrive signed out and see the yellow "Request to join" button.
- **New people from the shared link:** they now confirm 18+ and fill in their profile before they see the event, then land back on it. Signed-out visitors still see the public poster.
- **Before 7 Dec:** check the link preview in real WhatsApp and Instagram once production is up. I could only check the image itself, not how those apps crop it.

---

# QA round 1 — 2026-12-01
Result: FAIL

Tested the uncommitted build on `sprint/02-host-experience` against the agreed contract (criteria 1–24 with founder decisions 4–8). I started a second production server from the same build at `TZ=UTC` on :3100 (as on Vercel) and ran every check there. The coordinator's :3000 was used only for `test:e2e`. The browser was Chromium at 390×844 and 1280×800, with one browser context per person, signed in through `/auth/callback` with magic-link token hashes. REST and storage calls used each person's own access token. The database was checked with service-role reads and `psql`. My scripts and screenshots are in the session scratchpad under `qa/`. I reset the database (`npm run db:reset`) after testing and stopped :3100. I did not edit any product code.

The two founder watch points:
- **Criterion 13 (venue name and address): PASS.** Every person and every surface behaves as the contract says. No leak.
- **Criterion 9 (preview exactness): FAIL on a laptop.** On a phone it is exact; at 1280 the preview is wider than the guest page, so the title wraps differently (B1).

## Criteria
| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Ira's first event from a phone | PASS | At 390, `/host` shows "Your first event." with "Create an event". Hosted by is prefilled "Ira". I filled the cover (a 13.7 MB 4000×3000 JPEG with GPS EXIF), title, India date and time, area, venue, address, the three texts, ₹800, UPI ID, 15, approval on and a question. A double tap on Publish gave exactly 1 community (role `host`), 1 `events` row (code `jn3ja4e2`, `starts_at 2026-12-12T14:00Z`), 1 `event_private` row and 1 `event_payment_details` row. It landed on `/host/events/<id>` with Copy link. Picking a cover before typing a title says "Add a title first, then photos." (see B9). |
| 2 | Drafts and inline errors | PASS | A double tap on "Save draft" gave 1 row and 1 `event_draft_saved`. Publishing a title-only draft marks 6 fields `aria-invalid="true"`, each with `aria-describedby` → its message. The live region reads all six, focus goes to Date, typed text is kept and the status stays `draft`. E2 gives only "Add the address." A refresh shows the last saved values. |
| 3 | Validation matches the database | PASS | **In the form:** past date, ₹10,001, ₹800.50, capacity 1 and 201, UPI ID without `@`, paid with no UPI ID and a blank title each give the right inline message, and no row is created. A 61-character title can't be typed (`maxLength` stops at 60). **Over REST as Hana:** all 15 cases are refused by a check constraint or trigger, including moving E9 into the past, no venue or address, area 41, venue 81, description 1001 and 7 photos. A free event publishes without a UPI ID. |
| 4 | Locks after requests; creator only | PASS | **E9 form:** price and UPI ID are disabled with "Price and UPI ID are locked: people have already requested." **E9 over REST:** price change, UPI update and UPI upsert are all refused. **Capacity:** with 3 people in, capacity 2 is refused inline ("Capacity can't be below…") and over REST, and capacity 3 is allowed. **Ira's event (no requests):** she can change price and UPI ID. **Omar as a temporary second host:** he can edit the title. Price and UPI ID are refused ("only the event's creator…"), and his form shows both read-only with "Only the host who made this event…". |
| 5 | Photos | PASS | The 13.7 MB GPS JPEG is stored as a 1.6 MB WebP at 2000×1500 with no `Exif` bytes. Six extra photos were stored as 1600×1200 WebP with no EXIF. After removing photo 3 and adding p7, storage holds exactly 7 objects = cover + 6 referenced, in order P1, P2, P4–P7. PDF, GIF and HEIC each give "Choose a JPEG, PNG or WebP photo." "Uploading…" shows and Publish is disabled during upload. After 6 photos the Add button disappears, which is how a 7th is refused. Without a cover, the poster colour is used on the page and in Open Graph. |
| 6 | Edits show at once | PASS | Hana changed the title, description, area and venue name in the UI. On the next load anon and Sam see the new title, description and area, but no venue name or address. Maya sees the new venue. "Once they're in" shows it and "As a guest" doesn't. The code is unchanged and `event_updated` logged once. |
| 7 | India time everywhere | PASS | With the server at `TZ=UTC` and the browser in America/New_York, entering 12 Dec 23:30 stored `2026-12-12T18:00:00Z` (the UTC date is the same here). The form, preview, `/e`, `/events`, `/host`, the host event page and `og:description` all show 12 Dec, 11:30 pm. The same holds with the browser in UTC. Ira's 19:30 stored as 14:00Z. |
| 8 | Who can write | PASS | **Redirects:** Cleo, Sam and Maya are sent from `/host/*` to `/host/apply`; Nia goes to `/welcome` first. **Cleo, Sam and Maya over REST and storage:** event insert is refused (RLS); updates to E9, `event_private` and UPI change 0 rows; inserts into the private tables are refused; uploading to E9's folder gives an RLS error; listing a folder returns 0; deleting Ira's cover leaves it in place. **Omar:** 404 on `/host/events/E9`, `/edit` and `/preview`; he can't read E2 or update E9, and his E9 upload is refused. **Other rules:** Hana can't insert into C2, and the code is immutable. |
| 9 | Preview is exact | **FAIL** | **DOM:** the `[data-testid=event-page]` outerHTML is byte-identical between the preview and `/e/<code>` for E9 (guest vs Sam, "in" vs Maya) and for Ira's event with cover and photos, at both widths. The host bar is outside the element. **390px:** the element is 350 px wide and the same height in both. Pixels differ only by antialiasing from a half-pixel vertical offset (the host bar is 221.5 px), so the two are visually identical. **1280px:** the preview element is **560 px** wide and the guest page **520 px**, so E9's title sits on one line in the preview and two on the guest page (element heights 1138 vs 1088; Ira's 2044 vs 1934). See B1. |
| 10 | Drafts | PASS | A title-only draft and E2 preview in both modes. The draft's `/e/<code>` returns status 404 with `<title>Not found · huco</title>` and no draft title anywhere in the HTML for anon, Sam, Maya and Omar; it renders for Hana. After publishing, the guest page's element is byte-identical to the last draft preview, viewed in UTC and in New York. |
| 11 | Share link | PASS (minor B8) | **Copy link:** puts `http://localhost:3000/e/jn3ja4e2` (the configured site URL) on the clipboard and logs `share_link_copied` once. With `navigator.share` present, Share opens with the same URL (but see B3). **Signed out:** no venue name, address or UPI ID. **Meta tags:** `robots noindex, nofollow`, `og:title`, `og:description` (date and area), `og:url`, `og:image` (200 `image/png` as anon) and the `twitter:*` tags are present. **Bad codes:** `/e/zzzzzzzz`, `/e/abc` and `/e/%00` return 404. **Old links:** `/events/<E9>` reaches `/e/<code>` in the browser, via a client-side redirect. `/events/<E2>` shows the 404 page to Sam but with HTTP 200 (B8). |
| 12 | Back to the event after sign-in | **FAIL** | Signed out, the join button goes to `/sign-in?next=%2Fe%2F<code>`. After signing in, Sam lands back on `/e/<code>`. **Nia (first run not done) also lands straight on `/e/<code>` and never sees `/welcome`.** The contract requires her to go through it. See B2. |
| 13 | Venue name and address matrix | PASS | Grep for `Kettle`/`Quince`/`IVYLANE77` per person across REST (`event_private`, `events`, `event_payment_details`, `requests`, `payments`, `member_standing`, `event_guests`, `communities`, `community_members`, `profiles`), GraphQL (pg_graphql isn't installed, so it errors), HTML and `RSC: 1` payloads of `/e/E9`, `/e/E1`, `/e/E2`, `/events`, `/events/E9`, `/host`, `/host/events/E9` and both preview URLs, plus the OG image. **E9 appears only for Hana, Cleo and Maya.** It is absent for anon, Nia, Sam, Tara, Ravi, Ben, Omar and Ira. **Per event:** Ravi and Ben see E1's venue and address (they are in E1) but not E9's; Tara (`approved` on E1) sees neither. **Preview:** Hana's "As a guest" HTML and RSC contain neither the venue name nor the address. **Database:** there are no public functions, the realtime publication is empty and the views carry no venue or address. |
| 14 | State changes and caching | PASS | Setting Maya to `declined` removes the venue and address on her next load, and setting her back to `in` restores them. `/e/<code>` sends `private, no-cache, no-store, max-age=0, must-revalidate` for anon and for Maya, and the anon response never includes the venue or address. |
| 15 | UPI ID | PASS | `hana.e9@okaxis` is readable over REST by every signed-in person (Nia, Sam, Tara, Ravi, Ben, Omar, Ira, Cleo, Maya, Hana). Anon gets "permission denied". It is in no page HTML or RSC payload. E2's `hana.e2@okhdfc` is readable only by Hana and Cleo. Ira's free events have no UPI ID row. |
| 16 | Request data stays with hosts | PASS | Tara's answer ("rajma") and reference `433120771642` are readable over REST only by Tara, Hana and Cleo. They appear in no page except Hana's `/host/events/E9`. After the full QA run, 0 analytics rows have props matching any venue, address, UPI ID, reference, answer, name or title; props are `{"event": "<uuid>"}` only. |
| 17 | Dashboard | PASS | **`/host` as Hana:** E9, E2 (draft) and the QA event, then the past events newest first. E9 shows "2 waiting, 1 going of 15". **`/host/events/E9`:** Ravi then Tara, with Tara's answer, ₹800.31 and ₹800.42 and both references, and Maya under "Going 1 of 15". Nothing shows for Ravi's missing answer. **Privacy:** no `@huco.test` or `98100` anywhere in the HTML or RSC, and no horizontal scroll at 390 or 1280. **Other views:** a published event with no requests shows "No requests yet." and "Nobody yet."; Omar's `/host` lists only his own events. |
| 18 | Event list | **FAIL** | `/events` lists E9, E3, then later events soonest first, with no past, draft or cancelled events, and each links to `/e/<code>`. With nothing upcoming, it shows "Soon. / Gurgaon's next events land here." Signed out goes to sign-in. **But the posters show no area**, and the criterion says "each showing its area" (B5). |
| 19 | No-store redirects; B4 loop | PASS | Every middleware and `/auth/callback` redirect I hit (signed out, signed in, Nia, Sam, Hana, bad code, bad token) sends `Cache-Control: no-store`. I replayed the B4 sequence: decline, `/you`, sign in again, confirm 18+, back, back. Each step lands on a page with no redirect loop. |
| 20 | Analytics | PASS | `event_draft_saved` and `event_published` each logged once on a double tap; `event_updated` once per save; `share_link_copied` once; `event_preview_viewed` 9 (Hana and Ira only). `event_page_viewed` is logged with the viewer's id when signed in, `user_id` null signed out, and never by a host's preview. |
| 21 | Robustness | **FAIL** | **What works:** `<img src=x onerror=alert(1)> 🎉` as a title renders as text and is escaped in `<title>` and `og:title`, with 0 dialogs. A 60-character "WWW…" title fits. With the network cut, Save shows "That didn't save. Check your connection and try again." and keeps the text. Back after publishing doesn't resubmit (1 row). **What fails:** an unbroken 40-character hosted-by, 40-character area or 80-character venue name overflows: `scrollWidth` 505 at 390 on `/e` and the guest preview, 978 with the venue shown, and 1338 at 1280 (B6). |
| 22 | Design | PASS (with B4, B10) | The guest page follows the direction: the poster is the one loud thing, the title is huge and condensed with a scrim over photos, there are date and price stickers, and copy is minimal. The list is posters. The host form is calm and every field has a visible label. Judged against both skills from screenshots; the issues are in the bugs below (the OG image, the list's missing area, placeholders that look like values, and the host event page isn't a poster). |
| 23 | Accessibility | **FAIL** | **axe:** 0 serious or critical violations on every screen at 390 and 1280. **Keyboard:** all controls are reachable with a visible ring, including swatches, photo remove buttons, the toggle and Copy link. The toggle uses `aria-current` links; the URL holds the mode, and back and refresh keep it. **Failures:** tap targets under 44 px: "Back to the event" (135×26), "Your events" (91×26), the preview bar's "Edit" (43×23). The preview page has no `<main>` landmark (axe moderate). At 390 the time input sticks 8 px past the gutter (right edge 377.8 vs 370). See B7. |
| 24 | Tooling | PASS (CI not verified) | `typecheck` and `lint` are clean. `next build` succeeds on a clean copy of the working tree. `test:db` passes 250/250 on a fresh reset; it failed once only because my B4 replay had confirmed Nia. `playwright test` passes 25/25 against :3000. The CI run can't be checked because the branch isn't pushed. **Coverage gap:** the e2e preview test compares DOM only, so it passes despite B1; add a bounding-box or pixel check at 1280. |

## Bugs

### B1 — The laptop preview is wider than the guest page, so the poster wraps differently (severity: major)
Steps:
1. As Hana at 1280×800, open `/host/events/<E9>/preview`.
2. As Sam at 1280×800, open `/e/<E9 code>`.
3. Compare `[data-testid=event-page]`.

Expected: the same box and pixels.

Actual: 560 px wide in the preview vs 520 px on the guest page. The preview renders inside `HostLayout` (`md:px-8`) with its own `max-w-[560px]`; the guest page uses `<main class="max-w-[560px] px-5">`. E9's title fits on one line in the preview but wraps to two for guests, and the page is 50 px shorter. The host checks a poster her guests won't see. The markup is identical, so the e2e test passes. Fix: share the outer wrapper (width and padding) between both routes, and add a size check to the test.

### B2 — First-time people who sign in from a shared link skip 18+ and the profile (severity: major)
Steps:
1. Signed out, open `/e/<E9 code>` and tap "Request to join".
2. Sign in as Nia (first run not done).

Expected: `/welcome?next=/e/<code>`, then back to the event (criterion 12).

Actual: she lands on `/e/<code>` directly. `/e` isn't a guarded route, and the callback sends her to `next`. On 8 Dec most new people arrive exactly this way. They are signed in without confirming 18+, and sprint 03's join will meet people with no name or photo. The public page must stay open signed out; only signed-in people who haven't finished first run should be routed through `/welcome`.

### B3 — A hydration error on every host page with Share, on phones that support it (severity: major)
Steps:
1. In Chromium with `navigator.share` defined (as on iPhone Safari and Android Chrome), sign in as Hana.
2. Open `/host/events/<E9>`.

Expected: no errors.

Actual: React error #418 (9 times) and #423. React discards the server HTML and re-renders the whole page on the client. The cause is `ShareButtons`, which reads `navigator.share` in a `useState` initializer: the server renders no Share button and the client does. This hits the host's own phone on every load of the event page and the preview. Fix: decide `canShare` in an effect.

### B4 — The link preview image doesn't look like the poster and is hard to read on photos (severity: major)
Steps:
1. Fetch the `og:image` for E3 (`/e/<E3 code>/opengraph-image`) and for E9.

Expected: the poster, which is what people see first in WhatsApp and Instagram on 8 Dec.

Actual:
- **Font:** the generic default font (not Bricolage condensed), at regular weight, with no stickers.
- **Photos:** on E3's cover, the dark scrim doesn't render, so light text sits on bright circles and fails 4.5:1.
- **Image URL:** `og:image` uses the request's host (`http://localhost:3100/...`) while `og:url` uses the site URL. `metadataBase` isn't set, so on Vercel the image may point at a deployment host.

### B5 — Event list posters don't show the area (severity: minor)
Steps:
1. As Sam, open `/events`.

Expected: each poster shows its area, the only public location (criterion 18).

Actual: only the title, date and price; members can't tell where anything is without opening it.

### B6 — Long unbroken names overflow the guest page (severity: minor)
Steps:
1. Publish an event with an unbroken 40-character hosted-by or area, or an 80-character venue name.
2. Open `/e/<code>` at 390.

Expected: wrapping, no horizontal scroll.

Actual: `scrollWidth` 505 (978 when the venue shows, 1338 at 1280). Hosted by, area and venue name lack `break-words`. An influencer's handle as "Hosted by" is the realistic case.

### B7 — Small targets and landmarks on host screens (severity: minor)
Steps:
1. At 390, as Hana, measure the links on `/host/events/<id>/edit`, `/host/events/<id>` and the preview, then run axe on the preview.

Expected: targets at least 44 px; one `<main>`.

Actual:
- "Back to the event" is 135×26 and "Your events" is 91×26.
- The preview bar's "Edit" is 43×23.
- The preview page has no `<main>` (axe moderate `landmark-one-main` and `region`).
- The time input's right edge is at 377.8 px, past the 20 px gutter.

### B8 — `/events/<draft id>` is a soft 404, and the old-link redirect is client-side (severity: minor)
Steps:
1. As Sam, fetch `/events/<E2 id>` and `/events/<E9 id>` with redirects off.

Expected: 404 and 307.

Actual: both return 200. The first renders "Wrong door." and the second redirects with a meta refresh, because `(member)/loading.tsx` streams before `notFound()` or `redirect()`. Browsers end up in the right place and the draft code never leaks; crawlers and link previewers see 200.

### B9 — Picking a cover before a title gives an error that's easy to miss (severity: minor)
Steps:
1. As Ira at 390 on `/host/events/new`, tap "Add a cover photo" first.

Expected: either the photo is kept, or the error is announced with focus moved to Title.

Actual: "Add a title first, then photos." appears near the cover, but focus stays on `<body>`. Starting with the photo is the natural first step on a phone.

### B10 — Placeholders look like filled-in values (severity: minor)
Steps:
1. As Ira at 390, open `/host/events/new`.

Expected: empty fields look empty.

Actual: "Sector 29", "800", "name@okaxis" and "15" show in Moon muted, which reads as a value next to the Moon-coloured text of real values. A host can believe price and capacity are set and get "Add how many people can come." on Publish.

## Scores (minimum)
Functionality 7/10 (9) · Product depth 7/10 (7) · Design 6/10 (7) · Code quality 7/10 (7)

- **Functionality 7:** the data rules, privacy, locks, drafts, time zones, dashboard and analytics all hold in the running app. Criteria 9, 12, 18, 21 and 23 fail.
- **Product depth 7:** real flows with empty, error, pending, offline, double-tap and lock states. The link preview (B4) and the preview's missing signed-out view hold it back.
- **Design 6:** the guest page is right. The OG image, the list without area, the overflow and the form placeholders are below the direction.
- **Code quality 7:** the rules live in the database (triggers, policies, constraints) with 250 pgTAP tests. B3's hydration bug, the unset `metadataBase` and the duplicated page wrapper behind B1 cost points.

## Notes for the founder
- **Your watch point 1, venue name and address:** this held everywhere I looked. Only Hana, Maya (in) and Cleo (cohost, under the unchanged sprint 00 read rule) ever received E9's venue name or address. I checked the database, the API, the HTML, the RSC payloads, the OG image and the host's own guest preview. It also updates on the next load when someone is declined.
- **Your watch point 2, the preview:** on a phone it is exactly the guest page. On a laptop it is 40 px wider, so long titles wrap differently (B1). Separately, "As a guest" shows the signed-in state ("Joining opens soon."). Most people on 8 Dec will arrive signed out and see the yellow "Request to join" button, which the host never sees in preview. Worth deciding whether "As a guest" should show the signed-out view.
- **B2:** people who sign in from the shared link skip 18+ and the profile. This should be fixed before sprint 03 builds joining on top of it.
- **Service worker:** with the current `sw.js` registered in a persistent Chromium profile, page loads, the sign-in redirects, the old event links and client navigation all work. The current worker only shows the offline page when the network request fails, so the coordinator's stale-worker problem was most likely a worker left from an earlier session or from a time the server was down. It does not reproduce with this build.
- **UPI ID:** as you decided, any signed-in Google account can read a published paid event's UPI ID over the API.
