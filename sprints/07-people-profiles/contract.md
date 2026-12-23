# Sprint 07: people-profiles (contract)

Status: agreed (evaluator, 23 Dec 2026)

Where the scope, the criteria and the amendments differ, the criteria win. Scope: slice 1 of `docs/people-prd.md`. Deadline: passing on a Vercel preview by **Sat 26 Dec**, Aniket's phone review that evening.

Design reference: `design/people/1-profile-setup.html` and `design/people/2-you-how-people-see-you.html` (open in a browser at 390 px). Follow `docs/design-direction.md` (Invite).

## In scope
- Profile creation and edit ("About you"): birthday (required, 18+), what you do (profession, optional), what you're into (interests from the fixed list, 1–8), one optional prompt answer. Existing photo, pitch, bio and "Find me on weekends" stay.
- Seeded `interests` (13 items, in this order): Therapy, Mindfulness, Active, Sports, Running, Padel, Pickleball, Movies, TV shows, Cooking, Baking, Formula 1, Go-karting
- Seeded `prompts` (2 items): "My third place growing up was…", "Ask me about…"
- New owner-only table `member_private` (birthday, `discoverable` default on, when "Later" was used), with a "Show me in People" switch on You
- You tab: "How people see you", the member's own card, inside the page (not full screen), showing what others will see (the same `PersonCard` that sprint 08 uses), and completeness out of 5 (photo, pitch, bio, 3+ interests, a prompt), where each missing item links to its field
- Soft gate for existing members missing a birthday or interests: shown on next open, "Later" allowed once, required before requesting an event
- Analytics: `profile_completed`, `interest_selected`
- `/privacy` updated for what this sprint collects

## Out of scope
The People tab (the nav still says Waves, and Waves still works as today), showing anyone else's card or age, ranker, wishes, past events (parked), notes to the table (parked), waves.

