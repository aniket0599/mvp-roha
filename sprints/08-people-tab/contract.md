# Sprint 08: people-tab (contract)

Status: agreed (evaluator, 29 Dec 2026). The founder answered the last two questions on 29 Dec: D14 and D15.

Where the text and the criteria differ, the criteria win. Scope: slice 2 of `docs/people-prd.md`. Needs sprint 07 (passed 23 Dec, not yet merged to main). Built on its own branch, `sprint/08-people-tab`, cut from the 07 branch.

**Dates (IST), decided 29 Dec:** develop by Thu 31 Dec. It ships only if everything here passes and the founder says yes. It is not planned for the 2 Jan event. Testing is never shortened to make a date, and nothing that works today may break.

Design reference: `design/people/3-people-swipe.html` and `design/people/4-people-profile-details.html` (open at 390 px), with the amendments below. Follow `docs/design-direction.md` (Invite).

**Built and tested in two parts, in this order.** Each has its own migration file and its own QA, with three rounds at most. Part B is not tested until part A passes.
- **Part A, who came:** criteria 8 (You side), 25, 27, and 20, 21 and 24 for its own files. It is useful without People and can ship alone, if the founder says yes. "People opens soon." stays until part B.
- **Part B, People:** everything else, then 8, 20, 21, 24 and 27 again in full.

## North star check
People belongs. It is P0 in `docs/spec.md`.
- **Direct help:** "Met at …" brings back people you've already met. The mutual pop-up gives two people a reason to turn up to the same table again.
- **Indirect help:** browsing strangers makes a first table less scary. It does not move the metric alone.
- **How we'd know it worked** (from 2 Jan): share of members who open People, wishes per active member, and how many mutual pairs go on to attend together. Repeat connections stay the number that counts.

## Founder's decisions (29 Dec)

| # | Decision |
| --- | --- |
| D1 | Members with no birthday or no interests appear. Their card shows no age or no interests |
| D2 | Made-up accounts (`fake: true` in auth app metadata) never appear to real members |
| D3 | Hosts appear like everyone else, with a "Host" tag |
| D4 | Every member can switch "Show me in People" off or on. Built in sprint 07 |
| D5 | Therapy is treated like any other interest, including as the reason |
| D6 | The host marks who came, by hand, on the event's manage page. That is the only source of show-ups and "Met at" |
| D7 | Exact age, from the birthday |
| D8 | Paging through cards and saving photos is accepted for now |
| D9 | A host whose guest blocks them sees the guest's name, for that event only. No photo, pitch or links |
| D10 | Order: people you've been in the same room with, then shared interests. Ranking will change a lot, so algorithms must be easy to add and choose |
| D11 | One show-ups number everywhere: the events a host marked you as having come to. No second count |
| D12 | Reports from the app are answered within 48 hours. The 24-hour promises in `/terms` about formal complaints stay as they are |
| D13 | The sprint 07 email is approved, not sent, and doesn't mention People (29 Dec). People needs its own email before it opens. The founder approves and sends both |
| D14 | A host doesn't count as having been at their own event, so it gives no "Met at …" with them |
| D15 | Made-up accounts stay on guest lists. They never appear in People |

## Who appears
You see a person in People only if **all** of these are true. The database decides this in one place, `private.can_see_card()`.

| Who | Appears? |
| --- | --- |
| Finished first run (18+ confirmed, name, pitch) | Needed. Anyone who hasn't never appears |
| No birthday, or no interests | Appears, without an age or without interests (D1) |
| "Show me in People" is on | Needed. No saved setting means on |
| No photo | Appears, with an initial |
| Hosts | Appear, with a "Host" tag (D3) |
| Made-up accounts | Never to real members (D2) |
| Blocked, by either person | Never, in both directions |
| Yourself | Never in your own feed |
| People you've met | Appear |

**Who can browse:** anyone signed in who has finished first run. That includes someone who used "Later" and someone who switched themselves off. Signed out, or first run unfinished: nothing, even by calling the database directly.

## What the card shows, and who could see it before

