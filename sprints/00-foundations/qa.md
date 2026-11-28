# QA round 2 — 2026-11-28
Result: PASS

This round re-tests the fixes listed in `fixes.md`, round 1. The migration was edited in place, and I tested it against a fresh reset with the seed, the new email templates loaded, and a fresh production build on :3000. I reran my own round 1 scripts with the link pattern updated for the new links, plus `qa/r2.cjs` and `qa/b7.cjs`. I reset the database to the seed afterwards. I did not edit any product code.

## Criteria re-verified

| # | Criterion | Result | Evidence |
|---|---|---|---|
| A1 | ci, typecheck, lint, build | PASS | Typecheck exits 0 and lint reports 0 warnings on the fixed tree. The fresh build on :3000 serves every route. |
| A4 | Service-role key never reaches the browser | PASS | The key's value and the string `SERVICE_ROLE` are absent from `.next/static`. `createAdminClient` is now used only in `src/app/api/events/route.ts`. |
| A5 | Migrations | PASS | `db reset` succeeds twice. `migration up` reports `"applied":[]` and `db diff` reports "No schema changes found". `npm run test:db` passes 152/152. |
| A7 | RLS matrix | **PASS** (was FAIL) | **Helper functions:** `POST /rpc/is_blocked_pair`, `/rpc/can_see_profile`, `/rpc/standing_rows` and `/rpc/event_guest_rows` all return 404 (PGRST202) for anon and for Sam. GraphQL introspection exposes none of them.<br>**Tara** (approved, unpaid): `profiles` returns only her own row, and `member_standing`, `event_guests` and `check_ins` return `[]`.<br>**Maya:** `profiles` returns Maya and Ravi, not Ben (block). **Ben:** Ravi and himself, not Maya.<br>**Ravi:** `event_guests` shows Maya tagged "Sunday Supper" and Ben with no tags.<br>**Hosts:** Hana sees every requester of her events, including Tara and Ben. Omar sees nothing of E1. Cleo (cohost) still reads E1's `event_private` and requests, as designed.<br>**Contact details:** Hana reads none of `member_contacts`.<br>**Server-only tables:** anon and authenticated users still get 401/403 on `analytics_events`. |
| A8 | Write rules | PASS | Everything from round 1 still holds: the `is_host` guard, the name-length limit, edits to another user's profile changing 0 rows, the waves block rule, sender-only waves, one connection per pair, and the request and payment status locks. B6 adds new rules, each confirmed below. |
| A9 | Email link sign-in | PASS | Links now point to `/auth/callback?next=…&token_hash=…&type=email`.<br>A new member lands on their requested page with one auth user, one profile and `is_host` false. Signing in again creates no second profile.<br>Reusing a link still gives "expired or was already used". Invalid and empty emails still show the inline error.<br>Sign-out, then back and reload, still go to `/sign-in?next=%2Fyou`.<br>**Cross-device:** a link requested in context A and opened in context B now lands B on `/events`, signed in (B2). |
| A10 | Route guards | PASS | **Signed out:** every member and host route still goes to `/sign-in?next=…`.<br>**Return paths:** the five open-redirect attempts all land on `/events`.<br>**Sam and Cleo:** `/host` gives 307 to `/host/apply`, which returns 200 with no host content in the body.<br>**Hana:** `/host` returns 200; `/host/apply` gives 307 to `/host`.<br>**Dashboard flip:** flipping Sam's `is_host` on and off works without signing out.<br>**Token refresh:** with the session cookie's `expires_at` forced into the past, `/you` returns 200 and the cookie holds a new access token that expires in the future. |
| A11 | Analytics | PASS | **Signed in:** `signed_in`, `page_viewed` and `tab_switched` carry the real uid.<br>**Signed out:** `page_viewed` and the new browser-sent `sign_in_link_requested` are stored with a null uid. A signed-out forged uid is stored as null; a signed-in forged uid is stored as the caller's own.<br>**Bad requests:** unknown event names, oversized, malformed and nested bodies return 400; GET returns 405.<br>**Direct database inserts:** inserting with a name outside the allow-list (`x_y`) now fails in the database (23514); `tab_switched` returns 201. |
| A12–A16 | Shell, type, accessibility, states, install | PASS (unchanged) | The only shared change is `.display { overflow-wrap: anywhere }`. The smoke and auth e2e tests, including axe, pass 13/13. |
| A17 | Smoke test and CI | PASS | `npm run test:e2e` passes 13/13 against the production build, including the new `auth.spec.ts` and the unit test that keeps the database and TypeScript event lists in sync. As in round 1, the full `CI=true` run on GitHub is left to Part B (B4). |

