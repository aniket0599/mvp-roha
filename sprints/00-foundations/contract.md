# Sprint 00 — Foundations

Status: agreed (evaluator, 2026-11-28)

Read `docs/architecture.md` and `docs/design-direction.md` first.

## Founder steps (Aniket, before the build reaches them)

1. **Supabase project:** at supabase.com/dashboard → New project, name `huco`, region Mumbai (ap-south-1). Save the database password in a password manager. Leave the old paused `around` project as it is (delete any time; nothing in it is needed).
2. **Keys:** from Project Settings → API, copy the project URL, the anon key and the service_role key into a local `.env.local` (never committed, never pasted into chat). `.env.example` lists the names.
3. **Google sign-in:** in Google Cloud Console, create an OAuth client (web) with Supabase's callback URL as the redirect; paste the client ID and secret into Supabase → Authentication → Providers → Google.
4. **Email sender:** create an account with an SMTP provider (for example Resend), verify `huco.space` by adding the DNS records it gives you at Hostinger, then enter the SMTP details in Supabase → Authentication → SMTP.
5. **Sign-in emails and redirects** (added after QA round 1): in Supabase → Authentication → Emails, paste `supabase/templates/magic_link.html` into Magic link and `supabase/templates/confirmation.html` into Confirm signup; in Authentication → URL configuration, add the app's URL followed by `/**` to the redirect allow-list. Without these, sign-in links break.

Steps 3 and 4 can wait. Everything in Part A below is built and tested against a **local Supabase stack** (`npx supabase start`, Docker), including the email link (captured by the local mail catcher), so no founder step blocks Part A. Part B needs steps 1–4.

## What will be built

- Versioned migrations in `supabase/migrations/` for every pilot table in `docs/architecture.md` (profiles, communities, community_members, events, event_private, requests, payments, check_ins, waves, connections, messages, feedback, notification_outbox, blocks, reports, analytics_events, and `member_contacts` (founder decision 2)), with row-level security on each, the views `member_standing` and `event_guests`, the connection trigger and the database-enforced rules listed in the architecture. Not `payment_alerts` or `inbox_connections` (P1). `supabase/schema.sql` (Around) is moved to `legacy/`.
- A seed file (`supabase/seed.sql`) with the RLS test cast below, and a committed, re-runnable database test suite (`supabase/tests/`, pgTAP via `npx supabase test db`, or an equivalent script) that proves criteria A5–A8.
- Supabase Auth with Google and email sign-in link. No phone OTP. A trigger creates an empty `profiles` row on each new auth user's first sign-in.
- `profiles` gains `is_host boolean not null default false` (settable only by the service role; the founder flips it in the Supabase dashboard) and `show_shared_communities boolean not null default true` (read by `event_guests`; the settings toggle is sprint 08).
- `member_contacts` (user_id PK/FK to auth.users, phone, whatsapp_opt_in, updated_at): owner may select/insert/update their own row; no one else, hosts included. The server reads it with the service role for sending.
- `analytics_events`: authenticated users may INSERT only rows with `user_id = auth.uid()`; no SELECT/UPDATE/DELETE for anon or authenticated. Signed-out events are written server-side (service role, inside `/api/events` only).
- `middleware.ts` replaced: refreshes the Supabase session and guards `/host/*` (`profiles.is_host`) and member-only routes. A signed-in non-host visiting `/host/*` goes to `/host/apply`, a "Want to host?" placeholder (the real request form is sprint 02). The Around `around_uid` cookie is gone.
- A **minimal** `/sign-in` route (Google button, email field, Invite tokens) so the auth plumbing can be tested. The designed sign-in, 18+ step and profile form belong to sprint 01.
- Code layout: `src/lib/repos/` (Supabase + in-memory) for what this sprint uses (profiles, analytics); `src/lib/design/` tokens. Service modules in `src/lib/services/` are created in the sprint that first calls them (no empty shells; see Evaluator review).
- Server-only Supabase admin client (service-role key) behind `import "server-only"`; the browser uses only the anon key and the user's session.
- Retired code moved to `legacy/`, excluded from the TypeScript build and from routes. Nothing deleted.
- Invite design tokens in `tailwind.config.ts` replacing the "Urban Humanist" tokens (Night, Night raised, Moon, Moon muted, Lilac, Mint, Sun, Ink on Sun, Deep lilac; Bricolage Grotesque condensed and Figtree, via `next/font`).
- Installable-app shell: web manifest, icons (192, 512, maskable), service worker registration, and the floating three-tab navigation (Events, Waves, You) with an empty screen per tab.
- `npm run typecheck`, `npm run lint`, `npm run test:e2e` scripts, and a GitHub Actions workflow (`.github/workflows/ci.yml`) running typecheck, lint, build and the Playwright smoke test on every push and pull request.
- `.env.example` rewritten for huco (variable names only).

