# Sprint 00 — Foundations

Status: proposed (awaiting evaluator review)

Read `docs/architecture.md` and `docs/design-direction.md` first.

## Founder steps (Aniket, before the build reaches them)

1. **Supabase project:** at supabase.com/dashboard → New project, name `huco`, region Mumbai (ap-south-1). Save the database password in a password manager. Leave the old paused `around` project as it is (delete any time; nothing in it is needed).
2. **Keys:** from Project Settings → API, copy the project URL, the anon key and the service_role key into a local `.env.local` (never committed, never pasted into chat). `.env.example` lists the names.
3. **Google sign-in:** in Google Cloud Console, create an OAuth client (web) with Supabase's callback URL as the redirect; paste the client ID and secret into Supabase → Authentication → Providers → Google.
4. **Email sender:** create an account with an SMTP provider (for example Resend), verify `huco.space` by adding the DNS records it gives you at Hostinger, then enter the SMTP details in Supabase → Authentication → SMTP.

Steps 3 and 4 can wait until criteria 5 and the email link are tested; everything else in this sprint works without them.

## What will be built

- A Supabase project (Mumbai) wired to the app through environment variables, with versioned migrations in `supabase/migrations/` for every table in `docs/architecture.md`, and row-level security policies on each.
- Supabase Auth with Google and email sign-in link enabled, using a custom SMTP provider (Supabase's built-in sender is rate-limited and meant for testing). No phone OTP.
- `middleware.ts` replaced: refreshes the Supabase session and guards `/host/*` (host role) and member-only routes.
- Code layout: `lib/repos/` (Supabase + in-memory), `lib/services/` (empty service shells with typed interfaces), `lib/design/` tokens.
- Retired code from the repo cross-reference moved to `legacy/`, excluded from the TypeScript build and from routes. Nothing deleted.
- Invite design tokens in `tailwind.config.ts` (Night, Night raised, Moon, Moon muted, Lilac, Mint, Sun, Ink on Sun, Deep lilac; Bricolage Grotesque condensed and Figtree).
- Installable-app shell: web manifest, icons, service worker registration, and the floating three-tab navigation (Events, Waves, You) on an empty screen per tab.
- Checks on every commit: typecheck, lint, and a Playwright smoke test.

## Not in this sprint

Any feature screen beyond empty tab screens; payments; notifications sending.

## Acceptance criteria

1. `npm run build` and `npm run typecheck` pass with `legacy/` excluded.
2. Applying the migrations to a fresh Supabase project succeeds, and running them twice changes nothing.
3. Every table in `docs/architecture.md` exists with row-level security enabled; a query as an anonymous user returns no rows from profiles, requests, payments, check_ins, waves, connections, messages, feedback, notification_outbox, blocks, reports and analytics_events.
4. Database constraints exist and are tested: one request per member per event; unique pending amount per event; a wave insert fails unless both people checked in to that event.
5. Signing in with Google creates an auth user and a profiles row; signing out ends the session.
6. Visiting `/host` without the host role redirects to the member app; a signed-out visit to a member-only route goes to sign-in.
7. The app opens at 390×844 with the Night background, the floating pill navigation, and the three tabs switching.
8. The web manifest validates, and Chrome on Android offers "Install app".
9. Each file moved to `legacy/` is listed in `legacy/README.md` with why it was retired.
10. The Playwright smoke test opens the app, switches tabs, and passes in CI.
