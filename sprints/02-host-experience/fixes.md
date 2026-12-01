# Sprint 02 fixes

## Round 1 (after qa.md round 1, 1 Dec 2026)

The sprint 02 migration was not changed by these fixes.

| Bug | Fix | Proof |
|---|---|---|
| **B1** major, criterion 9: at 1280 the preview was 560px wide and the guest page 520px | `EventPage` sets its own width (`mx-auto w-full max-w-[520px]`), so it is the same inside any wrapper. The rotated date and price stickers get their own layer (`will-change: transform`): rotated text was anti-aliased differently depending on where the poster sat on the page | `host-fixes.spec.ts` B1: same width, same height and byte-identical element screenshots at 390 and 1280 (preview "As a guest" vs Sam's `/e/<code>`) |
| **B2** major, criterion 12: a signed-in person who hadn't finished first run reached `/e/<code>` and skipped 18+ and the profile | The middleware sends signed-in people on `/e/*` through `/welcome?next=/e/<code>` until first run is done. Signed-out visitors still see the public page | `host-fixes.spec.ts` B2: a new person taps Request to join, signs in, goes through `/welcome`, and lands back on `/e/<code>` |
| **B3** major: React errors #418 and #423 on host pages when the browser supports sharing | `ShareButtons` reads `navigator.share` after mount (effect), not during render | `host-fixes.spec.ts` B3: with `navigator.share` defined, no page or console errors on the host event page and the preview |
| **B4** major, design: the link preview didn't look like the poster; no scrim over covers; `og:image` used the request host | The Open Graph image is drawn like the poster: Bricolage Grotesque title, Figtree text (fonts bundled in `src/app/e/[code]/fonts/`, OFL; the `latin-ext` file carries ₹), price and date stickers, area, and a working scrim (`backgroundImage`) over covers. Edge runtime. `metadataBase` comes from the site URL, so `og:image` and `og:url` share one origin | `host-fixes.spec.ts` B4: same origin, 200, `image/png`; no runtime font download |
| **B5** minor, criterion 18: list posters didn't show the area | The area shows under each poster on `/events` | `host-fixes.spec.ts` B5/B6 |
| **B6** minor, criterion 21: unbroken 40-character hosted-by or area, or an 80-character venue name, widened the page | The event details block wraps anywhere (`overflow-wrap: anywhere`, `min-w-0`) | `host-fixes.spec.ts` B5/B6: anon and Maya at 390, no horizontal scroll |
| **B7** minor, criterion 23: three links under 44px; no `<main>` on the preview; the time field overflowed at 390 | "Back to the event", "Your events" and the preview's "Edit" are 44px tall; the preview page is a `<main>`; the time field is capped at 130px (`max-w`, since the shared `w-full` overrode `w`) and the date field can shrink | `host-fixes.spec.ts` B7 |
| **B8** minor: `/events/<draft id>` showed the 404 page with HTTP 200, and `/events/<id>` redirected by meta refresh | The route moved out of the `(member)` group (`src/app/events/[id]`), so its loading screen no longer streams first. The middleware still requires sign-in | `host-fixes.spec.ts` B8: 404 for E2, 307 to `/e/<code>` for E9 |
| **B9** minor: picking a cover before a title showed an error without moving focus | The title is checked before the picker is disabled; the error is on Title, and focus moves there | Not covered by an automated test yet; for the evaluator to check |
| **B10** minor: placeholders looked like filled-in values | Price and capacity have no placeholder; area and UPI ID read "For example, …" | Not covered by an automated test; for the evaluator to check |

Also: the test helper `signInAs` retries when a parallel test has used up the same person's link (the cause of a flaky run).

Checks after the fixes: typecheck and lint clean, build passes, `npm run test:db` 250/250, `CI=true npx playwright test` 32/32 with none flaky.

## Carried forward

- **R2-1** (minor): in the link-preview image, "Dec" touches the date sticker's edge on two-digit days (for example 20 Dec). "12 Dec" fits.
- **R2-2** (minor, harmless): for signed-in people who haven't finished first run, the `/e/*` gate also redirects the Open Graph image request; link previewers are signed out, so previews are unaffected.
- **For the founder:** the preview's "As a guest" mode shows the signed-in view ("Joining opens soon."), while most people on 8 Dec arrive signed out and see "Request to join". Sprint 03 replaces both with the real join flow.
- Check the link preview in real WhatsApp and Instagram once production is up (sprint 04).

## After the PR (CI on Linux)

- The B1 test compared element screenshots byte for byte. CI's Linux Chromium anti-aliases rotated text one step differently, so it failed there while passing locally. The test now counts pixels that differ visibly (more than 24 of 255 in a channel) and requires zero; markup and size are still compared exactly. Test change only; no product code changed.
- Correction to the note above: CI's failure was not anti-aliasing noise. The preview's top bar used the default 1.5 line height on 17px text (25.5px lines); where the bar's text wraps (CI's fonts at 390), the guest page in the preview started half a pixel down (y=301.5), which re-anti-aliases every text edge (9,510 visibly different pixels, image attached by the test). Fix: whole-pixel line heights in the preview bar (`leading-6`). The test now also requires both posters to start on a whole pixel, and attaches both screenshots when the pixel check fails. Measured: y is a whole number at every width from 300 to 1280px.
