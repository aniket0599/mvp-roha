# QA round 1 — 5 Dec 2026
Result: FAIL (one criterion, small fix)

Evidence: suites already green (pgTAP 365/365, Playwright 51/51) plus my own 375 px walk with two-context host/guest flows (paid: request, decline, approve, pay, correct proof, release from "Payment to check", confirm; free with approval: approve = in, decline), signed-out host profile, profile edit with emoji. Script and screenshots: scratchpad `qa/walk.spec.ts`, `qa/shots/`.

## Criteria
| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Statuses | PASS | pgTAP 50; DB after walk: in / declined / released |
| 2 | Transitions and refusals | PASS | pgTAP 50; walk exercised every host and guest transition |
| 3 | Seats | PASS | spots_taken = 1 after in + declined + released; race in join.spec |
| 4 | Pay-first retired | PASS | pgTAP 50 |
| 5 | UPI only after approval | PASS | waiting page source: no `upi://`, no UPI ID, no QR, no address |
| 6 | Proof files | PASS | pgTAP 50 |
| 7 | Requested page | PASS | "Waiting for Hana to approve", Meet your host (badge, pitch, @hana.hosts, profile link), What to expect, no venue, 0 other-event links |
| 8 | Approved, paid | PASS | touch: GPay/PhonePe/Paytm; no touch: QR; Copy UPI ID; flat ₹900; proof form |
| 9 | Payment submitted | PASS | "Payment sent. Hana will confirm shortly."; "Fix your reference or screenshot" replaced the reference on the same row |
| 10 | In | PASS | paid and free both reach "You're in" with venue |
| 11 | Declined / released | PASS | one kind line each, no pay area, no refund line |
| 12 | Refresh and back | PASS | back from /events returns to the approved state; refresh keeps payment-sent |
| 13 | Dashboard groups with counts | PASS | all five groups, "0" when empty, declined/released collapsed |
| 14 | Request shows answers, profile, links | PASS | answer, pitch, `@handle on Instagram`; rel=noopener noreferrer (join/host specs) |
| 15 | Actions, dialog, stale tab, double tap, keyboard | PASS | release dialog text and refund-by-hand line; Approve, Release, Send payment reached by Tab with a 3 px Sun outline |
| 16 | Seven emails | PASS | join.spec + pgTAP |
| 17 | Production migration | PASS | pgTAP fixture |
| 18 | Host profile public | PASS (see B2) | signed out: photo, name, pitch, bio, Instagram, two stats, badge with description; non-host and bad id 404 |
| 19 | Hosted by + Verified on event and waiting pages | PASS | both link to /hosts/<id> |
| 20 | Host Instagram opt-in | PASS | pgTAP |
| 21 | Profile fields | FAIL | B1: emoji are cut at half the limit |
| 22 | Link normalising, required for paid | PASS | profile.spec, join.spec |
| 23 | Privacy of links (`requester_links`) | PASS | pgTAP; second guest sees no links (join.spec) |
| 24 | /privacy names the links | PASS | page names Instagram and LinkedIn and who sees them |
| 25 | Analytics rows | PASS | join.spec + pgTAP |

## Bugs
### B1 — Emoji count as two characters in pitch and weekends (severity: minor; fails criterion 21)
Steps: 1. /you/edit. 2. Paste 60 × 🥭 into "Your one-line pitch" (limit 90); paste 50 × 🎲 into "Find me on weekends…" (limit 60).
Expected: all kept (emoji count as one each; server rule `[...s].length` agrees).
Actual: silently cut to 45 and 30. The HTML `maxLength` counts UTF-16 units. Mixed text loses its last characters with no error. Same pattern on name and bio. Fix: drop `maxLength` and rely on the counter and inline error, or trim by code points in onChange.

### B2 — Host profile says "groups hosted" and counts upcoming events (severity: minor)
Steps: open /hosts/<Hana's id> signed out.
Expected: the number of events hosted (contract 18).
Actual: label "groups hosted"; `private.host_events` counts every published event, including future ones, so a new host shows "1 group hosted" before hosting anything. Suggest "events hosted" and `starts_at < now()`.

### B3 — "Approved: awaiting payment" heading wraps at 375 px (severity: minor, design)
The count "0" floats to the right of a two-line heading; the other groups keep the count next to the title. Shorter title ("Awaiting payment") fixes it.

## Scores (minimum)
Functionality 8/10 (9) · Product depth 8/10 (7) · Design 8/10 (7) · Code quality 8/10 (7)

Functionality sits at 8 only because of B1; fixing it lifts it to 9.

## Notes for the founder
The flow reads well on a phone: one loud thing per state (the poster, then "Pay ₹900"), kind decline and release lines, and the release dialog protects the host from releasing someone who paid. Fix B1 (and ideally B2) and this passes; no re-walk of the full flow is needed, only the profile edit page.

# QA round 2 — 5 Dec 2026
Result: PASS

| Bug | Result | Evidence (375 px, fresh seed) |
|---|---|---|
| B1 / criterion 21 | PASS | All emoji kept: 60 in the pitch, 50 in weekends, 20 in the name, 290 in the bio. Over the limit (pasted or typed), the field stops at 90 or 60 code points. The database refuses a 91-emoji pitch (`profiles_pitch_90`). Mixed emoji text saved exactly. |
| B2 | PASS | /hosts/<Hana's id> signed out says "events hosted 3": Hana has 3 past and 12 total published events. |
| B3 | PASS | "Approved: awaiting payment 0": the count follows the last word when the title wraps; all group headings line up. |

Criterion 21 now passes, so every criterion from 1 to 25 passes.

## Scores (minimum)
Functionality 9/10 (9) · Product depth 8/10 (7) · Design 8/10 (7) · Code quality 8/10 (7)