## Round 1 bugs

| Bug | Status | Evidence |
|---|---|---|
| B1 Block relationships readable through RPC | Fixed | The helpers now live in `private`; every RPC above returns 404, and the RLS policies still work (see A7). |
| B2 Email link failed on another device | Fixed | A link opened in a second browser context signs in and lands on the requested page. |
| B3 Approved but unpaid members could read profiles and standing | Fixed | Tara sees only herself (see A7). `docs/architecture.md` now says "in"; the founder still needs to be told about the wording change. |
| B4 Host title overflowed | Fixed | "Bartholomew-Alexandrovich Featherstonehaugh" and "Venkataraghavanarasimhan" both give `scrollWidth` 390 at 390px. See N1 for a remaining design issue. |
| B5 Service role used outside `/api/events` | Fixed | `grep createAdminClient src` finds only the definition and `/api/events`. |
| B6 Database rules looser than the flows | Fixed | Sam requesting draft E2 fails (403 RLS). Hana checking in Sam (no request) or Tara (approved) fails (403). Hana messaging Sam fails (403), while messaging Maya (in) works (201). Unknown analytics names fail with 23514. |
| B7 Old error stayed above "Check your inbox." | Fixed | From `/sign-in?error=link`, sending to a fresh address shows only "Check your inbox. Link sent to …", with no stale error. A rate-limited send replaces the old error with "Too many links sent. Wait a minute, then try again." rather than stacking both. |

## New findings (none block)

### N1 — The host title breaks a name in the middle of a word (severity: minor, design)
Because of `overflow-wrap: anywhere`, "Venkataraghavanarasimhan's events" at 390px renders as "Venkatar / aghavan / arasimh / an's / events" (screenshot `qa/r2-b4b.png`). Nothing overflows any more, but chopping a host's own name is the kind of thing a host notices. Fix in sprint 02, which designs the host app: a fluid size (e.g. `clamp(48px, 14vw, 96px)`) plus `hyphens: auto`, so only truly extreme names wrap mid-word. The host app is laptop-first, so this stays minor.

### N2 — Email link scanners can use up a link (severity: note, for Part B)
The `token_hash` link is consumed by a plain GET to `/auth/callback`. Mail security scanners that pre-open links (Outlook Safe Links, some corporate gateways) would use it up before the person taps, and they would see "already used". Gmail, which most of the pilot will use, doesn't do this. If B3 testing turns this up, the usual fix is a confirm step: the GET page shows a "Sign in" button that POSTs the token.

### N3 — Hosted setup steps (note)
As `fixes.md` says, the hosted project needs both email templates and an app URL in the redirect allow-list (`…/**`). Without the allow-list, Supabase falls back to the site URL, `{{ .RedirectTo }}` loses its `?next=`, and the link breaks. Add both to the founder steps before B1–B3.

## Scores (minimum)
Functionality 9/10 (9) · Product depth 8/10 (7) · Design 8/10 (7) · Code quality 8/10 (7)

- **Functionality 9:** all 17 Part A criteria pass in the running app. Part B (hosted project, Google, SMTP, GitHub run) is outside this sprint by design.
- **Product depth 8:** sign-in now works the way people actually use it (across devices), and every state is real: errors, rate limits, offline, 404 and no-JS.
- **Design 8:** unchanged from round 1. On direction and axe-clean; N1 is the one rough edge.
- **Code quality 8:** the helpers are out of the API surface. The rules now sit in the database with tests (152 pgTAP), the event allow-list is checked in two places and kept in sync by a test, and the service role is confined to the one agreed spot. The root `README.md` still describes "Around"; that is outside the contract but worth a line in sprint 01.

