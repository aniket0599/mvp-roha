# Sprint 08 QA

# Part A, round 1 — 29 Dec 2026
Result: FAIL

Criterion 25 fails: a mark that didn't save can stay green with no message. Criterion 8 fails: the You card doesn't show show-ups. The database side found no holes.

## Criteria
| # | Criterion | Result | Evidence |
|---|---|---|---|
| 8 | One show-ups number (You side, host page) | **FAIL** | Right: a guest outside the community had no stamp on the night, then 1 show-up and a stamp the morning after. Standing and the host total moved for an event at 23:59 yesterday, not for one at 00:01 today. An unmarked event broke no streak. The host page says "guest show-ups". Missing: the You card itself shows no show-ups (B3) |
| 20 | Migration | Pass | Down, then up again, with marks in the database. Down removed only the two analytics names' rows; every other row was identical, and after up every function, policy, trigger, grant and constraint matched the first run. With default grants removed first, a host could mark and undo. Signed-out visitors get no marks and no standing |
| 21 | Release order | Pass | Sprint 07 app (e0e19c2) on the new database: 51 of 51 browser tests. After the down steps: 49 of 51 on a used database. The other two passed on a fresh one, also after the down steps |
| 24 | Nothing earlier breaks | Pass | 521 database checks, 68 of 68 unit and browser tests on the dev server with no retries, typecheck, lint, and a production build of a copy. Paid flow by hand, on dev and production: request, approve, pay, in, came. Events list and past event files unchanged since e0e19c2. The changed old tests match the contract |
| 25 | Host marks who came | **FAIL** | Works: no button before the start, reload, undo, double tap, keyboard, two tabs (one mark, one log), offline, no email. Mark and undo refused for a guest, other host, cohost and signed out, by API and by replaying the app's own request. Fails: B1 and B2 |
| 27 | Nobody can learn where someone is | Pass | 12 kinds of write, tried by a stranger, two other hosts, a cohost and someone signed out, against 5 people (marked, in, no request, blocked someone, doesn't exist). Each gave one identical answer whoever the target was. Requests and waves stay closed after the down steps. On the night only the event's hosts and the marked person read the mark. The 6 am edge was checked at 05:59:59 and 06:00, and for an event starting after midnight |

## Bugs
### B1 — A mark that didn't save stays green, with no message (severity: blocker)
Steps: 1. As Hana, open the manage page of an event that has started. 2. Clear the site's cookies, as when a session has expired; or make the save answer 500, 504 or 404. 3. Tap "Came".
Expected: the button goes back and says so.
Actual: the button stays green with a tick, there is no message, nothing is saved, and the heading says "Came 0". Six of six cases, on dev and on a production build. The page logs `Cannot read properties of undefined (reading 'ok')`: Next.js returns nothing instead of failing, and `CameButton.tsx` only expects a thrown error. `RequestActions.tsx` already handles this, because it reads the result inside its `try`. The current test covers only a dropped connection.
Screenshot: `screens/a-qa1-B1-unsaved-looks-saved-375.png`

### B2 — Quick taps queue up, and leaving loses them silently (severity: major)
Steps: 1. An event with 15 people in, on a phone with a slow connection. 2. Tap "Came" down the list. 3. Leave the page.
Expected: what looks marked is saved, or the host is told it isn't yet.
Actual: saves go one at a time, but all buttons turn green at once.
- 15 taps in under a second (150 ms delay), then reload, follow a link or close the tab: 15 green, 4 saved, no warning.
- Two taps a second (300 ms delay), then a link: 14 of 15 saved. Same on a production build.
- The heading can still say "Came 0" with 15 green buttons, because it waits for the queue. If the host stays, all 15 save (5 seconds) and the heading catches up (10 seconds).

Screenshot: `screens/a-qa1-B2-fifteen-taps-375.png`

### B3 — The You card doesn't show show-ups (severity: major)
Steps: 1. Mark a guest at an event two days ago. 2. Open You as that guest.
Expected: the card under "How people see you." shows "1 show-up" (criterion 8 and the scope list); at 0, no tile and no gap.
Actual: the number is only below the card. If this was meant for part B, the contract has to say so; today it puts the You side in part A.
Screenshot: `screens/a-qa1-you-morning-after-375.png`

### B4 — Marking 15 people is a long scroll (severity: minor)
Each row is about 150 px because the button sits under the name, so 15 guests take about three phone screens. On a laptop the row is nearly empty. The button at the right of the row would roughly halve it.

### B5 — "Your first stamp comes the morning after." (severity: minor)
Someone who has never joined an event reads this and can't tell after what. "The morning after your first event" would.

## Checked and fine
- **Event moved to a later date:** marks stay, buttons go, counts drop until the new date. The host sees no sign that marks were kept. This is the limit the contract accepts.
- **The `useContext` crash on the dev server:** not seen in my dev-server runs, nor in the production runs of the paid flow. I didn't clear `.next` to provoke it. No sign that it affects production.
- 320 px, doubled text at 320 px, a 40-character name with emoji, and 1280 px: nothing overflows. No accessibility violations.

## Scores (minimum)
Functionality 6/10 (9) · Product depth 7/10 (7) · Design 8/10 (8) · Code quality 7/10 (7)

## Notes for the founder
- Only the event's host can mark. A cohost can't open the manage page at all, so on the night only the host can do it.
- Nobody else sees who came until 6 am the next morning.

Not tested: real iPhones and Safari (Chromium only), and huco-prod.

# Part A, round 2 — 31 Dec 2026
Result: FAIL

Criterion 25 still fails, for a new reason: with no connection, one tap replaces the whole page with "Offline.", so the host never sees what failed. Everything else passes, and no mark that looked saved was lost. The fix looks small.

## Round 1 bugs
| Bug | Result | Evidence |
|---|---|---|
| B1 failed save stays green | Fixed for server errors; not for no connection or signed out | 500, 504 and 404: button back, message, count 0. The other two are B6 |
| B2 quick taps lost | Fixed | 15 of 15 saved in all seven runs, on dev and on a production build: 0, 300 and 500 ms between taps, 150 to 800 ms delay, then reload, link, close or stay. The count was right at the last tap. 15 taps at 300 ms delay saved in 0.9 s |
| B3 You card | Fixed | "1 show-up", "2 show-ups", nothing and no gap at 0. With and without a photo, no age, a 40-character name: no overflow at 375 or 320 px |
| B4 long list | Fixed | Rows are 88 px, down from about 150 |
| B5 stamp line | Fixed | "Your first stamp comes the morning after your first event." |

## Criteria
| # | Result | Evidence |
|---|---|---|
| 8 | Pass | See B3. Card, big number and stamps agree |
| 20, 21, 27 | Pass | The migration is unchanged since round 1. 521 of 521 database checks. The new route gives nothing away: a stranger and another host get the same 403 whether or not the guest is marked |
| 24 | Pass | Dev server: 69 of 69. Production build: 68 of 69; the one failure, "a save that fails keeps the form" (sprint 07), then passed 8 of 8 alone. Typecheck and lint pass |
| 25 | **FAIL** | B6 |

## Bugs
### B6 — With no connection or signed out, one tap throws the host off the page (severity: blocker)
Steps: 1. As Hana, open the manage page of a started event on a phone. 2. Turn on flight mode. 3. Tap "Came".
Expected: the button goes back and says so.
Actual: the page is replaced by "Offline. Reconnect to see what's on." The message was never on screen when checked every 50 ms. When the connection came back after a second, the page stayed "Offline." until a reload. Signed out is similar: the host lands on sign-in with no reason given. Same on dev and on a production build.
Why: `Came.tsx` calls `router.refresh()` after a failed save too. With no connection, Next.js turns that into a full page load. In round 1 offline worked. The new test blocks only `/api/came`, so the refresh still gets through; it needs the whole connection off.
Suggested: refresh only when every save in the batch worked.
Screenshots: `screens/a-qa2-B6-offline-tap-375.png`, `screens/a-qa2-B6-signed-out-tap-375.png`

### B7 — Leaving during the last save, then coming back, shows one too few (severity: minor)
Steps: 1. On a slow connection (300 ms), tap five guests. 2. Tap "Your events" straight after the last. 3. Go back.
Expected: Came 5. Actual: Came 4, with the last guest not ticked, until a reload. The database has 5. Seen in 4 of 7 tries on a production build, by the back button and by the link, and once on dev. Tapping the guest again puts it right.

### B8 — "That didn't save" next to a green tick (severity: minor)
If the save arrives but its answer is lost, the message shows, then the refresh turns the button green and the message stays. A host who follows "try again" removes the mark. Clear the message when the refresh shows the mark is there.
Screenshot: `screens/a-qa2-B8-reply-lost-375.png`

### B9 — The tick makes the button wider, so rows move while tapping (severity: minor)
At 375 px, a guest's line can wrap when ticked and the row grows from 88 to 102 px, moving the next buttons down. At 320 px "Bhavna" breaks as "Bhavn / a". Keep room for the tick.
Screenshot: `screens/a-qa2-B9-manage-320.png`

### B10 — Two tabs can disagree in a tiny window (severity: minor, fine to leave)
If another tab marks a guest again while this tab is taking the mark back, this tab shows 0 and the database has 1, until a reload. I had to force the timing. 25 rounds of random taps in two tabs ended in agreement.

## Attacks that held
- **Bad bodies:** empty, null, array, wrong types, made-up ids and 3 MB were refused. Extra fields (another person, method, time) were ignored. A guest at an event that hasn't started, or at another host's event: 403.
- **Other callers:** a cohost, another host, guests, a stranger and someone signed out changed nothing.
- **Another site:** form post, fetch and beacon, from another host and another port, with Hana signed in: nothing marked.
- **One guest:** nine quick toggles, a double click, and 40 random taps all ended with the count, the buttons and the database equal.
- Keyboard works and keeps focus. No accessibility violations. No overflow at 320 px, doubled text or 1280 px.

## Scores (minimum)
Functionality 7/10 (9) · Product depth 8/10 (7) · Design 8/10 (8) · Code quality 7/10 (7)

## Notes for the founder
- Venues often have poor signal. Until B6 is fixed, a tap without signal takes the host off the page; nothing already saved is lost.

Not tested: Safari and real iPhones. Finishing a save after the page closes was checked only in Chromium.

# Part A, round 3 — 31 Dec 2026
Result: FAIL (last of three rounds)

One thing is left, in criterion 25: if the signal drops just after a mark saves, the page can still turn into "Offline." Everything else passes. No saved mark was lost or wrong in the database.

## Round 2 bugs
| Bug | Result | Evidence (dev and production build) |
|---|---|---|
| B6 thrown off the page | **Partly fixed** | Fixed when the connection or session is already gone before the tap: button back, message still there after 12 s, retry works. Not fixed when the signal drops while the host is tapping; see below |
| B7 one too few after coming back | Fixed | 32 different ways of leaving and coming back, 100 to 700 ms delay, by Back and by link: the count matched the database every time. Also after an undo, and when tapping at once on arrival |
| B8 message next to a green tick | Fixed | A lost reply leaves the button off with its message, though the database has the mark. Tapping again keeps the mark |
| B9 rows move | Fixed | At 320, 344, 360, 375, 390, 412 and 1280 px no row changes height when marked, with short and long names. Nothing overflows with messages showing. Buttons are 48 px |
| B10 two tabs | Left, as agreed | |

## Bugs
### B6, still open — A signal drop while tapping can take the page away (severity: major, fails criterion 25)
Steps: 1. As Hana, open the manage page of a started event with 6 guests. 2. Tap "Came" down the list, about two a second. 3. Cut the connection within about half a second of a save.
Expected: the page stays, and any tap that didn't save says so.
Actual: the page is replaced by "Offline." until a reload. If a later tap also failed, the host is never told.
- Real cut, with a proxy that kills every connection (production build): page gone in 6 of 12 tries, one of them with a failed tap never reported.
- Page refresh slowed to 300 or 800 ms, then offline: gone in 9 of 12 on the production build and 8 of 12 on dev. In 6 of each, failed taps were never reported.
- With Chrome's throttling it never happened (0 of 8), because that lets requests already under way finish.

Why: every good save calls `router.refresh()`. If that request fails, Next.js loads the whole page instead. Checking `navigator.onLine` first can't help once the request has left. For the same reason, coming Back to the page on wifi with no internet also shows "Offline."
Suggested: don't use `router.refresh()` here. The count and buttons are already right after a save. On arriving, fetch the marks with a plain request that can fail quietly.
Screenshot: `screens/a-qa3-B6-signal-drop-375.png`

## Regressions looked for
- **Saved and failed taps mixed:** connection lost at tap 2, 5 or 10 of 10, some coming back after a second; every other save failing; 90 random taps with a quarter failing. Buttons, count and database agreed after each batch, apart from replies that were lost, which show the message.
- **Save fails after the host has left:** on return the guest is unmarked, correctly, but there is no message. Fine for now.
- No stale messages: each goes when that guest is tapped again and saves.

## Criteria
| # | Result | Evidence |
|---|---|---|
| 8, 20, 21, 27 | Pass | Migration and `/api/came` unchanged since round 2; 521 of 521 database checks |
| 24 | Pass | 70 of 70 on the dev server and 70 of 70 on a production build, no retries, each after a clean reset. Typecheck and lint pass |
| 25 | **FAIL** | B6 |

## Scores (minimum)
Functionality 8/10 (9) · Product depth 8/10 (7) · Design 8/10 (8) · Code quality 7/10 (7)

## Notes for the founder
- This was the last allowed round, so the choice is yours: fix this one thing and check it again, or accept it for now.
- What a host would notice: at a venue with patchy signal, the page can turn to "Offline." while marking. Reloading brings it back with every saved mark, but they should look down the list for anyone left out.

Not tested: Safari and real iPhones.

# Part A, round 4 — 31 Dec 2026
Result: PASS

An extra round, allowed by the founder. B6 is fixed: cutting the signal while tapping never took the page away, and every tap that failed said so. Three minor points are left.

## What I repeated and attacked (dev and production build)
| What | Result |
|---|---|
| B6, a proxy that kills every connection | 24 cuts on each: page kept, no failed tap unreported. Half in flight mode, half on wifi with no internet. After the signal returned, retrying saved everyone |
| B6, page requests held, then offline | 8 on each: the same |
| B6, Chrome's throttling | Not repeated. It never showed the bug, and the proxy is harsher |
| Coming Back with no internet | Page kept in 9 of 9 on the production build and 8 of 9 on dev. The one loss didn't come back in 6 more tries. See B11 for the count |
| B7, leaving and coming back | 20 ways on each, by Back and by link, some with taps while the marks were being read. Count and database equal every time |
| Random taps with slow reads | 16 rounds on each, leaving and coming back in each: equal every time |
| Approving or confirming a guest while marks are saving | Free and paid: equal every time, and the new guest can be marked at once |

## The new GET /api/came
- The host gets the marked request ids. A marked guest, an unmarked guest, someone who only asked, a stranger, another host and a cohost get the same 403 for tonight's event, an old one and one that doesn't exist. Signed out gets 401.
- Bad, empty, upper-case or missing ids: 400. Two ids in one address: the first counts, with the same check.
- Another site can send the request but can't read the answer.
- With read access to marks or requests taken away in the local database, it answers 500; to events, 403. Never an empty list.

## Bugs left
### B11 — After coming back without signal, the count can be too low with no hint (severity: minor)
Steps: 1. Mark two guests. 2. Tap "Your events". 3. Lose the signal. 4. Press Back.
Actual: "Came 0" and no ticks, though both are saved. The next tap that saves, or a reload, puts it right. Tapping a guest who is already marked keeps the mark. This is the limit in the build notes. Reading again when the phone is back online would close it.
Screenshot: `screens/a-qa4-B11-back-offline-375.png`

### B12 — Approving a guest as the signal drops can still turn the page into "Offline." (severity: minor)
Seen in 1 of 3 tries on each build, with the cut 250 ms after tapping Approve. The Approve and Confirm buttons still refresh the page, as they have since sprint 05, so it isn't new. It matters less than B6 because few people are approved after the start.

B10 (two tabs) is left, as agreed.

## Criteria
| # | Result | Evidence |
|---|---|---|
| 8, 20, 21, 27 | Pass | Migration unchanged since round 1; 521 of 521 database checks. The new GET adds no way to learn who came |
| 24 | Pass | 72 of 72 on the dev server and 72 of 72 on a production build, no retries, each after a clean reset. Typecheck and lint pass. Events list and past event files unchanged since sprint 07 |
| 25 | Pass | Above, and rounds 1 to 3 |

## Scores (minimum)
Functionality 9/10 (9) · Product depth 8/10 (7) · Design 8/10 (8) · Code quality 8/10 (7)

## Notes for the founder
- Past events show nobody as having come until the host opens each one and taps "Came". That is by design.
- Please try it once on your own phone: open a past event, mark someone, switch on flight mode, mark another, and switch it off.

Not tested: Safari and real iPhones.
