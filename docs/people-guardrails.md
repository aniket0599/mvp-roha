# Guardrails for building People

Read before every sprint in this package. If a request or an idea breaks one of these, stop and tell Aniket before building.

## Purpose
1. **North star first.** Every change must help repeat connections: pairs who met at huco and attend again together within 30 days. If it doesn't, it goes to `docs/parking-lot.md`.
2. **P0 only.** Build only what the sprint contract lists. New ideas go to the parking lot with one line on what must be true before we build them.
3. **One feature per sprint.** Don't start the next sprint until the evaluator passes this one in a running app. "Looks right" is not done.

## Privacy and safety (non-negotiable)
4. **Privacy lives in the database.** Every visibility rule is enforced with RLS and security-definer functions (`search_path = ''`). UI checks are extra, never the only guard.
5. **One visibility function.** People reads go through `private.can_see_card()`. Don't copy its logic into queries or components.
6. **People never reveals:** upcoming plans, venue or address, phone, Instagram, LinkedIn, date of birth. Only age is shown.
7. **Wishes are never readable by the person wished for.** Only the sender reads their own rows. Mutual matches are computed only server-side, and only produce the pop-up when both wished and both are `in` the same upcoming event.
8. **Blocks work everywhere:** People, cards, guest lists, mutual pop-ups. Test both directions.
9. **"Show me in People" off means gone** from every other person's People on next load.
10. **The host's approve-first step stays.** Nothing in People lets someone join an event without host approval.
11. **Photos need consent.** Don't add any feature that posts or tags someone's face without their action. Respect the existing "no photos of me" choices.
12. **No secrets in the repo** or in logs. `.env*` stays local; service-role key only in server code and Vercel.

## Data and code
13. **Migrations are additive and reversible.** No dropping or renaming columns in use, no destructive deletes of user data. Write down steps in the migration file. Add explicit table grants.
14. **Facets as data.** New interests and prompts are rows, not columns or code changes. Members can't add interests.
15. **Ranking behind the interface.** Screens show `reasons` from `lib/services/people`; they never compute scores. Record `ranker_version` with each result.
16. **The ranker never uses** looks, photo presence or quality, gender, age as a match target, wishlist counts, or anyone's upcoming plans.
17. **Performance budget:** People first page under 300 ms with 2,000 profiles. If it's slower, stop and propose the cached feed (v2) instead of tuning in secret.
18. **Signals from day one:** log the analytics events named in the PRD (insert-only, own user). No personal content in event payloads beyond ids.
19. **Follow existing patterns:** pages → `lib/services` → `lib/repos`, with Supabase and in-memory implementations. Check the repo before inventing a new structure.

## Scope
27. **Past events are parked.** Don't change the events list, the past event page or the `sprint/06-past-events` branch. They're being redesigned.
28. **Match the design references** in `design/people/`. If something there can't be built well, say so and propose a fix; don't quietly drift.

## Design and copy
20. **Load the skills before any UI work:** `huco-invite-design`, `frontend-design`, `apple-design` (only the HIG pages you need). Follow `docs/design-direction.md` (Invite).
21. **Accessibility:** labels on every control, contrast AA, visible focus, 44 px tap targets, works at 375 px and with larger text.
22. **Copy:** plain and warm. Say people, regulars, your table, showing up, meet them again. Never "community", networking, matches, swipe (the gesture is fine, the word isn't in copy), or anything that sounds like a dating app. Never tell anyone they were wishlisted.

## Process
23. **Docs stay true:** update `docs/spec.md`, `docs/architecture.md`, `docs/parking-lot.md` and the decisions log in the same PR as the change.
24. **Show Aniket real screens:** every `qa.md` includes 375 px screenshots of each new state. He reviews on his phone from Sri Lanka at the checkpoints in `implementation-plan.md`.
25. **Freeze is a freeze.** After Thu 31 Dec, 6 pm IST: only fixes for bugs found in the smoke test, approved by Aniket, until after 2 Jan.
26. **Three rounds, then stop.** If the evaluator fails a sprint three times, stop and report what's blocking instead of lowering the bar.