## Not in this sprint

Any feature screen beyond the empty tab screens and the minimal sign-in route; the designed sign-in, 18+ confirmation and profile (sprint 01); payments; sending notifications; Vercel (founder decision 5); the real-phone "Install app" check (moved to sprint 05); `payment_alerts`, `inbox_connections`.

## RLS test cast (seeded)

| Person | Role |
|---|---|
| Hana | Host (`is_host` true; role `host` in community C1); owns published event E1 (paid) and draft event E2 |
| Omar | Host (`is_host` true) of a different community C2 with event E3 |
| Maya | Member of C1: request on E1 status `in`, payment `paid`, checked in to E1; has a `member_contacts` row |
| Ravi | Member of C1: request on E1 status `in`, checked in to E1 |
| Tara | Member: request on E1 status `approved`, payment `pending`, not checked in |
| Sam | Signed-in stranger: no requests anywhere; has a `member_contacts` row |
| Ben | Member of C1, request `in` and checked in to E1, has blocked Maya; `show_shared_communities` false |
| Cleo | Member with role `cohost` in C1 but `is_host` false (proves the guard reads `is_host`, not community roles) |
| anon | Signed-out visitor (anon key, no session) |

Tests run as each of these via `set local role` + `request.jwt.claims` (or real sessions), never as `postgres`/service role.

## Acceptance criteria

### Part A: must pass for sprint 00 to pass (no founder steps needed)

**Build and repo**

A1. On a clean checkout, `npm ci`, `npm run typecheck`, `npm run lint` and `npm run build` all exit 0 with no TypeScript or lint errors. `tsconfig.json` and ESLint exclude `legacy/`; adding a deliberate type error inside `legacy/` does not fail the build.