## Criteria
| # | Criterion | How the evaluator checks | Minimum |
| --- | --- | --- | --- |
| 1 | A new member can't save a profile without a birthday. Under 18 is refused on the step with the birthday, with a kind message that says huco is for 18 and over; nothing is saved. Empty, impossible (31 Feb), future and over-100-years-ago dates each get a clear message | Playwright: each bad date, a birthday 17 years ago, then 25 years ago; read the rows after a refusal | Pass |
| 2 | Age shows on the member's own You card. The birthday appears only in their own form: not in the `/you` HTML or data payload, URLs, analytics or logs. No other account (stranger, same event, host they requested, signed out) can get the birthday or, in 07, the age | Playwright + network responses + direct API reads of every table, view and function that returns people, as each of the four | Pass |
| 3 | Interests are the 13 seeded items, in the contract's order. Saving 0 is refused with a message; at 8, a ninth tap selects nothing and says why. The database refuses an unknown or inactive interest and a 9th row | Playwright + direct inserts as the member | Pass |
| 4 | A member can't insert, change or delete another member's interests, prompt answer or `member_private` row, and can't edit the `interests` or `prompts` lists | DB test with two users, one of them a host | Pass |
| 5 | Completeness shows n/5 (photo, pitch, bio, 3+ interests, a prompt). Every missing item is its own named link that opens Edit with that field in view and focused; saving returns to You with the new count. 2 interests don't count, 3 do. At 5/5 there is no "Add" | Playwright from 1/5 to 5/5 | Pass |
| 6 | "Show me in People" is on by default, including for members from before this sprint; it is a real switch (role, name, state) usable by keyboard, saves `discoverable` and survives reload. If saving fails it goes back and says so | Playwright, with one blocked request; read the row | Pass |
| 7 | An existing member missing a birthday or interests sees the gate on next opening Events, You or an event page. "Later" works once per person (not again after reload or on a second browser). Closing the page without tapping it doesn't use it up. After that, tapping Request opens the same form without "Later" and saving returns to that event. A direct `request_to_join` call or `requests` insert is refused for a missing birthday and for zero interests | Playwright with seeded old accounts, two browser contexts, direct API calls | Pass |
| 8 | Nothing earlier breaks: sign-in, profile edit, request → approve → pay → in, host pages, events list. Someone already requested, approved or in, but without a birthday, can still pay and see their event page after "Later"; the gate never appears on `/host` pages. Events list and past event page code is unchanged | Full test suite + Playwright smoke + `git diff main`. Old tests change only where this contract changes behaviour, each listed for the evaluator | All pass |
| 9 | Screens match the design references (with amendments 5–7) and the Invite direction at 375 and 390 px. Every control has a label, AA contrast, visible focus, logical order and a 44 px target; chips expose their selected state, not by colour alone. All of it, including the steps, chips and birthday, works by keyboard only | Screenshots next to the references + axe on each new state + keyboard run | Design ≥ 8/10, 0 serious or critical axe issues |
| 10 | Migration is additive and reversible, with explicit grants. Release order is written down: the database rule that refuses requests must not reach huco-prod before the app that can collect the details, and the preview must not need it there | Run the down steps, then up again, on the local database with data in it: older data is intact. Test as signed-in users without default grants. Read the release note | Pass |
| 11 | What you do: optional, up to 60 characters. Bio: any member can save one, up to 300. Both limits hold in the page and the database; only spaces counts as empty; both can be cleared. A non-host's bio and what-you-do can't be read by a signed-out visitor or a stranger | Playwright as a non-host + direct writes and reads | Pass |
| 12 | Prompt: optional, one answer per member, active prompts only, up to 120 characters. Choosing the other prompt replaces the answer; clearing the text removes it. The database refuses an inactive prompt, 121 characters, blanks and a second answer | Playwright + direct inserts | Pass |
| 13 | 18+ and the birthday never disagree: someone who confirmed 18+ and enters an under-18 birthday is refused, in the page and in the database, on first entry and on a later edit. A saved birthday can be corrected but not removed | Playwright + DB test | Pass |
| 14 | `profile_completed` fires once, when a member first has a name, pitch, birthday and at least one interest, even on a double tap. An existing member finishing the gate adds exactly one new row (an older row from the old definition may exist) and gets no second welcome email. `interest_selected` fires on save, once per newly added interest. Props hold ids only | Read `analytics_events` and `notification_outbox` | Pass |
| 15 | `/privacy` (summary and sections) says that we collect birthday, what you do, interests, prompt answer and bio, why, and who can see each: the birthday only you and huco; the rest people in the same event and hosts you requested; a host's bio is public. True on the day 07 ships, before People exists | Read the page against the results of 2, 11 and 16 | Pass |
| 16 | `discoverable` and the "Later" date can't be read by anyone else, including hosts and people in the same event | Direct reads as those accounts and signed out | Pass |
| 17 | Interests and the prompt answer are readable only by people who can already see the profile (`can_see_profile`): yes for same event (both in) and a host they requested; no for a stranger, someone signed out, or either side of a block | Direct reads as each | Pass |
| 18 | Age and 18+ use the date in India, and the page and database agree. 18 today in IST is allowed; 18 tomorrow is refused. At 00:30 IST on the 18th birthday (still the day before in UTC) it is allowed. Someone born 29 Feb turns a year older on 1 Mar in ordinary years, 29 Feb in leap years: born 29 Feb 2008 is 17 on 28 Feb 2026 and 18 on 1 Mar 2026 | Unit and DB tests with the same table of fixed dates and instants, passed in rather than read from the clock; plus live 18-today and 18-tomorrow in Playwright | Pass |
| 19 | First run is three steps. Each step checks its own fields before Next; Back (button and browser) keeps what was typed; step 3 can be finished empty. A server error opens the step with the problem and focuses that field. Leaving or refreshing midway leaves no half-saved profile, and the original link is still followed at the end | Playwright, including refresh on step 2 and arriving from an event link | Pass |
| 20 | A save is all or nothing. While saving, the button shows it and a second tap does nothing. If it fails (offline, server error, signed out meanwhile), nothing is partly saved, a message or sign-in appears, and typed text stays on the form unless they were signed out | Playwright with failed and slow requests; read the rows | Pass |
| 21 | The You card shows exactly the member's own saved fields: photo or initials, first name, age, what they do, pitch, interests, and the bio, prompt answer and weekends line when filled. Empty fields leave no gap, label or stray comma (someone who tapped "Later" sees their name without an age) | Playwright: full, minimal and "Later" accounts | Pass |
| 22 | Nothing clips, overlaps or scrolls sideways with a 40-letter unbroken name, 60-character job, 90-character emoji pitch, 300-character bio and 8 interests, at 375 px, at 320 px, and at 375 px with all text of 18 px or smaller doubled | Playwright screenshots + `scrollWidth` check | Pass |
| 23 | Edit is one page with every field filled in from what's saved. It needs a birthday and at least one interest to save, for older members too. Signed-out visitors to You, Edit and the gate go to sign-in and come back | Playwright | Pass |

## Evaluator scoring
Product depth ≥ 7, functionality ≥ 9, design ≥ 8, code quality ≥ 7. Any criterion failing means the sprint fails.

