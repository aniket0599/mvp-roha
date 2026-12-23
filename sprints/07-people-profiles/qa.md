# QA round 2 — 23 Dec 2026 (final)
Result: PASS (23 of 23)

Tested at http://localhost:3000 on a freshly reset local database. "Own" means a probe written for this round and since removed. Runs: 443 database checks and 65 unit and browser tests pass; typecheck and lint are clean.

## Fixes
| Bug | Result | Evidence |
| --- | --- | --- |
| B1 name over the initial | Fixed | Own: 20 px or more between initial and name for "Vaishnavi Raghunathan", 40 W's, emoji and a short name, at 375 px, 320 px and doubled text |
| B2 prompt answer lost | Fixed | Own: looking at the other prompt, or typing only spaces there, keeps the answer. Typing a real answer replaces it. Clearing the answer removes it, even with the other prompt then on screen |
| B3 empty value in the list | Fixed | Own: `[null]`, `[]`, `null` and `['']` are refused, with nothing saved or logged |
| B4 limit reveals others | Fixed | Own: the same refusal whether the other person has 8 interests, already has that one, has none, or doesn't exist. Your own ninth is still refused, and swapping one at 8 works |
| B5 birthday hint and error | Fixed | Own: both sit under Birthday at 375 and 320 px, and are still announced with the field |

## Criteria
| # | Result | Evidence this round |
| --- | --- | --- |
| 4 | Pass | A host's writes to another member's interests, answer and `member_private`, and to both lists, are refused or change nothing |
| 9 | Pass | axe found nothing on About you (empty, error), step 3, You (full, no photo), the gate and Edit. No target under 44 px on About you and You. Name contrast over a plain white photo: 6.9:1 on one line, 4.2:1 on two, 3.1:1 on three (large text needs 3:1) |
| 12 | Pass | The B2 cases above, plus the suite |
| 13 | Pass | Under 18 and removal refused by the database on edit, plus the suite |
| 14 | Pass | One `profile_completed` and one welcome email per member; one `interest_selected` per new interest; none after a refused save |
| 21 | Pass | Full, no photo and no age; empty fields leave nothing |
| 22 | Pass | No overlap and no sideways scroll at 375 px, 320 px or doubled text |
| 1–3, 5–8, 11, 15–20, 23 | Pass | Full suite again; round 1 evidence stands |
| 10 | Pass | The first migration was edited, so I ran both files down and up again with data: older rows identical, saving works without default grants |

## Bugs
None open.

## Scores (minimum)
Functionality 9/10 (9) · Product depth 8/10 (7) · Design 8/10 (8) · Code quality 8/10 (7)

## Notes for the founder
- Check on your phone: the birthday field first, then photo upload. iPhone and Safari, the hosted preview and real Google sign-in are still untested.
- The birthday hint now says "Kept private." The date is private, but your age shows on your card. Say if you want that spelled out.
- Members need an email about the privacy change before release (`release.md`, step 1).

The screenshots listed under round 1 were all retaken this round.

---

# QA round 1 — 23 Dec 2026
Result: FAIL (criterion 22 only; 22 of 23 pass)

Tested at http://localhost:3000 on the local database, compared with origin/main. "Own" means a probe written for this review and since removed. "Suite" means the generator's test, which I read and ran in the running app.

Runs: 441 database checks, 14 unit tests and all 51 browser tests pass; typecheck and lint are clean.

## Criteria
| # | Criterion | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Birthday required, 18+ | Pass | Suite: empty, 31 Feb, future, 1900, 17 years, 18 tomorrow. Own: database refuses the same dates, and a refused `save_profile` left name and pitch unchanged |
| 2 | Birthday and age stay private | Pass | Own: as Ravi (same event), Hana (host), Sam (stranger) and signed out, no birthday in about 440 page responses. Each account reads only its own `member_private` row. No view or function returns another person's birthday or age. Server log output was not inspected |
| 3 | 13 interests, 1 to 8 | Pass | Suite: order, 0 refused, ninth tap. Own: unknown, inactive and 9th refused, also when two are added at once. See B3 |
| 4 | Can't write for someone else | Pass | Own: Hana's inserts, updates and deletes on Maya's rows, and on both lists, are refused or change 0 rows |
| 5 | Completeness and links | Pass | Suite: 1/5 to 5/5, focus on each field, 2 interests don't count. Own: `/you/edit#bio` focuses the field in view |
| 6 | Show me in People | Pass | Suite: default on, Space key, reload, failed save goes back. Own: switched off, reloaded, still off |
| 7 | The gate | Pass | Suite: three entry points, second browser, required on Request, both direct calls refused. Own: "Later" offline shows an error and stays; birthday without interests is refused |
| 8 | Nothing earlier breaks | Pass | Suite: all old tests. Own: a member without a birthday went approved → paid → in through "Later" and saw the venue. A host without a birthday opened `/host` and the new event page with no gate. Events list and host page code unchanged; `EventPage.tsx` changed only for the Request link. Real Google sign-in not tested |
| 9 | Design and accessibility | Pass | Own: axe found nothing on any new state. No target under 44 px. Tab order is logical with a 3 px outline on You and Edit. Compared with both references at 390 px |
| 10 | Migration and release | Pass | Own: both down steps, then up again, with 55 profiles, 29 requests and 11 payments. Older data identical. Default grants removed first: a signed-in save still works. Between the two files, a member without a birthday can still request. `release.md` covers the order and previews |
| 11 | What you do, bio | Pass | Suite: save and clear. Own: 61, 301 and blank refused by the database; Sam and signed-out visitors read no profile rows |
| 12 | Prompt | Pass | Suite: replace and clear. Own: inactive, 121 characters, blank and a second answer refused. See B2 |
| 13 | 18+ never disagrees | Pass | Suite: refused on a later edit. Own: the database refuses under 18 on edit, and refuses removal |
| 14 | Analytics | Pass | Own: four saves at once gave one `profile_completed`, one row per interest, ids only, one welcome email in total. See B3 |
| 15 | `/privacy` | Pass | Read against 2, 11 and 16; it matches what each account can read |
| 16 | `discoverable` and "Later" private | Pass | Own: 0 rows for a host, same-event, stranger and blocked account; signed out has no grant on the table |
| 17 | Who reads interests and prompt | Pass | Own: yes for Ravi and Hana; none for Sam, signed out, or either side of the Ben and Maya block. See B4 |
| 18 | India's date and leap days | Pass | Own: 29 Feb 2008 is 17 on 28 Feb 2026 and 18 on 1 Mar; 19:00 UTC counts as the next day in India; 0 mismatches over about 110 years of dates. Suite: 18 today allowed, 18 tomorrow refused |
| 19 | Three steps | Pass | Suite: Back, refresh, event link. Own: a birthday refused by the server on step 3 reopened step 2 with the field focused, then finished at the event |
| 20 | All or nothing | Pass | Own: 2.5 s slow save with a double tap and Enter sent one request and showed "Saving…"; offline kept the text and a retry worked; signed out on step 3 goes to sign-in |
| 21 | Card contents | Pass | Own: full, no photo and "Later" accounts; no stray comma or gap |
| 22 | Long and larger text | **Fail** | No sideways scroll or clipping at 375, 320 or doubled text. But a long name overlaps the big initial on a card without a photo: B1 |
| 23 | Edit and signed-out access | Pass | Suite: filled in, signed-out redirects. Own: a member who used "Later" is asked for birthday and interest on Edit; an outside `next` link is ignored |

