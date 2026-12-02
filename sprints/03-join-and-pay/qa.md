# QA round 2 — 2026-12-02
Result: PASS

I re-tested after `fixes.md` round 1. The app was a fresh production build on http://localhost:3000 with a freshly reset database and Mailpit on :54324/:54325. I re-tested criteria 8 and 12–16, everything the fixes touched (1, 9, 10, 11), and quick regressions of 2–7, at 390×844 and 1280×800. I used separate browser contexts for Hana, Sam, Tara, Ravi, Maya, Cleo, Nia and Ira, plus REST, psql and Mailpit. Screenshots are `.playwright-mcp/qa03/r2-*.png`.

## Criteria
| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Sam joins E9 | PASS | At 390, "Pay in your UPI app" (amended label) links to `upi://pay?pa=hana.e9%40okaxis&pn=Hana&am=800.00&cu=INR&tn=Winter%20Supper%20Club%20Sam`. Copy UPI ID puts `hana.e9@okaxis` on the clipboard. At 1280 the link is hidden, the QR shows with "Scan with your phone's UPI app.", and the QR box is the only pixel difference from the preview. B7 is fixed: a 60-character emoji title with a long name gives `tn=A very long supper club title Bartholomew-Alexandr` (50 characters, name kept). Signed out: no `okaxis` and no `upi://` |
| 2 | Proof | PASS | Regression: a screenshot-only request (Nia, double tap) gave one request and one payment; the host opens the 1179×2556 original. Rules unchanged since round 1 |
| 3 | Sending | PASS | Regression: one row per double tap. The "New request" email now says "They say they paid ₹800. They gave UPI reference … Check your UPI app before you approve." (B9) |
| 4 | Free and auto-approve | PASS | Sam joined E10 (auto) and saw You're in in 311 ms, with SMTP down at the time |
| 5 | Closed events | PASS | Unchanged. The duplicate is now reported first (23505 "already requested"), then capacity |
| 6 | Approve | PASS | Request cards now show the one interesting thing (B5). The screenshot dialog's "Open full size" (48 px, `target=_blank`, `noopener`) opens the 1179×2556 original |
| 7 | Decline after refund | PASS | The refund dialog puts Cancel first and focuses it (B6); axe finds 0 serious or critical issues with the dialog open |
| 8 | Limits | PASS | **B3 fixed.** Stale-tab decline after an approve shows "Already approved in another tab: they're in. If you refunded them, ask them to send the money again." Stale-tab approve after a decline shows "Already declined in another tab." Both messages stay on screen. Approve shows "Approving…" while pending. Two parallel approvals for the last spot (capacity 3, Sam and Ira): Ira is in, Sam gets "the event is full". The new Playwright race test passes |
| 9 | You're in | PASS (deviation) | Maya sees the venue, the "You're in" sticker, and Who's going with Ira, Maya and Tara (photo or initial, name, hook). Shared-community tags are still absent and pending the founder's confirmation |
| 10 | Preview still exact | PASS | "Once they're in" `outerHTML` equals Maya's view byte for byte, with 0 differing pixels at 390 and 1280. "As a guest" equals Nia's view once only `tn=` and the QR's own `<svg>` are normalised; 0 differing pixels at 390, and only the QR box differs at 1280. In the preview, Pay doesn't navigate and Send creates no row and logs no analytics |
| 11 | Privacy | PASS | E9 page as each person: anon, Sam (requested) and Ravi (declined) see no venue, guest names, hooks, references or answers. Nia (Pay state) sees only the UPI ID and link. Maya and Tara see the venue and guests. Cleo sees the venue and "You co-host this event." (B8). The host page has 0 email addresses. Analytics props for `request_sent` are now real booleans (B10) |
| 12 | Emails | PASS | **B1 fixed.** 4 emails queued with `send_after` and `created_at` an hour old, then 3 parallel flushes: claims came back 0/0/4, each email arrived once, and `attempts` = 1. With SMTP down: the join finished in 311 ms; 5 attempts later the row was `failed` with `ECONNREFUSED` kept. After restart, a flush sent the decline queued meanwhile. A subject edit is used, `{{nope}}` renders empty, an unclosed placeholder falls back to the default, and `<b>Zed</b>` plus a newline are escaped with a one-line subject |
| 13 | Welcome once | PASS | **B2 fixed.** Nia finished first run, and her Welcome was `sent` within 4 s with no other activity. A later name edit sent nothing more (1 email to Nia) |
| 14 | Network failures | PASS | **B4 fixed.** On the last seat (capacity 2, one waiting), Sam's first send had its response dropped after commit; the retry shows "Request sent. Waiting for Hana." Offline send shows an inline error, keeps the typed reference, and the retry succeeds |
| 15 | Design and accessibility | PASS | axe found 0 serious or critical issues for anon, Sam, Ravi, Maya, Tara, Nia and Cleo on E9 at 390 and 1280, and on the host page with and without the refund dialog. No target is under 44 px and there is no horizontal scroll. Approve and Decline show and announce "Approving…" / "Declining…". The Pay area now has one loud action (Sun "Pay in your UPI app", Moon "Send request"); the QR leads on a laptop; "You're in" is a sticker |
| 16 | Tooling | PASS (CI pending push) | On a freshly reset database: `typecheck` and `lint` are clean, `test:db` passes, and Playwright passes 40/40 (join.spec 8/8 on a rerun). `next build` passes, built from a copy of the tree. CI can only be checked once the branch is pushed. See R2-2 on test hygiene |

