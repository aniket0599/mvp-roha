# Sprint 08: people-tab (contract draft)

Draft, 23 Dec 2026. Requires sprint 07 passed. Scope: slice 2 of `docs/people-prd.md`. Deadline: passing on a preview by **Tue 29 Dec**, Aniket's review that evening.

Design reference: `design/people/3-people-swipe.html` and `design/people/4-people-profile-details.html` (open in a browser at 390 px). These replace the older card-list design; there is no "People you've met" row.

## The screen
- **One person fills the screen.** Their photo covers the whole phone (or a large initials avatar on a colour block when there's no photo), with a dark scrim at the bottom only.
- Over the photo, at the bottom: first name and age in huge condensed type, then profession, then **a row of flat tiles** (no rotation). The first tile is the reason (Mint for shared interests, "You both love Baking"; Sun when you've met, "Met at Lunch with Imposters"). The second is their show-ups ("2 show-ups"). The row scrolls sideways if it overflows.
- **Swipe left and right** (horizontal scroll-snap) moves between people. Small page dots sit at the top.
- **Scroll up** on a person reveals the details: pitch, interests as chips (shared ones in Mint), bio, prompt answer, "Find me on weekends", then the action button and a ⋯ button (Report, Block).
- **Action:** "Would love to meet" (toggles, private). Pressed state: Mint, "Would love to meet ✓".
- **The mutual moment:** when two people both tapped "Would love to meet" and are both `in` the same upcoming event, each sees a Mint pop-up at the top: "You and Riya would love to meet. You're both going Saturday." It can be dismissed and is never shown again for that pair and event. Nobody is ever told about a one-sided wish.
- The floating nav has Events, People and You. People replaces Waves.
- Keyboard and screen readers: left and right buttons (or arrow keys) move between people, each person is a labelled region, and the pop-up is `role=status`. Respect reduced motion.

## In scope
- `private.can_see_card`, `people_card_rows()`, `rank_people()` (v1 rules, including people you've met, with a `met_at` reason)
- `wishes` table and the "Would love to meet" toggle
- `my_mutual_moments()`, the server-side mutual wish + both `in` the same upcoming event, returning only the other person's first name and the event's day; plus a dismissal table
- Report and Block from ⋯ (own-row insert policies)
- People route replaces Waves (`/waves` redirects to `/people`, 308)
- `lib/services/people` ranker interface with `rankerVersion`
- Analytics: `people_opened`, `card_viewed`, `card_reason_shown`, `wish_added`, `wish_removed`, `mutual_moment_seen`, `report_submitted`, `block_added`

## Out of scope
Waves sending, the 7-day wave window, past events with faces (parked), notes, emails, cached feed.

## Criteria
| # | Criterion | How the evaluator checks | Minimum |
| --- | --- | --- | --- |
| 1 | Every signed-in member sees every other discoverable, unblocked member, including people without a photo (initials) | Playwright with 3 accounts, one without a photo | Pass |
| 2 | Only allowed fields leave the database: no birthday, phone, Instagram, LinkedIn, venue or upcoming events in any People response | Read every People RPC response as JSON | Pass |
| 3 | Reason tile shows shared interests or "Met at …"; every 5th person is "Someone outside your usual"; order is stable within a day | Unit tests + Playwright | Pass |
| 4 | Swiping moves between people; scrolling up shows details; it works by touch, with buttons and with the keyboard | Playwright (touch emulation + keyboard) | Pass |
| 5 | "Would love to meet" toggles and persists; the other person can't read the wish by any query | Playwright + DB test as the recipient | Pass |
| 6 | The mutual pop-up appears only when both wished and both are `in` the same upcoming event; never for a one-sided wish, a `requested` status or a past event; dismissal sticks | DB tests + Playwright with 2 accounts | Pass |
| 7 | Block hides both people from each other's People, cards, guest lists and mutual moments | Playwright both sides + DB test | Pass |
| 8 | Report saves a row with a reason; the reporter gets a confirmation; nothing tells the reported person | Playwright + DB check | Pass |
| 9 | "Show me in People" off removes the person from every other feed on next load | Playwright | Pass |
| 10 | Logged-out People goes to sign-in and back; `/waves` redirects to `/people` | Playwright | Pass |
| 11 | `rank_people` first page < 300 ms with 2,000 seeded profiles | Timed query locally | Pass |
| 12 | Matches the design references and the Invite direction at 375 px; accessible (labels, contrast, focus, 44 px targets) | Screenshots next to the references + axe | Design ≥ 8/10, 0 serious axe issues |
| 13 | No regressions | Full test suite | All pass |

## Evaluator scoring
Product depth ≥ 7, functionality ≥ 8, design ≥ 8, code quality ≥ 7. Any criterion failing means the sprint fails.

## Deliverables
Migrations, service and repo, screens, tests (RLS tests named after the PRD's privacy rows), and `qa.md` with 375 px screenshots: a person with a photo, a person without one, the tiles (shared interest, met, outside your usual), scrolled-up details, wish on and off, the mutual pop-up, the ⋯ menu, the report sheet, the block confirmation, and the logged-out redirect.