## Bugs
### B1 — A long name runs over the big initial on cards without a photo (severity: minor, fails criterion 22)
Steps: 1. Use an account with no photo. 2. Set the name to 40 W's, or "Vaishnavi Raghunathan". 3. Open You at 375 px.
Expected: nothing overlaps.
Actual: the name is printed across the initial. Two-line names touch it; at 40 letters four lines cover it. Still readable (3.3:1 at worst, 5.1:1 or better for the two realistic names), but it looks like a mistake, and People will reuse this card.
Where: `src/components/profile/PersonCard.tsx`. The long-text test checks clipping, not overlap, so add that.

### B2 — Looking at the other prompt and saving deletes your saved answer (severity: minor)
Steps: 1. Save an answer to "My third place growing up was…". 2. On Edit, tap "Ask me about…" and leave it blank. 3. Save changes.
Expected: the saved answer stays, or the form warns.
Actual: the answer is deleted without a word and completeness drops.

### B3 — A direct `save_details` call with an empty value in the list saves with no interests (severity: minor)
Steps: 1. Signed in as an older member, call `save_details` with `p_interests: [null]`.
Expected: refused, as with an empty list.
Actual: accepted. The birthday is saved with 0 interests and `profile_completed` is logged. Requests are still refused, and the app never sends this.

### B4 — The 8-interest limit answers questions about other people (severity: minor)
Steps: 1. As a member, insert an interest with someone else's user id.
Expected: the same refusal every time.
Actual: "pick up to 8 interests" if they have 8, a permission error if not. It reveals only that, and needs their user id. `private.guard_interest_count` runs before the ownership check.

### B5 — Birthday hint and error appear under "What you do" when the fields stack (severity: minor)
Steps: 1. Open About you at 320 px, or with doubled text. 2. Enter an under-18 birthday and tap Next or Save.
Expected: the message sits under Birthday.
Actual: "huco is for people 18 and over…" and "Nobody else sees the date." sit under "What you do". Focus and screen readers still point to Birthday.

## Scores (minimum)
Functionality 8/10 (9) · Product depth 8/10 (7) · Design 8/10 (8) · Code quality 8/10 (7)

Functionality is below its minimum because a criterion fails.

## Screenshots (375 px)
Mine, in `sprints/07-people-profiles/screens/`. In full-page shots the floating nav appears mid-page; that comes from the capture.

| Screen | File | Reference |
| --- | --- | --- |
| First run, step 1 | `1-step-one.png` | |
| About you: empty, error, filled | `2-about-you-empty.png`, `3-about-you-error.png`, `4-about-you-filled.png` | `design/people/1-profile-setup.html` |
| First run, step 3 | `5-step-three.png` | |
| You card, full (5/5) | `6-you-full.png` | `design/people/2-you-how-people-see-you.html` |
| You card, no photo, and completeness | `7-you-no-photo.png` | same |
| The gate | `8-gate.png` | `design/people/1-profile-setup.html` |
| Show me in People, off | `9-switch-off.png` | |
| You card after "Later", no age | `10-you-no-age.png` | |

## Notes for the founder
- The screens match your references closely. The differences help: ticks on chosen interests, visible chips on the card, and "Product designer" now fits.
- Not tested: a real iPhone or Safari (only Chromium is installed here), the hosted preview and real Google sign-in. On your phone, check the birthday field first.
- Members need an email about the privacy change before release (`release.md`, step 1). That one is yours to send or approve.
