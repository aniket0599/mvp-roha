# Sprint 00 fixes

## Round 1 (after qa.md round 1, 28 Nov 2026)

The migration was edited in place rather than adding a second one: it has never been applied to a hosted project (B1 of Part B is still to come), so there is no deployed history to preserve.

| Bug | Fix | Proof |
|---|---|---|
| **B1** blocker: `is_blocked_pair` (and every helper) callable as an RPC, leaking who blocked whom | All helper and trigger functions moved to a `private` schema that PostgREST does not expose; `usage` and `execute` granted to anon/authenticated/service_role so policies and views keep working | `00_schema.test.sql`: "no functions in public"; `POST /rest/v1/rpc/is_blocked_pair` and `/rpc/standing_rows` now return 404 |
| **B2** email link failed on a different device (PKCE cookie) | Email templates (`supabase/templates/magic_link.html`, `confirmation.html`, wired in `config.jsonc`) link to `/auth/callback?next=…&token_hash=…&type=email`; the callback calls `verifyOtp`. Google still uses the code exchange | `tests/e2e/auth.spec.ts` B2: link requested in one browser context, opened in another, lands signed in on the requested page |
| **B3** approved-but-unpaid members could read other attendees' profiles and standing | `can_see_profile` now requires both people to be `in` for the same event (matches the spec: who's coming shows once you're in). `docs/architecture.md` updated | `10_rls_read.test.sql`: Tara sees only her own profile and no one else's standing |
| **B4** `/host` title overflowed at 390px with a long name | `.display` sets `overflow-wrap: anywhere` | `auth.spec.ts` B4: 26-character name, no horizontal overflow |
| **B5** sign-in server actions wrote analytics with the service role | Removed. `sign_in_link_requested` is sent from the browser after the link is sent, and `sign_in_google_started` on the Google form's submit, both through `/api/events` | `grep createAdminClient src` → only `src/lib/supabase/admin.ts` and `src/app/api/events/route.ts` |
| **B6** rules looser than the flows | Members can request only published events; hosts can check in and message only people whose request is `in`; `analytics_events.name` has a database allow-list matching `ANALYTICS_EVENTS` | `20_rules.test.sql`: draft request, check-in of Sam and of approved Tara, message to Sam all fail; unknown event name fails with 23514. `tests/unit/analytics.spec.ts` checks the DB list matches the TypeScript list |
| **B7** old "link expired" error stayed above "Check your inbox." | The callback error now renders inside the email form and only while the form is idle | `auth.spec.ts` B7 |

Also: e2e helpers match the new link shape; alerts are located by text (Next's route announcer is also `role="alert"`); `playwright.config.ts` loads `.env.local` for test setup.

Founder note for Part B: the hosted project needs the same two email templates pasted into Supabase → Authentication → Emails (Magic link and Confirm signup), and its redirect allow-list must include the app's URL with `/**`.

Checks after the fixes: typecheck, lint and build pass; `npm run test:db` 152/152; `npm run test:e2e` 13/13 against a production build.
