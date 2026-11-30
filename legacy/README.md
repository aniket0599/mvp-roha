# legacy/

Code from "Around", the QR social layer this repo started as. It was moved here with `git mv` in sprint 00 (nothing deleted; the founder decides what is deleted). It is excluded from the TypeScript build (`tsconfig.json`), ESLint (`.eslintrc.json`) and Tailwind's content scan, and none of its routes are served: `/join/*`, `/space/*`, `/venues`, `/admin/*` and their APIs return huco's 404.

Paths below are relative to `legacy/`. "Retired" means huco has no use for it. "Replaced" means huco has a new file doing the job, written fresh rather than edited, so the old version is kept here for reference. "To adapt" means a later sprint will rework it, per the cross-reference in `docs/architecture.md`.

## Routes and APIs

| Path | Status | Why |
|---|---|---|
| `src/app/join/` (`[venue]/page.tsx`, `[venue]/create/page.tsx`) | Retired | Venue QR join flow; huco joins events, not venues |
| `src/app/space/` (`[venue]/page.tsx`, `connections/`, `p/[id]/`, `profile/`, `profile/edit/`) | Retired | Venue "people around you" screens; replaced by events, waves and You |
| `src/app/venues/page.tsx` | Retired | Founder overview of venues |
| `src/app/admin/[venue]/page.tsx` | Retired | Password-gated research dashboard; replaced by host roles (`profiles.is_host`) and the host app (sprint 02) |
| `src/app/api/admin/login`, `logout`, `reset` | Retired | Admin password gate and experiment reset |
| `src/app/api/interactions/route.ts` | Retired | Around's interaction logging; waves replace it (sprint 07) |
| `src/app/api/join/route.ts` | Retired | Venue join |
| `src/app/api/profile/` (`route.ts`, `leave`, `social-mode`, `visibility`) | Retired | Around profile modes and visibility; huco's profile is sprint 01 |
| `src/app/api/events/route.ts` | Replaced | Analytics sink; rewritten at `src/app/api/events/route.ts` with real user ids and an allow-list |
| `src/app/page.tsx` | Replaced | Redirected to a venue; now redirects to `/events` |
| `src/app/not-found.tsx` | Replaced | Pointed at a venue; now huco's 404 on Night |
| `src/app/layout.tsx`, `src/app/globals.css` | Replaced | "Urban Humanist" fonts and colours; now the Invite tokens |

## Components (`src/components/`)

| File | Status | Why |
|---|---|---|
| `ApproachSheet.tsx`, `SocialModePicker.tsx`, `ModeBadge.tsx` | Retired | Around's social modes |
| `CafeBanner.tsx`, `FacilityBanner.tsx`, `VenueClock.tsx` | Retired | Venue and facility chrome |
| `AutoRefresh.tsx`, `ResetExperiment.tsx` | Retired | Research-experiment tooling |
| `AdminLogin.tsx`, `AdminLogout.tsx` | Retired | Admin password gate |
| `JoinActions.tsx`, `ProfileControls.tsx` | Retired | Venue join and visibility controls |
| `BottomNav.tsx` | Replaced | Now `src/components/TabNav.tsx`, the floating pill |
| `TrackOnView.tsx` | Replaced | Now `src/components/PageViewTracker.tsx` |
| `ProfileForm.tsx` | To adapt (sprint 01) | Name, photo, one interesting thing |
| `PersonCard.tsx` | To adapt (sprint 05/07) | Guest card and wave tile |
| `AppBar.tsx`, `Icon.tsx` | To adapt (when needed) | Material Symbols icon font dropped for now; huco's screens use text labels |

## Library (`src/lib/`)

| File | Status | Why |
|---|---|---|
| `matching.ts`, `prioritize.ts`, `derive.ts`, `present.ts`, `facilities.ts` | Retired | Around's matching and facility logic; the personas engine is later |
| `admin-auth.ts` | Retired | Admin password gate |
| `session.ts`, `src/middleware.ts` | Replaced | Anonymous `around_uid` cookie; now Supabase sessions in `src/middleware.ts` |
| `store/` (`DataStore.ts`, `index.ts`, `memory.ts`, `supabase.ts`) | Replaced | One store for everything; now per-domain repositories in `src/lib/repos/` (Supabase and in-memory) |
| `analytics.ts`, `track-client.ts` | Replaced | Now `src/lib/analytics/` with huco event names and real user ids |
| `types.ts` | Replaced | Around's types (social mode, activity, now-lines); huco types live with each module |
| `profileFormModel.ts` | To adapt (sprint 01) | Profile form model |
| `seed.ts` | Replaced | Now `supabase/seed.sql`, the local test cast |

## Other

| Path | Status | Why |
|---|---|---|
| `supabase/schema.sql` | Replaced | Around's one-shot schema (text ids, its own `connections` and `analytics_events`); now versioned migrations in `supabase/migrations/` |
| `tailwind.config.ts` | Replaced | "Urban Humanist" tokens; now the Invite tokens from `src/lib/design/tokens.ts` |
| `.env.example` | Replaced | Around's variables (`SUPABASE_URL`, `ADMIN_PASSWORD`); now huco's |
| `design-reference/` | Retired | "Urban Humanist" mockups; huco's direction is `docs/design-direction.md` |