## Notes for the founder
- Sprint 00 passes. The generator can commit on `sprint/00-foundations`.
- One decision changed in the fix: **attendees can see each other's profiles only once both are "in" (paid, for paid events), not on approval.** That matches the spec ("who's coming" once you're in). `docs/architecture.md` is updated; please confirm.
- Before Part B: paste the two email templates into the hosted project, and add the app URL with `/**` to Authentication → URL Configuration.

---

# QA round 1 — 2026-11-28
Result: FAIL

Tested on branch `sprint/00-foundations`. Commit 2f0112f holds the legacy move; the rest of the build is uncommitted in the working tree. Setup:

- Local Supabase stack, reset with `supabase/seed.sql` before and after testing.
- Production server on http://localhost:3000.
- A clean copy of the tree (no `node_modules`, `.next` or `.env.local`), used for A1 and for one throwaway build on :3100 that added a throwing route and a slow route for A15. Those test routes exist only in that copy.
- Playwright (Chromium) at 390×844. Two or more browser contexts were used whenever two people or two devices were involved.
- PostgREST calls made with JWTs minted for each test user, and direct SQL in `supabase_db_huco`.

The test scripts are in the scratchpad under `qa/`: `rest.py`, `flows.cjs`, `install.cjs`, `shots.cjs` and `boom.cjs`.

## Criteria