## Bugs (round 2)

### R2-1 — On a phone held sideways, the one-tap Pay button disappears (severity: minor)
Steps: 1. Open `/e/<E9 code>` as Sam at 844×390, an iPhone in landscape. 2. Look at the Pay area.
Expected: the phone still offers "Pay in your UPI app".
Actual: the button is hidden at the `md` breakpoint (768 px and up), so a landscape phone or a tablet gets only the QR, which can't be scanned with the same phone. Copy UPI ID and Copy amount still work. Suggest `@media (hover: none) and (pointer: coarse)` instead of a width breakpoint.

### R2-2 — The pgTAP and Playwright suites assume an untouched seed (severity: minor)
Steps: 1. Change seed data through the app, for example approve Tara or decline Ravi on E9. 2. Run `npm run test:db` and `npx playwright test`.
Expected: the suites are independent of manual testing, or they say a reset is needed.
Actual: `test:db` reports `Result: FAIL`, and three host.spec tests fail. All pass after `npm run db:reset`. This doesn't affect the product, but CI must always run on a fresh database.

## Scores (minimum)
Functionality 9/10 (9) · Product depth 8/10 (7) · Design 8/10 (7) · Code quality 8/10 (7)

## Notes for the founder
- Every round 1 bug (B1–B10) is fixed and verified in the running app. The money path held under double taps, dropped responses, offline sends, races for the last seat and stale host tabs.
- **Still yours to decide:** confirm that Who's going ships without shared-community tags (they differ per viewer, which would break the preview's exactness; communities come after 12 Dec).
- Emails marked `failed` after 5 attempts are never retried. If Workspace SMTP is down when someone is approved, their You're in email (with the address) needs a manual resend. Worth a check in the sprint 04 setup.
- R2-1 is worth a one-line fix before 7 Dec. Some people do pay with the phone turned sideways.
- The UPI deep link on real phones (Google Pay, PhonePe, Paytm; iPhone and Android) still needs the 7 Dec walkthrough.
- State after QA: the database was reset, then the Playwright suite ran.

---

# QA round 1 — 2026-12-02
Result: FAIL

Tested against the agreed contract and founder decisions 1–5 on the local stack. The app was a production build on http://localhost:3000, with Mailpit on :54324/:54325 and the database freshly reset. Browser checks ran in Playwright at 390×844 and 1280×800, with separate browser contexts for Hana, Sam, Tara, Ravi, Maya, Ben, Omar, Cleo, Nia and Ira. REST and storage were probed with each person's own token, and the database was checked through psql. Screenshots are in `.playwright-mcp/qa03/`. I reset the database (`npm run db:reset`) after the browser checks and before running the Playwright suite.

