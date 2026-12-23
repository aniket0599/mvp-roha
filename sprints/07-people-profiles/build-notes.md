# Sprint 07: notes for the evaluator

Old tests changed, and why:
- `helpers.ts` `signUp`, `profile.spec.ts` first run, `host-fixes.spec.ts` B2: first run is three steps (amendment 4).
- `profile.spec.ts` pitch test: every member has a bio field; only hosts have the Instagram choice (amendment 2).
- `smoke.spec.ts`: You's heading is "How people see you." and the name is on the card (amendment 5).
- `legal.spec.ts`: `/privacy` has a new date (amendment 9).
- `00_schema.test.sql`: the new tables, functions and analytics name on the allow-lists.
- `seed.sql`: seeded people have birthdays and interests, except Olive and Otis (members from before this sprint) and Nia (brand new).

Self-check, 23 Dec: 443 database checks pass; 65 unit and browser tests pass on a fresh database (Ira's "first event" test needs one: `npm run db:reset` before a second run). Migrations run down and up with data in the database, older rows unchanged. Not checked: a real iPhone, and the hosted preview.

Known differences from the references: a tick on chosen interests (not by colour alone), lighter outlines (3.6:1), "(optional)" and "(1 to 8)" on labels, "Kept private.", and a Back button.