## Deliverables
Migration, code, tests, and `qa.md` with 375 px screenshots of: all three first-run steps, About you (empty, error, filled), the You card (full, no photo, no age), completeness, the soft gate, and the "Show me in People" switch.

## Repo check and proposed amendments (generator, 23 Dec; planner's corrections applied)
The plan was checked against the repo. Where they differ, the repo wins:

1. **Birthday lives in a new owner-only table, `member_private`, not `profiles.birth_date`.** `profiles_select` lets people in the same event, and hosts, read whole rows, so a date there would reach other people. This narrows, never widens. The 18+ rule is a trigger (IST date). `discoverable` lives there too, so nobody can see that someone switched it off.
2. **Bio opens to every member.** Today only hosts have the field, but completeness needs it. For non-hosts it is readable only by people who can already see their profile; hosts' bios stay public on their host page.
3. **"Later" is stored** (`member_private.details_skipped_at`), so it works once per person, not once per browser. The database, not only the page, refuses a request without a birthday and at least one interest.
4. **First run is one form in three steps** (you; About you; a little more), matching the reference's step marks. Nothing is saved until the last step. Editing is one page, so completeness can link to a field.
5. **The You card follows reference 2** (a card inside the page), not a full-screen one as the scope line says. `PersonCard` is built so sprint 08 can show the same content full screen.
6. **Stamps and show-ups stay on You**, below the card (spec: standing is visible from day one).
7. **Two fixes to the references:** chips on the You card are Night on the raised card (in the reference both are #2A2147, so the chips are invisible); "What you do" gets the wider column, because "Product designer" clips in the reference.
8. **`interest_selected` records the interest's id only**, once per newly added interest, on save.
9. **`/privacy` changes in this sprint**, because this sprint starts collecting birthdays. It also says a host's bio is public.
10. **Score minimums:** the higher of this contract and `docs/harness.md`: functionality 9, design 8, product depth 7, code quality 7.
11. **Down steps** are written as comments in the migration file.
12. **Copy before People exists:** the switch reads "Show me in People" with the line "People opens soon." until sprint 08 ships.
13. **Show-ups are not on the You card in 07** (not in reference 2). Sprint 08 adds them with the People card.

## Evaluator review

23 Dec 2026, round 1. Read against the PRD, the guardrails, the design references and the current migrations and app code. Nothing has been run: there is no build yet.

**Amendments**

| # | Verdict | Note |
| --- | --- | --- |
| 1 | Accepted | Confirmed: `profiles_select` hands whole rows to people in the same event and to hosts. Criteria 2, 16, 18 |
| 2 | Accepted | Same readers as the rest of the profile row. A member who later becomes a verified host gets a public bio, so `/privacy` must say so |
| 3 | Accepted | The database rule applies to new requests only, so nobody already approved gets stuck. Criteria 7, 8 |
| 4 | Accepted, with conditions | Each step checks its own fields and errors open the right step (19); the final save is all or nothing (20) |
| 5 | Accepted, with a condition | Card inside the page, but it must also show bio, prompt and weekends when filled. Reference 2 leaves them out, and without them it isn't "how people see you" (21) |
| 6 | Accepted | Below the card, completeness and switch |
| 7 | Accepted | The two fields stack when larger text needs it (22) |
| 8 | Accepted | |
| 9 | Accepted | Must also cover what you do, interests and the prompt answer (15) |
| 10 | Accepted | Scoring line corrected to functionality 9 |
| 11 | Accepted, with a condition | The evaluator runs them locally; reading them isn't enough (10) |
| 12 | Accepted | Remove "People opens soon." in 08 |
| 13 | Accepted for 07 only | In 08, show-ups must appear on the You card too, or it stops matching what others see |

**Changes to the criteria**
- Tightened 1–16 so each has a clear pass or fail. Moved 11–16 into the main table (a blank line had cut them off).
- Added 17 (who can read interests and prompt, including blocks), 18 (IST and leap-day birthdays), 19 (three steps), 20 (saving and failures), 21 (card contents and empty fields), 22 (long text and larger text) and 23 (edit and signed-out access).
- Set two rules the draft left open: 29 Feb birthdays count from 1 Mar in ordinary years, and Edit needs a birthday and an interest to save.
- Leap-day trap: in Postgres, `birth_date + interval '18 years'` gives 28 Feb, while `age()` gives 1 Mar. Use one rule in both places.
- Release trap (10): if the migration reaches huco-prod first, every member without a birthday is refused and the old app gives them nowhere to add one.