## Criteria
| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Sam joins E9 from his phone | PASS | Link `upi://pay?pa=hana.e9%40okaxis&pn=Hana&am=800.00&cu=INR&tn=Winter%20Supper%20Club%20Sam`. Copy put `hana.e9@okaxis` and `800` on the clipboard, and the button labels changed to "UPI ID copied" / "Amount copied". With the clipboard refused, `hana.e9@okaxis, 800` is shown as selectable text. At 1280 the QR decodes (BarcodeDetector) to the same link; it is hidden at 390. `pay_started` was logged once. The signed-out HTML/RSC contains no `okaxis` and no `upi://`. A 60-character emoji title gives a 50-character ASCII `tn` (but see B7) |
| 2 | Proof | PASS | Inline errors appear for no proof, for `12345`, and for Tara's reference pasted with spaces ("already used"); they carry `aria-invalid`, `aria-describedby`, focus and a live region. The field has `inputmode=numeric`. PDF and HEIC give "Choose a JPEG, PNG or WebP photo." While a throttled upload runs, "Uploading…" shows and Send is disabled. A screenshot alone is accepted. The stored proof is `payment-proofs/<E9>/<Sam>/….webp`, 1179×2556, no EXIF, digits readable. Over REST: no proof, a bad reference, a duplicate reference, a path in another user's folder, a missing file and a 301-character answer are all refused. Payment insert at 80001 is refused ("amount must be the event's price"). Sam can't upload into Tara's folder or into his own after sending |
| 3 | Sending | PASS | A double tap gave one request, one 80000 `pending` payment, one `request_sent` and one of each email. The page still says "Request sent. Waiting for Hana." after the back button and after a refresh; no form comes back |
| 4 | Free events and auto-approve | PASS | Nia, after first run, joined E10, was `in`/`auto`, saw You're in and Who's going, and got the You're in email with no request emails. Sam and Ravi sending in parallel for the last E10 spot: Ravi was let in, Sam was refused ("all spots are taken") with no row left, and Sam's UI shows "All spots are taken." On E3 Sam was `requested` and both request emails were sent |
| 5 | Closed events | PASS | E11 and E10 show "All spots are taken."; E1 shows "This event has happened."; the REST calls are refused ("all spots are taken" / "has happened" / "isn't open" for E2). A second request hits a unique violation. Hana sees Manage event, and her own request is refused ("hosts don't request their own events"). Nia before first run is refused ("finish your profile first") through the RPC and through a direct insert |
| 6 | Approve | PASS | Hana sees ₹800, Tara's reference and Sam's and Ravi's screenshots. The screenshot opens through a signed URL with exp − iat = 3600 s; Escape closes it and focus returns to "See Sam's payment screenshot". A double tap on Approve Tara gave `in` / `paid` / `confirmed_by host`, one `request_approved`, one You're in email (venue, address, Sun 6 Dec 7:30 pm, what to expect, link) and no error |
| 7 | Decline after refund | PASS | The "Refunded ₹800 to Ravi?" dialog works: Escape and Cancel change nothing, and "Yes, decline" sets `declined` / `refunded`, logs `request_declined`, and sends "Hana has refunded you ₹800." Omar declining Sam on E3 has no dialog and no refund line. (Dialog focus: see B6) |
| 8 | Limits | **FAIL** | Pass: with E9 full, Approve is disabled and shows "The event is full."; REST approve is refused; Decline stays enabled. Two parallel approvals for one spot leave exactly one in. Approving a declined request is refused. Hana can't edit an answer or reference or delete rows (0 rows / 42501). Omar, Cleo, Maya and Tara get 0 rows; Cleo has no host page. **Fail:** with two tabs, the stale tab's "Yes, decline" shows nothing at all, and Sam silently appears under Going (B3) |
| 9 | You're in | PASS (deviation) | Tara and Maya see the venue, address and Who's going (Maya with photo, Tara with initial, first name, one interesting thing). With Ben let in, Maya and Ben never see each other. Ravi sees only the decline line. 15 guests, including a 40-character name and an emoji name: no overflow at 390. **Shared-community tags are not shown** (generator deviation 1). I accept this because criteria 9 and 10 contradict each other: the tags depend on the viewer. The founder must confirm and the contract must be amended |
| 10 | Preview still exact | PASS | "Once they're in" `outerHTML` is byte-identical to Maya's view at 390 and 1280, with 0 differing pixels. "As a guest" equals Nia's view once `tn=` is normalised; pixel differences at 1280 are confined to the QR box (plus 4 anti-alias pixels), and there are none at 390. In the preview, Pay doesn't navigate, Copy does nothing, Send creates no row, and no `pay_started` is logged |
| 11 | Privacy | PASS | Sam's request, payment, signed URL, download and listing work only for Sam, Hana and Cleo. Tara, Ravi, Maya, Omar and Ben get 0 rows or no file; anon gets nothing. The venue is absent for anon, Nia, Ben, Omar and Ravi. Who's going names and hooks are absent for anyone not in. `email_templates`, `notification_outbox` and `claim_outbox` return 42501 for anon, Sam and Hana. GraphQL is not enabled. There are no `@huco.test` addresses or phone numbers in host pages, the guest page or the preview. Analytics props have only the keys `event`, `has_reference`, `has_screenshot`, `auto` and `what`; a regex scan for references, answers, UPI ID, venue and names found 0 rows |
| 12 | Emails | **FAIL** | Pass: every email arrives from `huco <hello@huco.space>`, with a plain-text part, links to the site URL and no `{{`. An edited subject is used. `{{nonsense}}` renders empty. An unclosed placeholder falls back to the default. `<b>Zed</b>`, `Tea & <Talk>` and a newline are escaped, and the subject stays on one line. With SMTP down, the request showed in 95 ms, and after 5 attempts the row was `failed` with `connect ECONNREFUSED` kept. After restart, a flush sent the queued row. No secret or a wrong secret gives 401. **Fail:** three concurrent flushes sent all 4 queued emails twice (B1) |
| 13 | Welcome once | **FAIL** | No welcome emails were queued by the migration or seed, and editing a profile later doesn't queue another. **But the Welcome is not sent when first run completes:** the row stays `queued` (15 s later and still) until some other person's join or decision happens to flush the outbox (B2) |
| 14 | Network failures | **FAIL** | Pass: Send offline shows an inline error, keeps the typed reference, and the retry works. A dropped response after commit, retried, shows "Request sent." A failed upload shows an inline error and Send stays enabled. Approve offline and approve with a dropped response both recover. 0 paid requests without a payment in the database. **Fail:** a dropped response on the **last seat**, retried, says "All spots are taken." to the person who actually holds that seat (B4) |
| 15 | Design and accessibility | **FAIL** | axe found 0 serious or critical issues on pay, requested, declined, in, in with 15 guests, full, past, manage, host page, host page with a screenshot, and preview, at 390 and 1280. No target is under 44 px, there is no horizontal scroll, focus is a 3 px Sun outline, and the tab order is sensible. **Fail:** the pending state of Approve and Decline is neither visible nor announced (the button only dims), and the refund dialog makes the destructive "Yes, decline" the default (B6). Design notes below |
| 16 | Tooling | **FAIL** | `typecheck`, `lint` and `test:db` (304) pass; Playwright 37/37 passes; `next build` passes (run on a copy so the running server was left alone). CI is not verified because nothing is pushed. Missing tests: pgTAP's "second claim gets nothing" only covers fresh rows, so B1 escaped; there is no concurrent-approval test (contract) and no Welcome email test, which would have caught B2. The preview test's normaliser replaces **every** `<svg>`, not only the QR |

