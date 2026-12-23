# huco People: implementation plan

Version 23 Dec 2026. Read with `people-prd.md` and `guardrails.md`. Every sprint follows the harness in `docs/harness.md`: planner → contract (evaluator approves) → build → evaluator (Playwright, running app) → fix, at most 3 rounds.

Check the real file paths before you start. Names below follow the repo as last seen on 8 Dec (`src/app/(member)/waves`, `src/app/(member)/you`, `src/lib/repos`, `src/lib/profile`, `supabase/migrations/`). If something differs, follow the repo and note it in the sprint's `qa.md`.

## Before you start
- The repo has an open branch `sprint/06-past-events`. Leave it alone: don't merge, extend or delete it. Start each sprint branch from `main` (`sprint/07-people-profiles`, `sprint/08-people-tab`).
- Open the design references in `design/people/` in a browser at 390 px. They are the target for every screen in these two sprints.

## Schedule (IST)
| Date | Work | Aniket checkpoint |
| --- | --- | --- |
| Thu 24 Dec | Copy this package into the repo; update `docs/spec.md`, `docs/architecture.md`, `docs/parking-lot.md`, decisions log; planner; contract 07 approved | Reads contract 07 (15 min) |
| Fri 25 – Sat 26 Dec | Sprint 07 build + evaluator; Vercel preview | **Sat 26, evening:** creates a profile on his phone |
| Sun 27 – Tue 29 Dec | Sprint 08 build + evaluator; preview | **Tue 29, evening:** browses People with 2–3 test accounts, tests the mutual pop-up |
| Wed 30 Dec | Buffer: fixes from both reviews only | Re-checks fixes |
| Thu 31 Dec, by 6 pm | Merge to main, apply migrations to production, production smoke test. **Freeze.** | Confirms the smoke test |
| Fri 1 Jan | No code. Hosts create the baking (and potluck) events; "complete your profile" email | — |
| Sat 2 Jan | Events | — |

Fallback: if sprint 08 isn't passing by Wed 30 evening, ship 07 on 31 Dec and release 08 on 3 Jan.

## Sprint 07: people-profiles
**Migrations** (one additive file, e.g. `supabase/migrations/2026122400…_people_profiles.sql`):
- `profiles`: add `birth_date date` (check: at least 18 years before today at write time, via a trigger, not a CHECK using now()), `profession text` (1–60, trimmed non-empty), `discoverable boolean not null default true`.
- `interests` (id uuid pk, slug text unique, label text, sort int, active bool default true). Seed the 13: therapy, mindfulness, active, sports, running, padel, pickleball, movies, tv-shows, cooking, baking, formula-1, go-karting. Readable by anon and authenticated; no insert/update for members.
- `profile_interests` (user_id → profiles, interest_id → interests, added_at; pk (user_id, interest_id)). Owner insert/delete only. Max 8 per user (trigger).
- `prompts` (id, text, max_len, active, sort) seeded with "My third place growing up was…" and "Ask me about…". `prompt_answers` (user_id, prompt_id, answer, updated_at; pk (user_id, prompt_id)); answer length ≤ prompt max_len (120). Owner write.
- Grants: explicit table privileges (hosted Supabase no longer grants by default; see migration `…_table_grants.sql`).
- Read policies for profile_interests and prompt_answers follow `private.can_see_card()` from sprint 08; in sprint 07 use the existing `private.can_see_profile()` so nothing widens early.

**Code**
- `src/lib/profile`: rules for DOB (18+), profession, interests (1–8, from list), prompt answer.
- Profile form (`src/components/profile/ProfileForm.tsx`): DOB field, profession, interest chips (multi-select), prompt picker + answer. Existing pitch, weekends, bio, photo stay.
- Soft gate: existing members without DOB or interests see the form on next open; "Later" once; required before requesting an event.
- About you form and You tab follow `design/people/1-profile-setup.html` and `2-you-how-people-see-you.html`.
- You tab: "How people see you" card (shared `PersonCard` component, built here and reused in 08), completeness meter (photo, pitch, bio, 3+ interests, a prompt), "Show me in People" switch.
- Analytics: `profile_completed`, `interest_selected`.

**Tests**
- Unit: DOB age calculation across birthdays and leap years; interest count limits.
- DB: a member can't insert a profile_interests row for another user; can't insert an interest not in the list; under-18 DOB refused.
- Playwright (375 px): new account → profile with DOB, 3 interests, prompt → You card shows age (not DOB) and chips; completeness shows 100%; existing account gets the soft gate.