| Field | Strangers today | In People | Beyond the PRD? |
| --- | --- | --- | --- |
| Photo, pitch, what you do, interests, bio, prompt, weekends | No (a host's photo, pitch and bio are public) | Every signed-in member | No. Hosts: D3 |
| First name (the first word of the name) | No | Every signed-in member | No |
| Age | Nobody but you | Every signed-in member | No. Accepted: D7 |
| Show-ups | No. People at your events can read door marks today, at once; from this sprint only from the morning after (criterion 27) | Every signed-in member, from 6 am the morning after | No |
| That someone is a host | Yes, on their events | Every signed-in member | No. D3 |
| "Met at …" | No. People in the same event see the guest list | Only the two people who were both there | No |
| Shared interests | No | Only the person looking | No |

Never sent: birthday, full name, phone, Instagram, LinkedIn, email, venue, any upcoming event (except the pop-up below), last-updated time, score, whether someone switched themselves off, and any count of wishes, blocks or reports.

**"The morning after"** means 6 am India time on the day after the event's start date. A house party is often still going at midnight, so midnight is too early. One database function decides it, for show-ups, stamps, "Met at", and who may read a mark.

Full `profiles`, `profile_interests`, `prompt_answers` and `member_private` rows keep today's readers. People does not widen them.

## The screen
- **One person fills the screen.** Their photo covers it, or one large initial on a colour block. A dark scrim sits at the bottom only.
- **At the bottom of the photo:** first name and age in huge condensed type, what they do, then flat tiles, not rotated. First the reason, if there is one. Then "Host", for hosts. Then show-ups, if there are any ("1 show-up", "2 show-ups"). Tiles wrap onto a second line.
- **Reasons:** Sun "Met at Lunch with Imposters". Mint "You both love Baking". A plain "Host" tag.
- **Left and right** moves between people, by touch, by the visible Previous and Next buttons, and by the arrow keys. Small dots sit at the top, never more than five.
- **Scrolling up** shows pitch, interests (shared ones in Mint with a tick), bio, prompt answer, "Find me on weekends", then the button and ⋯.
- **"Would love to meet"** is a private on/off button. On: Mint, "Would love to meet ✓".
- **⋯** opens Report and Block.
- **The mutual pop-up** is Mint, at the top of People: "You and Riya would love to meet. You're both going Saturday." It has a Dismiss button.
- The nav reads Events, People, You.

## In scope
- The People screen above, its empty, one-person, loading, failed and end states
- **Ranking in three separate steps, all in the database (D10):**
  1. *Who can appear:* `private.can_see_card()`. Every algorithm gets only these people, so none can show someone hidden, blocked or made-up.
  2. *Signals:* one place works out the facts an algorithm may use (met, shared interests, show-ups, daily mix). It never offers wishes, photos, blocks, reports, ages or upcoming plans, and it works out the reasons too.
  3. *Ranker:* a named, versioned algorithm that receives the signals and returns only an order of person ids. It reads no table and writes no reason. After it runs, the caller checks every id against step 1 again, drops repeats, and adds anyone left out at the end. A table lists the algorithms and which one is on. Adding one is a new function and a row; choosing one is changing that row, with no app release. The app only knows the `PeopleRanker` interface in `src/lib/services/people`, and logs the version used.
- **Closing three ways to learn where someone is or will be** (criterion 27). They exist today, and People makes them easier by giving every member everyone's id
- **Host marks who came (D6):** a "Came" button on each person who is in, on the host's manage page, from the event's start time. It can be undone. Cohosts can't, as with approving
- `wishes` and `wish_dismissals`, the button and the pop-up
- Report and Block
- Photos in People
- Show-ups on the You card. "People opens soon." goes
- `/waves` redirects to `/people`
- Analytics: `people_opened`, `card_viewed`, `card_reason_shown`, `wish_added`, `wish_removed`, `mutual_moment_seen`, `report_submitted`, `block_added`
- `/privacy`, `docs/privacy-operations.md`, `docs/spec.md`, `docs/architecture.md` and a `release.md`

## Out of scope
Waves and their window, past events and "Past tables" on a person, notes, emails about wishes, cached feed, chat, search and filters, an unblock screen, a list of people you wished for, a reports screen, live updates while People is open, the pop-up outside People, "Someone outside your usual" and points-based ranking (later algorithms), door QR, any change to the events list or event page, and any change to host pages beyond D6, D9 and the wording of the public total (criterion 8). What must be true before each parked idea is in `docs/parking-lot.md`.

## Criteria
"Direct" means calling the database or Storage as that signed-in account, not through the app.

| # | Criterion | How the evaluator checks | Minimum |
| --- | --- | --- | --- |
| 1 | People shows exactly who "Who appears" says. Each of these is absent: yourself, first run unfinished, switched off. Each of these is present: no saved setting, no photo, no birthday (name without an age or comma), no interests, a host (with the "Host" tag). Someone who used "Later" can browse. Turning the switch off removes the person from everyone's next load, including Back and an open second tab after refresh; turning it on brings them back. A made-up mark that a member puts in their own editable account data changes nothing | Playwright with one seeded account per case, plus direct calls. Each person appears exactly once from first to last | Pass |
| 2 | A made-up account never appears to a real member, in any reason, pop-up or photo read. A member can't set or clear the mark. A real person never appears to a made-up account | DB test with `fake: true` accounts + Playwright (D2) | Pass |
| 3 | A People response holds only: person id, first name, age, what they do, pitch, bio, weekends, interests, prompt and answer, photo address, show-ups, host tag, reasons, slot and ranker version. None of the "Never sent" list is in any response, page source, URL, log or error. Asking for a bigger page still returns at most 10. Signed out and first-run-unfinished callers get nothing | Exact key check on every People response, and a search for the seeded unique birthday, venue, contact and full-name strings | Pass |
| 4 | Photos show for anyone whose card you can see. Only the photo saved on the profile is readable, never one picked and not saved. For someone with no other right to see them, the photos of hidden, blocked, unfinished and made-up people get the same answer as a person who doesn't exist. No public photo link is made. Every link `/avatars/<id>` gives for someone else's photo lasts at most 5 minutes. Photos on guest lists, the manage page and hosts' public pages work as before. A verified host's photo is public today and stays so, even across a block | Playwright + direct Storage reads and lists as stranger, blocked, hidden and signed out | Pass |
| 5 | The readers of `profiles`, `member_private`, `profile_interests`, `prompt_answers`, `member_contacts` and `event_private` are the same as before this sprint. `check_ins` and `member_standing` get narrower, never wider (criterion 27). Nobody is added to `community_members` for having come: that would show members of a community to each other | Sprint 07's checks 2, 11, 16 and 17 again, with People installed | Pass |
| 6 | **Ranking `v1-met-then-interests`.** First, people you've been in the same room with, latest shared event first. Then everyone else by number of shared interests. Ties follow a daily mix of viewer and India date. "In the same room" means a host marked both of you as having come to the same published event, once the morning after has come. The host of an event counts only if question 1 gets a yes; it would add no show-up to them. Being `in` but not marked counts for nothing. Today's, upcoming, cancelled and draft events never count | Unit and DB tests with one worked example, checked by hand, and fixed dates passed in. Changing a photo, a wish or an upcoming event changes nobody's place | Pass |
| 7 | **Order and reasons.** The reason tile is "Met at …" (latest shared event) first, else one shared interest (any of them, D5), else no tile. "Active" reads naturally ("You both love being active"). With unchanged data the order is the same all day (India date), on both devices, and 20 tied people come in a different order the next day. In one visit (from opening `/people` to leaving or reloading it) nobody repeats or is skipped, even past midnight, if someone edits their profile, or if the ranker is changed midway | Unit + DB tests at 23:59 and 00:01 IST, and at 05:59 and 06:00 for "Met at" + Playwright through 23 people, with an edit and a ranker change between pages | Pass |
| 8 | **One show-ups number (D11).** The You card, the big number on You and the person's card in People all show the same count: published events a host marked them at, from the morning after. It counts people who aren't in the host's `community_members`: guests never are, so today their count on You stays 0 however often they come. Stamps, streak and Regular use the same marks and the same moment, and an event where nobody was marked doesn't break a streak. A host's public page keeps its own total, for all guests at their events, from the same moment, worded so it can't be read as the host's own count. 0 leaves no tile and no gap. "People opens soon." is gone, replaced by one short true line | Playwright: compare You with the same person seen by a stranger, at 0, 1 and 2 show-ups, for a guest who joined through the app, on the evening of an event, after midnight and after 6 am | Pass |
| 9 | **Wishes stay private.** "Would love to meet" turns on and off and survives a reload. Only the sender can read, add or remove their own rows. The person wished for, without wishing back, can't learn of a one-sided wish by any route: table, view, function, count, filter, realtime, email, analytics, order, card, error or page source. Adding a wish gives the same answer and the same message whether or not they already wished for you, and nothing appears then: the pop-up is checked only when People opens. Wishing for a person who is hidden, blocked, unfinished, made-up or doesn't exist gives one identical refusal | DB test as recipient, same-event member, the event's host and signed out. Compare full responses for each pair of cases. 50 adds and removes each way: medians within 10 ms | Pass |
| 10 | **The pop-up** shows to both people only when both wished, both are `in` the same published event that hasn't started, and each can see the other's card. Never for a one-sided wish, any other status, a started, past, cancelled or draft event, or after a block, a switch-off or a removed wish. It says today, tomorrow, the weekday (next 6 days), or the date, in India time. Several matches show one at a time, soonest first, one per pair. Dismissed, it never returns for that pair and event, on any device; the other person still sees theirs. The call returns only first name, the event's id and start time, and the person's id needed to dismiss. One-sided wishes, other events and counts are never in it. Dismissing a pop-up that isn't yours, or doesn't exist, gives one identical answer that tells nothing. Dismissals are readable only by their owner | DB tests for every case + Playwright with 2 accounts and 2 browsers | Pass |
| 11 | **Block.** After a confirm, both people vanish from each other's People, photos (except a verified host's public one), guest lists and pop-ups: at once for the person blocking, on the next load for the other. They stay gone after Back, refresh and a new sign-in. Neither is told. Blocking works if they already blocked you, or twice, with the same answer. Nobody can read who blocked whom, including by an error (criterion 27 covers `waves`). You can't block as someone else or block yourself. The confirm says only what is true: "You won't see each other in People or on guest lists." It says how to undo (email huco). Requests, seats and payments don't change. A host blocked by a guest (or blocking one) sees that guest's name on that event's manage page, with what belongs to the request itself: status, answer, amount and payment proof. No photo, pitch, weekends line, Instagram or LinkedIn. They can still approve, decline, confirm payment, release and mark them (D9). Only a host who can write that event gets the name, never a cohost or another host. The emails a host already gets for a request still name the guest. No other page or call gives the name | Playwright on both sides, each way round + DB tests + a guest who blocks the host mid-payment | Pass |
| 12 | **Report.** Pick one of a short fixed list of reasons, and add an optional note (up to 500 characters). It saves one row per sending, even on a double tap or a retry after a lost answer, says thanks and that we'll look within 48 hours, and offers Block. Nobody can read reports through the app, not even the reporter. Nothing tells the reported person. You can't report as someone else or report yourself. It still saves if they blocked you or switched off while the page was open. `docs/privacy-operations.md` says how the founder reads and acts on reports, and puts it in the daily list, because nothing alerts him | Playwright + DB tests as reporter, reported and host | Pass |
| 13 | **Touch, mouse and keyboard.** Swiping sideways moves one person at a time; scrolling up shows details; neither triggers the other, including when starting on a tile. Previous and Next are visible, 44 px, and hidden at the ends. Left and Right arrows work, except while typing. Tab reaches only the person on screen. After moving, a screen reader hears the new person's name and focus isn't lost. Sheets hold focus, close with Escape and give focus back. The pop-up is announced (`role=status`) without taking focus. With reduced motion nothing slides | Playwright with touch and keyboard only, accessibility tree | Pass |
| 14 | **No photo, long and large text.** No photo: one initial, named "Riya, no photo yet". A photo that fails to load falls back to the same. Nothing clips, overlaps or scrolls the page sideways with a 40-letter unbroken name, a 60-character job, a 60-character event title, a 90-emoji pitch, a 300-character bio and 8 interests, at 375 and 320 px wide, on a 568 px tall screen, sideways, and with text doubled. The nav never covers the name, tiles, button or ⋯. Empty fields leave no gap or stray comma | Screenshots + overlap and `scrollWidth` checks | Pass |
| 15 | **Small feeds.** Nobody to show: one short line and a link to Events, with no dots or buttons. One person: no dots, no Previous or Next, everything else works. The last person: Next is gone, and there is no loop or blank page. Blocking the only person leads to the empty state. A loading state shows while waiting | Playwright | Pass |
| 16 | **Failures.** If a wish doesn't save, the button goes back and says so. A failed block changes nothing on screen and says so. A failed report keeps the reason and note. A second tap while saving does nothing. If the feed fails to load, there is a message and Try again. If the next page fails, the people already loaded stay and it can be retried. Signed out midway: go to sign-in and come back to People. No error shows a technical message | Playwright with blocked, slow and signed-out requests; read the rows | Pass |
| 17 | `/people` signed out goes to sign-in and back. First run and the birthday gate apply as on Events and You. `/waves` (and anything under it) redirects to `/people` with a 308 that browsers don't store. No link, label or tab says Waves | Playwright + response headers | Pass |
| 18 | **Speed.** With 2,000 members (5 interests each, 40 past events of 15, 200 blocks), the first page takes under 300 ms in the database, as a signed-in member: 95th percentile of 20 warm calls. The 10th page and the pop-up check meet the same limit. On a phone-speed connection, the first person's name shows within 2.5 s on a production build. On opening, only the photos of the person on screen and their neighbours load | Timed calls locally, with numbers in `qa.md`; Playwright with slow 4G | Pass |
| 19 | **Analytics.** Each event is logged once per action, only after it succeeds: `people_opened` per visit, `card_viewed` and `card_reason_shown` once per person per visit, when they are on screen. Props hold only the slot, the kind of reason and the ranker version. No name, text, event title, interest, note, event id or other person's id. `mutual_moment_seen` has no props. A member can't read any of them | Read `analytics_events` after a full run | Pass |
| 20 | **Migration.** Additive: no column or table dropped or renamed, no member data deleted. The down steps are written in the file and don't delete any block, report, report note or mark of who came, and don't reopen anything criterion 27 closes. Every new table and function has its own grants, for `authenticated` and `service_role`, and nothing for signed-out visitors. RLS is on for every new table. Blocks and reports get only what adding your own row needs, never read | Run up, down and up again with data; older rows identical. Remove default grants first, then run People as a signed-in member. Update the schema allow-list test | Pass |
| 21 | **Release order** is written in `release.md` and rehearsed locally: the sprint 07 app runs unharmed on the new database, and undoing 08 leaves a working 07, and part A works without part B. Nothing on huco-prod is needed for the preview. No step is run on production by the generator | Read the note; run the 07 app on the migrated database | Pass |
| 22 | `/privacy` says everything in "What `/privacy` must say", in the summary and the sections, and it is true on the day People opens. The words "opens soon" are gone | Read it against the results of 1 to 5 and 9 to 12 | Pass |
| 23 | Matches the references (with the amendments) and Invite at 375 and 390 px. AA contrast on a plain white and a plain black photo, for text, tiles, dots and buttons. Visible focus, labels, 44 px targets, nothing told by colour alone. Usable on a laptop. Copy follows guardrail 22: no "swipe", "match", "community" or dating words, including in labels for screen readers | Screenshots next to the references + axe on every state | Design ≥ 8/10, 0 serious or critical axe issues |
| 24 | Nothing earlier breaks: sign-in, first run, the gate, You, request → approve → pay → in, guest lists, host pages, events list. Events list and past event code is unchanged. On the manage page, each guest group, count, link and button works as before with nobody marked and nobody blocked | Full suite + `git diff` against sprint 07. Old tests change only where this contract does, each listed for the evaluator | All pass |
| 25 | **Host marks who came (D6).** From the start time, each person who is in has a "Came" button on the manage page; before that there is none. Tapping marks them, tapping again undoes it, both survive a reload, and a failed save goes back and says so. A heading shows how many came. Only that event's host can mark or undo (the same rule as approving): not the member, another host, a cohost or someone signed out, also by direct call. Today's rule lets a cohost mark, and lets a host mark before the start. The database sets the time and method, whatever is sent. A double tap leaves one mark. Marks already in the database stay. Nobody can be marked who isn't `in`, or before the start. A past event with nobody marked yet can be marked now. Marking sends no email | Playwright as host, cohost and member on a phone and a laptop + DB tests | Pass |
| 26 | **Rankers can be swapped (D10).** Add a second test algorithm and switch to it by changing one row: the order changes on the next visit with no app change, and `/people` responses and analytics name the new version. Test algorithms that return a hidden, blocked, made-up, unknown or repeated person, leave people out, or return nothing: each shows every allowed person once and nobody else. If the chosen one is missing or fails, People falls back to v1, and the version sent and logged is v1. A database test fails if any listed algorithm names a table or view. Members can't call an algorithm or the signals directly. Members can't read or change which is on. `docs/architecture.md` has a short "How to add a ranking algorithm" | DB tests + Playwright; the evaluator adds an algorithm by following only that note | Pass |
| 27 | **Nobody can learn where someone is, or will be.** (a) Trying to create a request in another person's name gives one identical refusal, whether they've asked to join, are in, haven't, or have no birthday. Today the errors differ. (b) Members can't write to the parked `waves` table at all. Today its errors tell any member whether two people were marked at an event, and name a block. (c) A mark is readable on the night only by the event's hosts and the person marked. Others who could read it before can from the morning after. Show-ups, streak and Regular in `member_standing`, and a host's public total, don't move before then. (d) No other table, view or function takes someone else's id and answers differently because of their requests, marks, blocks, wishes or switch, except where these criteria allow it | DB tests as stranger, same-event member and another host, comparing full errors. Check every trigger that runs before the access rule, and every function members can call. Read `check_ins`, `member_standing` and `host_profiles` before and after a mark at an event that started an hour ago | Pass |