## Bugs

### B1 — Concurrent senders send the same email twice (severity: major)
Steps: 1. Queue some emails, for example a request sent over REST, or a row retried after an SMTP failure. 2. Wait until the row's `send_after` is more than 5 minutes old (or run `update notification_outbox set send_after = now() - interval '10 minutes' where status='queued'`). 3. Fire two or three `POST /api/outbox/flush` with the secret at the same moment.
Expected: each email is sent once.
Actual: two flushes each returned `claimed: 4`, every email arrived twice in Mailpit, and `attempts` = 2. `claim_outbox` treats `status = 'sending' and send_after <= now() - 5 min` as a stale claim, but `send_after` is the queue or backoff time, not the claim time. So any row older than 5 minutes is re-claimable while it is being sent. This hits retries and the sprint 04 scheduled job running alongside an action's `waitUntil` flush. Fix: stamp the claim time (for example a `claimed_at`, or set `send_after = now()` on claim) and test staleness against that. Add a pgTAP case with an old `send_after`.

### B2 — Welcome email is not sent after first run (severity: major)
Steps: 1. Reset the database, then sign in as Nia. 2. Confirm 18+, enter a name and hook, and tap Done. 3. Wait, then check Mailpit and `notification_outbox`.
Expected: the Welcome email arrives within seconds.
Actual: the `welcome` row stays `queued`. Only `join-actions.ts` and `decide-actions.ts` call `sendQueuedEmailsSoon()`, so a Welcome goes out only when someone, anywhere, next joins or is decided on. Until the sprint 04 scheduler exists, a new member who doesn't join gets no Welcome. Fix: flush after the first-run action too.

### B3 — A stale host tab hides that the decision didn't apply (severity: major)
Steps: 1. As Hana, open `/host/events/<E9>` in two tabs. 2. In tab A, Approve Sam. 3. In tab B (stale), tap Decline Sam, then "Yes, decline".
Expected: tab B says the request was already decided (criterion 8).
Actual: no message. `RequestActions` sets the error and then calls `router.refresh()`, Sam's card unmounts with its message, and Sam just appears under Going. The host has just told the dialog she refunded ₹800, and nothing tells her the guest is in. Fix: keep the message visible outside the card (for example a page-level status) or don't refresh on error.

### B4 — Retry after a lost response on the last seat says the event is full (severity: minor)
Steps: 1. Create a free event, capacity 2, approval on, with one person waiting. 2. As Nia, send a request and drop the response after the server commits. 3. Tap Send request again.
Expected: "Request sent." (criterion 14).
Actual: "All spots are taken." `guard_new_request` checks capacity before the unique key, so the duplicate path in `sendRequest` is never reached, and the page isn't refreshed. On a sold-out paid event the last payer is told there is no seat when she has one. Fix: in `request_to_join`, return the existing request's status if the caller already has one, before the guards.