## Sprint 08: people-tab
**Migrations**
- `private.can_see_card(viewer uuid, person uuid) returns boolean`, security definer, `search_path = ''`: true when viewer is signed in, person is discoverable (or viewer = person), and not `private.is_blocked_pair(viewer, person)`.
- `profiles` select policy: keep `can_see_profile` for full rows (unchanged). Add a security-definer function `people_card_rows()` (filtered by `can_see_card`), optionally wrapped in a `people_cards` view, exposing only these columns: user_id, first name (first word of name), age (computed from birth_date), profession, hook, bio, weekends, photo_path, interest slugs, prompt answers, show_ups (count of ended events with status `in`), updated_at. No birth_date, no contacts, no events.
- Avatar storage policy: allow reading a person's avatar when `can_see_card` is true (today it's limited to can_see_profile); check the existing `avatars_select_visible` policy.
- `wishes` (from_id, to_id, created_at; pk (from_id, to_id); check from ≠ to). Select/insert/delete only where from_id = auth.uid(). No other read path.
- `reports` and `blocks` already exist: add member insert policies if missing (own rows only).
- `rank_people(page int, page_size int)` SQL function (security definer): candidates = people_card_rows minus self and blocked pairs (people you've met are included); returns user_id, score, reasons jsonb, slot, ranker_version = 'v1-rules'.
  - score = 4 if you've met (were both `in` the same ended event) + 3 × shared interests + 2 × min(show-ups in last 30 days, 3) + 1 if complete + small freshness bonus (updated in last 14 days).
  - Every 5th slot: a pick with zero shared interests, chosen by a seed of (viewer, current IST date).
  - reasons: `[{"kind":"met_at","event_title":"Lunch with Imposters"}]`, `[{"kind":"shared_interests","labels":["Baking","Running"]}]` or `[{"kind":"outside_usual"}]`. The screen shows the first one as the reason tile.
- `wish_dismissals` (user_id, other_id, event_id, dismissed_at; owner only).
- `my_mutual_moments()` (security definer): pairs where both wished each other, both have status `in` for the same event that hasn't started, neither blocked, not dismissed. Returns only other_id, first name and the event's start time (shown as a day). Never returns one-sided wishes.

**Code**
- `src/lib/services/people/`: `rankPeople(viewer, page) → { items: [{ person, score, reasons, slot }], rankerVersion }` behind an interface (`PeopleRanker`), Supabase implementation calling `rank_people`, in-memory implementation for tests.
- `src/lib/repos/people.ts` (or the repo's pattern): cards, wishes, met.
- Route: `src/app/(member)/people/page.tsx`; `waves` redirects to `people` (308). Bottom nav label "People".
- Screen: follow `design/people/3-people-swipe.html` and `4-people-profile-details.html`, and "The screen" in `sprints/08-people-tab/contract.md`. A horizontal scroll-snap deck of full-screen people; each one scrolls vertically to reveal details. Reason and show-ups as flat tiles under the name and profession. "Would love to meet" toggle; ⋯ menu with Report (reason + optional note) and Block (confirm). Mint pop-up from `my_mutual_moments()`. Load the next page of `rank_people` before the member reaches the end.
- Logged out: People redirects to sign-in with return URL.
- Analytics: `people_opened`, `card_viewed`, `card_reason_shown`, `wish_added`, `wish_removed`, `mutual_moment_seen`, `report_submitted`, `block_added`.

**Tests** (mirror the safety table)
- RLS: B can't read A's wishes; A can read only their own; no view or function returns another person's wishes.
- RLS: a full-column read of every People view/function returns no birth_date, phone, instagram, linkedin, venue, or upcoming event ids.
- RLS: after a block, neither appears in the other's rank_people, cards or my_mutual_moments.
- RLS: my_mutual_moments returns nothing for a one-sided wish, for `requested` status, or for an event that has started.
- RLS: discoverable = false removes the person from every other viewer's feed.
- Unit: ranker scoring, the every-5th mixing, stable order within a day.
- Performance: seed 2,000 profiles locally; `rank_people` first page under 300 ms.
- Playwright (375 px, 3 accounts): swipe and keyboard between people, scroll up to details, see reason tiles, wish and unwish, mutual pop-up and dismiss, report, block (both sides disappear), logged-out redirect, old waves link redirects.

## Parked until after 2 Jan
Past events (events list, past event page, "People who came", past tables on a person) are being redesigned; the earlier drafts for them are withdrawn. Notes to and from the table, the 7-day wave window, moments and emails come after. Add one line each to `docs/parking-lot.md`.

## Release checklist (31 Dec)
- [ ] Both sprints' evaluator `qa.md` passed
- [ ] Migrations applied to production in order; RLS tests run against a fresh local copy
- [ ] `/privacy` updated: what People shows, to whom, and how to switch it off; DOB used for age only
- [ ] Production smoke test with Aniket's account and one test account
- [ ] `docs/spec.md`, `docs/architecture.md`, `docs/parking-lot.md` and the decisions log updated