A2. Each file and folder moved to `legacy/` is listed in `legacy/README.md` with one line on why it was retired, and the list matches `git` exactly (every file under `legacy/` appears; every retired item in the architecture's cross-reference table that existed in the repo is either in `legacy/` or listed as kept/adapted). `git log --follow` shows moves, not delete + add. Old routes `/join/x`, `/space/x`, `/venues`, `/admin/x` and their APIs return the app's 404 page.

A3. `.env.example` lists `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` (and any other variable the code reads) with no real values; no Around-only variables remain. `git ls-files` contains no `.env`, `.env.local` or key values.

A4. The service-role key never reaches the browser: no `NEXT_PUBLIC_` variable holds it; the module that reads it imports `server-only`; after `npm run build`, grepping `.next/static` for the key's value and for `SERVICE_ROLE` finds nothing; no client component imports the admin client.

**Database**

A5. On a fresh local stack, `npx supabase db reset` applies every migration and the seed with no errors. Running `npx supabase migration up` afterwards reports nothing to apply, and `npx supabase db diff` reports no drift. Running `db reset` a second time gives the same result.

A6. Every pilot table in `docs/architecture.md` exists with RLS enabled (checked via `pg_class.relrowsecurity`) and the key columns listed there. Both views exist and are created with `security_invoker = true` (or are otherwise proven not to bypass RLS in A7).

A7. RLS matrix, proven by the committed test suite and spot-checked by the evaluator in SQL:
  - **anon** reads zero rows from profiles, community_members, event_private, requests, payments, check_ins, waves, connections, messages, feedback, notification_outbox, blocks, reports, analytics_events, member_standing and event_guests; reads published events (E1, E3) and communities but not the draft E2.
  - **Sam (stranger)** reads only his own profile; zero rows of others' requests, payments, check_ins, waves, connections, event_private; cannot read E1's guest list.
  - **Tara (approved, unpaid)** reads her own request and payment; does **not** read E1's `event_private` (venue, address, UPI) because the event is paid and she is not `in`; cannot read Maya's request or payment.
  - **Maya (in)** reads E1's `event_private` and E1's guest list; does not see Ben anywhere (blocked pair), and Ben does not see Maya.
  - **Hana (host)** reads every request, payment and requester profile for E1 and E2, and her own `event_private`; reads **nothing** of Omar's E3 requests, payments or `event_private`. Omar likewise cannot read E1's.
  - Nobody signed in (any of the cast) can read notification_outbox, reports or analytics_events, or anyone else's blocks (a member may read only blocks they created, if the build allows that at all).
  - `profiles` has no email or phone column, and no view exposes `auth.users` email or phone.
  - **member_contacts:** each person reads only their own row; Hana (host) reads zero rows, including Maya's, Ravi's and Tara's; anon reads zero rows; no view or join exposes it.
  - **event_guests**, viewed as Ravi for E1: Maya's row carries the C1 shared-community tag; Ben's row appears with no shared-community tags (`show_shared_communities` false) but is still listed. Viewed as Maya, Ben's row is absent (block).

A8. Write rules and constraints, proven by tests (each must fail with an error, not silently do nothing):
  - A second request by Maya for E1 is rejected (unique event_id, user_id).
  - Two `pending` payments with the same amount on the same event are rejected; the same amount on two different events, or a `paid` + a `pending` with the same amount, is allowed.
  - A member cannot insert a request for another user, cannot change their own request status (e.g. Tara to `in`), cannot insert or update a payment to `paid`, cannot insert a check_in, cannot insert into connections directly, cannot update another person's profile.
  - Request and payment status columns accept only the listed values.
  - No member or host can set `is_host` on any profile, their own included: an update as Sam or Hana to `is_host` fails or leaves it unchanged, and a profile insert or upsert with `is_host = true` (if any insert path exists) stores false or fails; the first-sign-in trigger always creates `is_host = false`. Only the service role can change it. Sam can still update his own `show_shared_communities` and other own-profile fields, so the column guard is column-level, not a blanket block.
  - A member can insert, read and update their own `member_contacts` row and cannot insert or update one for another user.
  - An authenticated insert into `analytics_events` with `user_id` = their own id succeeds; with another user's id, or null, it fails; an anon insert fails; select, update and delete return nothing or fail for anon and authenticated.
  - A wave insert fails unless both sender and recipient are checked in to that event (Tara → Maya on E1 fails; Maya → Ravi succeeds); a wave to or from a blocked person fails (Maya ↔ Ben); a member cannot insert a wave with someone else as `from_id`.
  - Waves are readable by the sender only: Ravi cannot read Maya's wave to him.
  - When Ravi waves back, exactly one `connections` row is created for the pair (repeat waves do not duplicate it), with `first_event_id` = E1, readable by Maya and Ravi only.
  - `member_standing` for Maya in C1 shows 1 show-up derived from check_ins; deleting her seeded check-in (as postgres in the test) changes it to 0; there is no writable standing column.

**Auth and routing**

A9. Email sign-in link on the local stack: entering an address on `/sign-in` sends a link (visible in the local mail catcher); opening it creates an `auth.users` row and exactly one `profiles` row for that user, and lands on the member app signed in. Signing out ends the session: a refresh shows signed-out state and member routes redirect to `/sign-in`. Signing in again with the same address creates no second profile. An invalid email shows an inline error; a used or expired link shows an error with a way back to `/sign-in`, not a stack trace.

A10. Route guards, tested in two browser contexts:
  - Signed out: `/`, `/events`, `/waves`, `/you` (or the actual member routes, named in the build), `/host` and `/host/apply` redirect to `/sign-in` with the requested path preserved; after signing in the person returns to the page they asked for (and a non-host returning to `/host` then lands on `/host/apply`). The `next` path only accepts same-origin relative paths (`/sign-in?next=https://evil.example` does not leave the app).
  - Public without a session, never redirected: `/sign-in`, the auth callback route, `/api/events`, the manifest, `sw.js`, icons and static assets. The service worker and manifest load with 200 for a signed-out visitor.
  - Signed in as a non-host (`is_host` false: Sam, and Cleo despite her `cohost` role): `/host` and `/host/anything` redirect to `/host/apply`; `/host/apply` returns 200 directly (redirect chain of at most one hop from `/host`, checked in the network log), shows a "Want to host?" placeholder on Night with a way back to Events, and the HTML of every redirect response contains no host content.
  - Signed in as Hana (`is_host` true): `/host` renders (an empty placeholder is fine); `/host/apply` sends her to `/host` (or renders without looping; either way no loop).
  - Flipping `is_host` with the service role takes effect on the person's next request without signing out (the guard reads the database or a claim refreshed on each request, not a value cached until sign-out); flipping it back removes `/host` access the same way.
  - The session survives a page refresh and an expired access token is refreshed by middleware (evaluator checks by waiting past expiry or shortening JWT expiry in local config).

A11. Analytics still log: a page view and a tab switch while signed in each write a row to `analytics_events` with the real `auth.uid()` as user id and the event name; signed-out views are written server-side with a null user id (via `/api/events`), never by a browser insert. Nobody can read analytics_events through the anon or user client. Because `/api/events` holds the service role and is reachable without a session, it must not become a write-anything endpoint:
  - With a session, `/api/events` writes with the user's session client (the RLS insert rule), not the service role; a `user_id` in the request body is ignored.
  - Without a session, it writes with `user_id` null even if the body supplies a user id (POST with a forged `user_id` of Maya stores null).
  - Event names are checked against a typed allow-list; an unknown name or a malformed or oversized body (over a few KB) returns 400 and writes nothing.
  - The route returns no row data and never echoes the service-role key or database errors to the client.

**App shell and design**

A12. At 390×844 (Playwright, Chromium): each tab screen has the Night `#160F2B` body background, Moon text, no horizontal scroll, and the floating Moon pill navigation fixed at the bottom with Events, Waves and You visible as text labels. The active tab is a Night pill. Tapping each tab changes the URL and the screen; back and forward buttons move between tabs correctly; a refresh keeps the current tab.

A13. Each tab's empty screen has one heading in Bricolage Grotesque condensed (computed `font-family` includes Bricolage, `font-stretch` 75%, weight 800) and at most one short sentence in Figtree. No paragraphs, no all-caps labels. The last content on the page is not hidden behind the nav (bottom padding includes the nav height and `env(safe-area-inset-bottom)`).

A14. Accessibility: the nav is a `<nav>` with an accessible name; each tab is a link with a text label and `aria-current="page"` on the active one; Tab key reaches the three tabs in order with a visible focus indicator of at least 3:1 contrast against its background; every tap target in the nav is at least 44×44px; all text meets 4.5:1 (checked for Moon on Night, Moon muted on Night, Deep lilac/Night on Moon in the nav, and the sign-in page); `<html lang="en">`; any motion respects `prefers-reduced-motion`. axe-core run in Playwright reports no serious or critical violations on each tab and `/sign-in`.

A15. States: an unknown URL shows a 404 page on Night with a way back to Events; a thrown error in a member route shows an error screen with a retry (Next `error.tsx`), not a white screen; a route-level loading state exists for member routes so a slow session check never shows unstyled content or a white flash; with JavaScript disabled, `/sign-in` still renders readable text on Night.

A16. Installability (automated): `/manifest.webmanifest` (or `/manifest.json`) is served with a JSON content type and has `name`, `short_name` (huco), `start_url`, `scope`, `display: standalone`, `background_color` and `theme_color` = Night, and icons at 192 and 512 including one `purpose: maskable`, each URL returning 200 with an image type. A service worker registers, reaches `activated`, and controls the page after reload; it has a fetch handler. Chrome DevTools Protocol `Page.getInstallabilityErrors` returns an empty list on localhost. `apple-touch-icon` and `theme-color` meta tags are present.

A17. The Playwright smoke test (in the repo) opens the app at 390×844, signs in or uses the in-memory/no-auth path documented in the test, switches through all three tabs asserting each screen, and runs axe. It passes locally via `npm run test:e2e` and needs no secrets or hosted Supabase. `.github/workflows/ci.yml` runs typecheck, lint, build and this test on push and pull_request; the evaluator runs the workflow's steps locally (or with `act`) and they pass.

### Part B: verified after founder steps 1–4 (does not block sprint 00; carried into sprint 01's QA)

B1–B3 need steps 1–4; B4 needs the founder to ask for a push.

B1. The migrations apply cleanly to the hosted Mumbai `huco` project (`npx supabase db push`), and the A7 RLS spot checks pass against it.

B2. Google sign-in on the hosted project creates an `auth.users` row and one `profiles` row, returns to the app signed in, and sign-out ends the session.

B3. An email sign-in link arrives from the custom SMTP sender on `huco.space` (not Supabase's default sender) in a real Gmail inbox, not spam.

B4. The CI workflow shows a green run on GitHub for the sprint branch (after the founder asks for a push).

B5. Moved to sprint 05 (founder decision 5): the real-phone "Install app" check. Manifest and service-worker checks stay in A16.

## Evaluator review

Reviewed 2026-11-23 by the evaluator against `CLAUDE.md`, `docs/spec.md`, `docs/architecture.md`, `docs/design-direction.md` and `docs/harness.md`.

Changes made:

1. **Split into Part A (must pass now) and Part B (after founder setup).** Old criterion 5 depended on founder steps 3–4. Part A uses the local Supabase stack (Docker is installed; the CLI runs via `npx supabase`), whose mail catcher makes the email link testable without SMTP. Google, real SMTP, hosted project, GitHub green run and real-device install move to Part B and are carried into sprint 01's QA. Sprint 00 passes on Part A alone.
2. **Criterion 1** tightened: clean checkout, lint added, and a check that `legacy/` really is excluded. `typecheck`, `lint` and `test:e2e` scripts did not exist in `package.json`; now in scope. ESLint is not configured in the repo yet.
3. **Criterion 2** ("running them twice changes nothing") made concrete: `db reset`, `migration up` reports nothing, `db diff` shows no drift.
4. **Criterion 3** extended: RLS tested as anon, stranger, approved-unpaid member, member who is in, host, and a second host, using a named seeded cast; views included (Postgres views bypass RLS unless `security_invoker`, a real leak risk for `event_guests`); `event_private` (venue, address, host UPI) added, the most sensitive table and missing from the original list; no email/phone on profiles.
5. **Criterion 4** extended to every database rule in the architecture: wave block rule, sender-only wave reads, the connection trigger (once per pair), member write restrictions (cannot self-approve, self-mark paid, self-check-in), status enums, and `member_standing` derived from check_ins. Each must fail loudly.
6. **Criterion 5** made testable in Part A via the email link, with duplicate-profile, sign-out, invalid email and expired-link cases.
7. **Criterion 6** extended: return to the requested page after sign-in, no host content in the HTML for non-hosts, a real host passes, session refresh works. A minimal `/sign-in` route is now explicitly in scope (the original contract needed one for this criterion but did not list it).
8. **Added** A3 `.env.example`, A4 service-role key never in the browser bundle, A11 analytics still logging with real user ids, A13–A15 typography, accessibility (focus, contrast, tab labels, 44px targets, axe) and 404 / error / loading states.
9. **Criterion 8** ("Chrome on Android offers Install app") cannot be observed in headless Playwright. Split into A16 (manifest fields, icons, active service worker, CDP `getInstallabilityErrors` empty) and B5 (real phone, deployed HTTPS).
10. **Criterion 10** ("passes in CI") was ambiguous: no CI exists in the repo. Now a GitHub Actions workflow whose steps must pass locally (A17), with the green GitHub run in B4, because pushing needs the founder's say-so. "Checks on every commit" now means CI on push and pull request, not a pre-commit hook.
11. **Scope trimmed:** "empty service shells" in `lib/services/` removed; they would be dead code with no callers (code-quality minimum). Create each service in the sprint that first uses it. `payment_alerts` and `inbox_connections` explicitly excluded (P1). Paths corrected to `src/lib/...` to match the repo.
12. Noted: `supabase/schema.sql` (Around) has its own `connections` and `analytics_events` tables with text ids; the new migrations replace them and the old file moves to `legacy/`. `qr-codes/` is git-ignored generated output, so it is not part of the legacy move.

## Founder decisions (28 Nov 2026)

1. **Sprint 00 / 01 split:** sprint 00 owns the auth plumbing (Google and email link providers, session, middleware, the trigger that creates an empty profile on first sign-in) and every table with RLS. Sprint 01 owns the designed sign-in screen, the 18+ step, the profile form and the standing display.
2. **Phone number:** in `member_contacts` (user_id PK/FK, phone, whatsapp_opt_in, updated_at). The owner can read, insert and update their own row; no one else can, hosts included. The server reads it with the service role to send messages.
3. **Guest-list opt-out:** `profiles.show_shared_communities boolean not null default true`, added now. "Shared communities" means the tags on guest cards showing communities both people belong to. The settings toggle is sprint 08.
4. **Analytics:** signed-in users may INSERT only rows with `user_id = auth.uid()`; no SELECT/UPDATE/DELETE for anon or authenticated. Signed-out events are written server-side.
5. **Vercel:** out of sprint 00. The real-phone "Install app" check moves to sprint 05; manifest validation stays here.
6. **Host:** `profiles.is_host boolean not null default false`, settable only by the service role (the founder flips it in the Supabase dashboard; no self-serve). Community ownership stays in `community_members` (role host/cohost). A signed-in non-host visiting `/host` goes to `/host/apply` ("Want to host?" placeholder; the real form is sprint 02); a signed-out visit to a member-only route goes to sign-in.

## Evaluator re-review (2026-11-28)

Checked the founder decisions against the criteria. All six are reflected; changes made so they are testable and consistent:

1. **A11 vs the service role in `/api/events`.** No contradiction with A4 (the key stays server-side), but a public route holding the service role could write anything. Added: signed-in writes use the session client and the RLS rule; signed-out writes force `user_id` null even when the body forges one; event-name allow-list; oversized or malformed bodies rejected; no row data or errors echoed.
2. **A10 `/host/apply`.** It is now reachable by signed-in non-hosts with at most one redirect hop and no loop. Signed-out visitors go to sign-in and come back. Hana visiting it is handled. `next` redirects are same-origin only. Sign-in, the auth callback, `/api/events`, the manifest, `sw.js` and icons are public, so the guard doesn't break signed-out analytics or installability.
3. **`is_host` (decision 6).** Added Cleo to the cast, a `cohost` in C1 with `is_host` false, to prove the guard reads `is_host` and not community roles. A8 now covers insert and upsert paths and checks that the trigger creates false. The column guard must still let people edit their own other fields, such as `show_shared_communities`. A10 checks that a dashboard flip takes effect without signing out, in both directions.
4. **`show_shared_communities` (decision 3).** The A7 check needed a viewer who is not blocked by Ben. It is now tested as Ravi (Maya shows the C1 tag; Ben is listed with no tags). The cast now puts Maya, Ravi and Ben in C1, and Ben is `in` for E1.
5. **`member_contacts` (decision 2).** Maya now has a row, so the A7 check that Hana reads none of her guests' contact rows actually has data to find.
6. **Vercel / B5 (decision 5).** Fine as written. Evaluator review item 9 above is superseded: the real-phone check is in sprint 05.
7. A8 analytics: an anon direct insert must also fail.