### B5 — Host's request cards omit the person's one interesting thing (severity: minor)
Steps: as Hana, open `/host/events/<E9>`.
Expected: photo, first name and one interesting thing for each waiting request ("What will be built", host section).
Actual: only the initial or photo, the first name, the answer and the payment are shown.

### B6 — Approve/Decline pending state and the refund dialog default (severity: minor)
Steps: 1. Tap Approve on a slow network. 2. Open the "Refunded ₹800 to …?" dialog.
Expected: a visible and announced pending state (criterion 15), and the destructive button not the default (HIG `alerts.md`: "Note that you don't want to make a Cancel button the default button"; `buttons.md`: "Don't assign the primary role to a button that performs a destructive action").
Actual: the buttons only dim, with nothing announced, and `autoFocus` sits on "Yes, decline", styled as the primary button. Put focus on the dialog or its title, and keep "Yes, decline" unstyled as primary.

### B7 — Long titles push the guest's name out of the UPI note (severity: minor)
Steps: create a paid event with a 60-character title and view it as a member.
Expected: the note keeps the guest's first name. Founder decision 5 keeps it so the host can match payments.
Actual: `tn=A very long supper club title with emoji to test N`. Truncate the title, not the name.

### B8 — A cohost's "Manage event" leads to "Want to host?" (severity: minor)
Steps: as Cleo, open `/e/<E9>` and tap Manage event.
Expected: a page she can use, or no link.
Actual: a redirect to `/host/apply` ("Want to host? Hosting opens to new people soon."). Nobody is a cohost in the pilot, so this is low impact.

### B9 — "New request" email states the payment as fact (severity: minor)
Actual: "They paid ₹800. UPI reference …". The spec says the reference is a claim and the host must check her UPI app. Suggest: "They say they paid ₹800."

### B10 — Analytics booleans are stored as strings (severity: minor)
Actual: `{"auto":"false","has_reference":"true",…}`. The contract says booleans.

## Generator's deviations, judged
1. **No shared-community tags in Who's going.** Accepted (contract conflict between criteria 9 and 10). The founder should confirm, and the contract should say so.
2. **0.1% pixel tolerance and QR mask.** Unnecessary in practice: I measured 0 differing pixels for "Once they're in" and only the QR box for "As a guest". Tighten the test's svg normaliser to the QR only.
3. **UPI ID for signed-in guests only.** Confirmed: it is absent for anon.
4. **Emails via `waitUntil`, retried by flush.** It works for joins and decisions; the Welcome path is missing (B2), and the retry claim has a double-send bug (B1). Rows marked `failed` are never retried, even after SMTP recovers; the founder should know that a failed You're in email, which carries the address, needs a manual resend.
5. **Cohosts see Manage event.** See B8.

## Scores (minimum)
Functionality 7/10 (9) · Product depth 7/10 (7) · Design 7/10 (7) · Code quality 7/10 (7)

Functionality is below minimum: criteria 8, 12, 13, 14, 15 and 16 fail. The database rules are strong: atomic request plus payment, deferred check, column locks, capacity locks, proof path and existence checks, and server-only tables all held under REST attack. The email worker and two UI error paths are where it breaks.

## Notes for the founder
- **Fix before 7 Dec:** B1 (people receive duplicate "You're in" emails once retries or the scheduler run), B2 (no Welcome email), B3 (a host who refunded may not learn the guest got in). B4–B10 are small.
- Design: the Pay area works and is clear on a phone. Three things would help at a real event:
  - "Pay ₹800" and "Send request" are both Sun pills of equal weight, and ₹800 appears three times. Make Send the quieter one until proof is added.
  - At 1280 the "Pay ₹800" button does nothing on a laptop; the QR should lead there.
  - The payment screenshot viewer fits a tall screenshot to the screen, so the 12-digit reference is small with no way to zoom. Let the host open it full size.
  - "You're in" is a small mint pill that looks like a button. Per the direction it should be the one loud thing on that screen.
  - Who's going is a plain list with no count. Fine for 15 people, but it isn't yet "faces first".
- The UPI deep link on real phones (Google Pay, PhonePe, Paytm; iPhone and Android) still needs the 7 Dec walkthrough; nothing here can test it.
- State after QA: the database was reset, then the Playwright suite ran, and Nia completed first run (her Welcome is still queued because of B2).