## Evaluator scoring
Functionality ≥ 9, product depth ≥ 7, design ≥ 8, code quality ≥ 7. Any criterion failing means the sprint fails. Three rounds at most for each part, then stop and report.

## Deliverables
Migration, code, tests (database tests named after the PRD's privacy rows), `release.md`, and `qa.md` with 375 px screenshots of: a person with a photo, a person without, each tile (shared interest, met, host), no tile, no age, the host's "Came" buttons, the details, the button on and off, the pop-up, the ⋯ menu, the report sheet and its thanks, the block confirm, empty, one person, a failed load, the You card with show-ups, and the signed-out redirect.

## What `/privacy` must say on release day
- Any signed-in member can see your card in People: photo, first name, age, what you do, pitch, interests, bio, prompt answer, weekends line, and how many events you've been to. Signed-out visitors can't.
- You are shown unless you turn off "Show me in People" on You. Turning it off removes you from People. People at your events and hosts you request still see your profile.
- Hosts are shown too, marked as hosts.
- The host of an event marks who came. That makes your show-ups. Others see them from the morning after.
- If you block a host whose event you've requested, they still see your name, your answer and your payment proof for that event.
- Your birthday is used for the 18+ check and your age. Others see the age, never the date.
- People never shows your plans, where you'll be, or your contacts.
- Someone who was in the same event sees "Met at" and its name.
- "Would love to meet" is private to you and huco. If you both tap it and are both going to the same event, you each see a message with the other's first name and the day.
- If you block or report someone, we keep that record and never tell them. Only huco can read it. Blocking hides you from each other in People and guest lists. A host's public page stays public. Email us to undo a block.
- We record how People is used (such as opening it, or adding a wish), without who you looked at. The wishes themselves are kept until you take them back or delete your account.
- Deleting your account deletes your wishes, blocks and reports, and those about you.
- The new date. The email to members goes out **before** People opens.

`docs/privacy-operations.md` gains: checking reports, undoing a block by hand, and never telling a member who wished for, blocked or reported them when they ask for a copy of their data.

## Release order (goes in `release.md`)
1. Sprint 07 is live, both its files, in its own order.
2. The email about People has gone to members (D13). The founder sends it.
3. Take a note of the current app version, for going back.
4. List the made-up accounts on huco-prod, and check each one carries the `fake: true` mark and no real person does. The founder confirms the list. An unmarked one would show up in People as a real person.
5. Apply the sprint 08 migrations, part A then part B. The 07 app keeps working. From this moment cards can be read directly, so do step 6 straight after.
6. Deploy the 08 app, with the new `/privacy`. The app must never go first: People would not load.
7. Check on production with two real accounts: each sees the other, a photo loads, switch off and on, a wish on and off, block, report, `/waves`. Then the founder removes the test block and report.

If part A ships first, it follows the same order: its migration, then its app. It needs steps 1 and 3, and not the People email.

To undo: put back the 07 app first, then run the down steps. Blocks, reports and marks stay, and blocks keep working in guest lists. Wishes and dismissals are deleted.

## If it isn't passing by Thu 31 Dec
The date moves, not the quality. If the founder wants a smaller first release, cut in this order, with their yes and a note here. Each cut leaves a working screen.
1. `card_reason_shown`, and dots.
2. "Would love to meet" **and** the pop-up, together. A button that never leads anywhere is worse than none.

**Never cut:** who appears, the field list, photo rules, blocking, reporting, the switch, keyboard and labels, failure messages, `/privacy`, the release order. If any of these fails, People waits.

## Repo check and proposed amendments (planner, 23 Dec)
The draft and the plan were checked against the repo. Where they differ, the repo wins.

1. **Birthday and "Show me in People" live in `member_private`**, not `profiles`. Only a database function that returns an age may read them for someone else.
2. **Details are readable only through `can_see_profile`.** Those rules stay. People reads through its own function.
3. **`can_see_card` answers only about the person signed in**, like the repo's other helpers. The plan passed the viewer in. Helpers stay in `private`; only the calls the app needs are public.
4. **The plan's card list included the last-updated time and the ranker returned the score.** Both are dropped. They tell others when someone was active and how they rank.
5. **"Complete" can't count the photo** (guardrail 16). The 5-part meter on You still does. That one is private.
6. **Photos.** The avatars policy lets only people who can see the profile read a photo, and `/avatars/<id>` looks the photo up in `profiles`, so a stranger gets a 404. Add one more policy: the saved photo, if you can see the card. The address in the page stays `/avatars/<id>`, checked on each load with the viewer's own session. Never the service role, never a public bucket. Links made for People last 5 minutes, not an hour.
7. **Blocks and reports have no grants or policies** for members, on purpose. Add only "add your own row". Reports has one text column, `reason`. The optional note needs a new column.
8. **Blocks go live for real.** Until now nobody could block. So existing block checks run in production for the first time: guest lists, the host dashboard (D9) and the parked `waves` table, whose error names a block (criterion 11).
9. **Hosted Supabase grants nothing by default.** See criterion 20.
10. **Events have no end time**, only a start. "Ended" is defined in criterion 6.
11. **Hosts can't request their own events.** So a host gets no show-up and no pop-up from an event they hosted. Whether they get "Met at …" is question 1.
12. **First run and the birthday gate already exist.** `/people` joins the member routes and gets both.
13. **`/waves`** is in the nav, the member routes, and the smoke, auth, profile and analytics tests. The 308 carries `no-store`, so the address can be used again.
14. **Tiles wrap instead of scrolling sideways.** A sideways scroll inside a sideways screen catches the finger and is hard by keyboard.
15. **Dots: five at most.** One per person fails at 50 people.
16. **Previous and Next are visible.** The references have none, but swiping can't be the only way.
17. **Left out of the references:** "Past tables" and the "Wave" button (parked), the round show-ups stamp in reference 4 (the draft says flat tiles), and the label "Why you might click" (it sounds like a dating app). The page is one design, reference 3, with the bio and prompt added.
18. **One initial, not two,** as the 07 card does.
19. **First name only.** The You card shows the full name today. It changes to the first word, or it isn't how people see you. Guest lists and host pages keep the full name.
20. **The pop-up call also returns ids.** The plan said name and day only, but dismissing needs to say which. The viewer is in that event already.
21. **Analytics carry no other person's id.** Guardrail 18 allows ids, but `/privacy` promises that records can't be traced to you after deletion.
22. **Functionality minimum is 9** (`docs/harness.md`), not 8.
23. **Branch.** `sprint/08-people-tab` starts from the 07 branch, because 07 isn't merged yet. The pull request says so.
24. **`check_ins` already lets a host add a mark, but nothing in the app does it and nothing can undo one.** This sprint adds the buttons, a host-only undo, a check that the event has started, and the same host rule as approving (today a cohost can add a mark).
25. **The plan's points, "outside your usual" and the `in`-based count are dropped** for D6, D10 and D11.

## Known limits, accepted for v1
- Someone who sees you in People one day and not the next can guess that you switched off or blocked them. huco never says which.
- Between two people going to the same event, tapping "Would love to meet" tells you, next time you open People, if they had tapped it too. That is the feature. Nobody learns anything if you aren't both in.
- Show-ups and "Met at …" stay empty until hosts mark who came. Past events need marking once by hand.
- An event's count of seats taken (readable directly, and shown as "All spots are taken") still includes someone you've blocked.
- A photo someone has already seen can be saved. A new check happens on every load.
- Someone going to the same event can tap "Would love to meet", look for the pop-up, and take it back. They learn you had tapped it, and you may never see the pop-up.
- A member calling Storage directly can make a longer-lasting link to a photo they're allowed to see at that moment. It is the same as saving the photo (D8).
- If a host moves an event with marks to a later date, the marks stay and count again after the new date.
- Someone who watches your show-ups each day can guess which event you were at, the morning after.
- Only Chromium is tested here. Swiping on a real iPhone is for the founder's review on the preview.

## Evaluator review

29 Dec 2026, round 1. Read against D1 to D13, the PRD, the guardrails, the migrations and the app code. I ran probes on the local database, inside transactions that were rolled back. Verdict: **agreed**, with the changes below.

**Founder questions** (answered 29 Dec: no to both, see D14 and D15)
1. **Does the host count as having been in the room?** D6 says a host's mark is the only source of "Met at", but nobody marks the host. A yes means guests who came see "Met at …" on the host's card, and the host sees it on theirs. Default until answered: no.
2. **Made-up accounts on guest lists.** D2 keeps them out of People. But a real member who is in an event with made-up guests still sees them on that event's guest list, as today. Should they go from there too? Default until answered: leave guest lists alone.

**Found by running it (all in the code today)**
- As a stranger, creating a request in someone else's name answered "already requested" for people who had asked to join or were in, "all spots are taken" for someone who hadn't, and "add your birthday and interests" for someone without a birthday. That reveals upcoming plans. The check runs before the access rule (27a).
- As a stranger, a direct `waves` insert told me which two people were both marked at an event, and which pair had a block (27b).
- One mark at an event that had started an hour earlier changed that person's show-ups in `member_standing` from 3 to 4 at once, with the community named, for someone who had met them elsewhere (27c).
- A guest who was `in` and marked had no rows in `member_standing`, because it counts only `community_members` and joining an event adds nobody. "Came" would have left You at 0 (8).
- A cohost could add a mark (25).

**Contradictions fixed**
- 11 said a host sees "nothing else" about a guest who blocked them, yet must confirm the payment. The answer and payment proof stay.
- 4 and 11 hid every photo across a block, but a verified host's photo is public.
- 8 allowed no other show-up count, but a host's public page has one.
- 20 kept all reports, but undoing could have dropped their notes.
- Midnight as the moment marks appear would show who is at a party that is still going. Now 6 am.
- 7 and 26: an algorithm that left people out would have hidden them. They now go at the end.

**Size**
27 criteria are too many for three rounds in one go, and marking who came is a feature of its own that touches the live manage page. So the sprint is in two parts, each with its own QA. Nothing was added beyond D1 to D13 except closing the holes above.