| # | Criterion | Result | Evidence |
|---|---|---|---|
| A1 | Clean checkout: ci, typecheck, lint, build; `legacy/` excluded | PASS | In the clean copy, `npm ci`, `typecheck`, `lint` (0 warnings) and `build` all exit 0. A deliberate type error dropped into `legacy/src/lib/` still gives typecheck 0 and lint 0. |
| A2 | `legacy/README.md` matches git; moves not deletes; old routes 404 | PASS | All 70 tracked files under `legacy/` are covered by the README. Commit 2f0112f has 53 renames and no deletions. `/join/x`, `/space/x`, `/venues`, `/admin/x`, `/api/join`, `/api/admin/login`, `/api/interactions` and `/api/profile` all return 404 with huco's "Wrong door." page. |
| A3 | `.env.example`; no env files tracked | PASS | It lists the three Supabase variables with empty values, and the code reads only those three. `git ls-files` shows only `legacy/.env.example` (Around's file, which has no values). |
| A4 | Service-role key never reaches the browser | PASS | `admin.ts` imports `server-only`. The key's value and the string `SERVICE_ROLE` are both absent from `.next/static`. No `NEXT_PUBLIC_` variable holds the key, and no client component imports the admin client. One deviation from the contract wording is logged as B5. |
| A5 | `db reset`, `migration up` reports nothing, `db diff` reports no drift, reset twice | PASS | Reset succeeded. `migration up` returned `"applied":[]`. `db diff` returned "No schema changes found". A second reset also succeeded. `npm run test:db` passed 140/140. |
| A6 | Tables with RLS; views use `security_invoker` | PASS (with note) | The pgTAP schema tests cover every table and `relrowsecurity`. Both views are `security_invoker = true`, but each one selects from a SECURITY DEFINER function, so that setting has no effect: RLS is actually enforced by the filters inside the functions. The contract's fallback ("proven not to bypass RLS in A7") holds: anon, Sam and Tara get the right rows from both views. |
| A7 | RLS matrix | **FAIL** | Most of the matrix holds (details below). However, **anon and any signed-in user can read anyone's blocks** by calling `rpc/is_blocked_pair`. Both anon and Sam called it with Ben's and Maya's ids and got `true`. This breaks "nobody signed in can read anyone else's blocks" and "anon reads zero rows from blocks". See B1. |
| A8 | Write rules and constraints | PASS | 140 pgTAP tests pass, and I confirmed the rules over REST as real users:<br>- Tara setting her own request to `in`, or her payment to `paid`, changes 0 rows.<br>- Sam setting `is_host`, and Hana clearing her own, both fail with 42501 "is_host can only be set by huco". Sam can still edit his own `name` (emoji worked) and `show_shared_communities`.<br>- A 61-character name is rejected (23514). Sam editing Maya's profile changes 0 rows.<br>- Maya waving to Ben fails with "cannot wave across a block".<br>- Maya waving to Ravi succeeds, and Ravi cannot read that wave. When Ravi waves back, exactly one connection is created. Maya and Ravi can read it; Ben cannot.<br>- Maya cannot insert a `member_contacts` row for Sam.<br>- Analytics: inserting your own row returns 201. Another user's id or a null id returns 403 (RLS). Anon inserts return 401. PATCH and DELETE return 403. |
| A9 | Email link sign-in, sign-out, no duplicate profile, error states | PASS | A new address landed on `/waves`, its requested page. That created one `auth.users` row and one `profiles` row with `is_host` false.<br>Sign-out returns to `/sign-in`. Back and reload then go to `/sign-in?next=%2Fyou`, so no member content is shown.<br>Signing in again creates no second profile.<br>`not-an-email` and an empty field each show the inline error "Enter an email address like name@example.com." with `aria-invalid`.<br>Reusing a link gives the error "That link has expired or was already used. Send a new one."<br>Double-tapping the send button sends 1 email (the button disables while pending).<br>Opening the link on another device fails; see B2. |
| A10 | Route guards | PASS | **Signed out:** `/`, `/events`, `/waves`, `/you`, `/events/abc`, `/host`, `/host/apply` and `/host/x` all go to `/sign-in?next=…`.<br>**Public with no redirect:** `/sign-in`, `/manifest.webmanifest`, `/sw.js`, all four icons, `/offline.html` and `/api/events` (POST returns 202).<br>**Return paths:** after sign-in, `next` values `https://evil.example`, `//evil.example`, `/\evil.example`, `%2F%2Fevil.example` and `javascript:alert(1)` all land on `/events`.<br>**Sam and Cleo** (Cleo is a cohost): `/host` and `/host/anything` give 307 to `/host/apply`, whose body has no host content; `/host/apply` gives 200 directly, so one hop and no loop. Signing in with `next=/host` lands on `/host/apply`.<br>**Hana:** `/host` gives 200 "Hana's events"; `/host/apply` gives 307 to `/host`.<br>**Dashboard flip:** setting Sam's `is_host` to true via SQL gives "Sam's events" on his next request; setting it back sends him to `/host/apply`. No sign-out needed either way.<br>**Token refresh:** I forced the session cookie's `expires_at` into the past. The next `/you` request returned 200, and the cookie now holds a new access token that expires in the future. |
| A11 | Analytics logging | PASS | For a new user: `signed_in{method:email}`, `page_viewed{/waves}`, `tab_switched{you, from /waves}` and `page_viewed{/you}`, all with the real uid.<br>Signed-out `page_viewed{/sign-in}` is stored with a null user id.<br>A signed-out POST with a forged Maya id is stored with a null id. A signed-in forged POST is stored with the caller's own id.<br>An unknown event name, a 5 KB body, malformed JSON and nested props each return 400 and write nothing. GET returns 405. The route returns only `{ok}`. |
| A12 | 390×844 shell, nav, tab switching | PASS | Body is rgb(22,15,43). The nav is `position: fixed` on a Moon pill (rgb(246,241,255)); the active tab is a Night pill with Moon text, the inactive tabs are Deep lilac. `scrollWidth` is 390 on every tab. URLs change correctly, back and forward work, and refresh keeps the tab (smoke test and manual check). |
| A13 | Display type; one short line; content clear of nav | PASS | Each h1 is Bricolage at 76px, `font-stretch: 75%`, weight 800, and genuinely condensed: the same text is 444px wide at 75% and 581px at 100%. Each tab has one Figtree `<p>`. The last content ends at y=708; the nav pill starts at y=764. |
| A14 | Accessibility | PASS | `<nav aria-label="Main">`. Each tab is a 92×52 link with a text label, and the active one has `aria-current="page"`. Tab order is Events, Waves, You, each with a 3px Deep lilac outline on Moon (10.2:1); Enter activates a tab. On sign-in, the focus ring is 3px Sun on Night (14.5:1). Text contrast: Moon on Night 16.7, Moon muted on Night 11.3, Deep lilac on Moon 10.2, Ink on Sun 12.4. `lang="en"`. Reduced motion is honoured in CSS. axe finds no violations at any impact on `/events`, `/waves`, `/you`, `/sign-in`, the 404 page and `/host/apply`. |
| A15 | 404, error, loading, no-JS sign-in | PASS | The 404 page is "Wrong door." on Night with a "Go to Events" pill. On the throwaway route that throws, the error screen reads "That didn't load." with "Try again", and the nav stays. On the slow route, client navigation showed the `aria-busy` skeleton with no white flash. With JavaScript off, `/sign-in` renders on Night, and submitting the email form still works (server action) and shows "Check your inbox." |
| A16 | Installability | PASS | Manifest is `application/manifest+json` with every required field, including Night for both colours and a 512px maskable icon. All icons return 200 `image/png`. The service worker reaches `activated` and controls the page after reload, and offline navigation shows "Offline.". CDP `getInstallabilityErrors` returns `[]`, and `getAppManifest` reports no errors. `theme-color` and `apple-touch-icon` tags are present. |
| A17 | Smoke test and CI workflow | PASS | `npm run test:e2e` passes 8/8 (5 unit, 3 e2e including axe) with no secrets. I ran every step of `ci.yml` locally except `supabase start` with its `-x` exclusions and the CI-mode `webServer` (`npm run start`), which I did not run under `CI=true`. A green GitHub run is B4. |

Two RLS findings are not contract failures but are bugs: B3 (Tara, approved but unpaid, can read the guest list through `profiles`) and B6 (members can write data before the matching features exist).

## Bugs

### B1 — Anyone can find out who blocked whom (severity: blocker)
Steps:
1. With the anon key and no session: `POST /rest/v1/rpc/is_blocked_pair` with body `{"a":"<Ben's id>","b":"<Maya's id>"}`.
2. Repeat as Sam, a stranger to both.

Expected: blocks are server only (architecture), and contract A7 says nobody reads anyone else's blocks.
Actual: both calls return `true`.

Cause: the RLS helpers in `public` are SECURITY DEFINER, so PostgREST exposes them, and `is_blocked_pair(a, b)` takes any two ids even though the migration's own header says helpers "only ever answer about auth.uid()". User ids are not secret: they appear in `profiles`, `event_guests`, `check_ins` and `connections` for co-attendees, so a co-attendee can find out whether someone blocked them, or whether two other people blocked each other. `can_see_profile(p_user)` is exposed the same way; it only answers about the caller, so it leaks much less.

Fix direction: move the helpers into a non-exposed schema (e.g. `private`), granting execute to `authenticated` so policies still work. Or make the block helper one-sided, e.g. `is_blocked_with(other)` using `auth.uid()`. Add a pgTAP test that the `rpc/` endpoint is unavailable to anon and authenticated users.

### B2 — The email link fails when opened on another device or browser, and says "already used" (severity: major)
Steps:
1. Context A (e.g. a laptop): request a link for a new address on `/sign-in`.
2. Context B (e.g. the phone's mail app or its in-app browser): open the link from Mailpit.

Expected: either sign-in succeeds, or an honest message such as "open the link on the device you asked from".
Actual: B lands on `/sign-in?error=link` with "That link has expired or was already used." The link had not been used. The auth user was still created.

The PKCE flow needs the code-verifier cookie from the browser that requested the link. Asking on a laptop and tapping on a phone, or tapping in an iOS mail app's in-app browser, is normal behaviour for both members and hosts, and today it dead-ends with a false message. Fix direction: put a `token_hash` link in the email template and call `verifyOtp` in `/auth/callback`, which works across devices. Otherwise, at least detect the missing verifier and say so. Sprint 01 owns the designed sign-in, but this is the auth plumbing that sprint 00 owns.

### B3 — Approved but unpaid members can read the whole guest list through `profiles` (severity: major, founder decision)
Steps:
1. As Tara (E1, approved, unpaid): `GET /rest/v1/profiles?select=name,hook`.
2. Also: `GET /rest/v1/member_standing`.

Expected (spec P0, "Event page once in": who's coming and their profiles; the contract gates `event_guests` and `event_private` on `in`): Tara can't see who's coming until she has paid.
Actual: Tara gets Maya, Ravi and Ben with their hooks, and their standing, while `event_guests` correctly returns `[]`. `can_see_profile` treats `approved` the same as `in`. That follows the architecture's wording ("people approved for the same event"), but it makes the guest-list gate pointless: an unpaid, or never-paying, approved person can list every attendee.

Decide whether profile visibility follows `in` (my recommendation) or `approved`. Then align `can_see_profile` and `standing_rows`, and add a test case for Tara.

### B4 — Host title overflows the screen with a long name (severity: minor)
Steps:
1. Set Hana's name to "Bartholomew-Alexandrovich Featherstonehaugh" (within the 60-character limit).
2. Open `/host` at 390px.

Expected: the title wraps or scales.
Actual: `scrollWidth` is 778 against a 390px viewport; the 96px title is cut off on the right. Long single-word names are common in Gurgaon (e.g. "Venkataraghavan's events"), and hosts will check from their phones. Fix: `break-words`, `hyphens-auto`, or a size that shrinks with the viewport width (fluid `clamp()`).

### B5 — The service role writes analytics from the sign-in server actions, not only from `/api/events` (severity: minor)
`src/app/sign-in/actions.ts` (`trackSignedOut`) uses `createAdminClient()` to log `sign_in_link_requested` and `sign_in_google_started`. The contract (What will be built) and founder decision 4 restrict the service role to signed-out events "inside `/api/events` only". The key stays on the server, so A4 still passes. Fix: send these through the same `recordFromBody` path, or update the architecture to name this exception.

### B6 — Database rules looser than the flows they will serve (severity: minor, for sprints 03, 06 and 07)
Each of these was confirmed over REST:
- **Requests:** Sam can request the draft event E2 (201). `requests_insert_own` doesn't check that the event is published.
- **Check-ins:** Hana can check in Sam to E1 (201), although Sam has no request. Sam then shows up in Maya's `check_ins` and becomes wave-eligible. Cohosts can do the same.
- **Messages:** Hana can insert a message to Sam, who has no tie to E1, and Sam can read it. Hosts can message anyone.
- **Analytics:** signed-in users can insert their own analytics rows straight through PostgREST with any name matching `^[a-z_]+$` and any props, bypassing the allow-list in `/api/events`. This only pollutes their own rows.

Not a sprint 00 failure. Tighten these in the sprint that builds each flow, and add tests.

### B7 — The old error stays on screen after a new link is sent (severity: minor)
Steps:
1. Open `/sign-in?error=link`.
2. Enter an email and send.

Expected: only "Check your inbox."
Actual: "That link has expired or was already used. Send a new one." stays above "Check your inbox." Two conflicting messages on one screen also break the one-sentence rule. Screenshot: `s-sent-long.png`. There is also no way to change a mistyped email once the link is sent; leave that to sprint 01.

## Scores (minimum)
Functionality 8/10 (9) · Product depth 7/10 (7) · Design 8/10 (7) · Code quality 7/10 (7)

- **Functionality 8:** 16 of 17 criteria pass, and A7 fails on a real privacy leak. Below the minimum, so the sprint fails.
- **Product depth 7:** the error, loading, offline, 404 and no-JS states are real and tested. B2 is a dead end real members will hit, and B3 undercuts the paid-gate.
- **Design 8:** on the Invite direction. One loud headline per screen, condensed type that genuinely renders condensed, a clean floating pill, strong focus states, axe clean. Placeholder screens are bare, but they are meant to be empty. B4 and B7 cost a point.
- **Code quality 7:** typed and small, with good tests (140 pgTAP, plus unit tests for the analytics rule), and the data rules are enforced in the database. Against that:
  - SECURITY DEFINER helpers are exposed through the API (B1).
  - The views' `security_invoker` is cosmetic.
  - The service-role scope is wider than agreed (B5).
  - The root `README.md` still describes "Around".

## Notes for the founder
- The sprint is close. One blocker (B1) is a small, contained fix in the migration plus a test. B2 and B3 are worth fixing before real people sign in, and B3 needs your decision: can approved-but-unpaid members see who's coming? The spec says the guest list unlocks once you're in; the database currently shows names and hooks from approval onwards.
- B2 matters in practice. Hosts in particular will often ask for a link on a laptop and open it on their phone, and today that says the link was "already used".
- Part B (hosted project, Google sign-in, real SMTP, green GitHub run) is untested by design and carries into sprint 01.
