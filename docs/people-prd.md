# huco People: PRD (sprints 07–08)

Version 23 Dec 2026 (revised: full-screen People, past events parked). Source of truth for design decisions: the Claude Doc "huco People: architecture and design" (https://claude.ai/artifact/FcHUA2ximaqTJeHQiwk23Q). This PRD turns it into buildable scope for Claude Code.

## 1. Problem
Today a member can only see someone once both are "in" the same event, and the Waves tab is an empty placeholder. huco's promise is people, but the app hides them. New visitors can't see who comes to huco tables, and attendees have no way to keep the people they met.

## 2. Goals and the north star
North-star metric (CLAUDE.md): **repeat connections**, meaning pairs who met at a huco event and attend an event together again within 30 days, per 100 attendees.

People serves it in three ways:
1. **Curiosity before the first table:** signed-in members can browse real people, so joining feels less like walking in alone.
2. **Keeping the people you met:** waves after an event, between people who were both "in".
3. **Engineered crossings:** "Would love to meet" is private; it only shows when it's mutual and both are going to the same event.

Deadline: slices 1–2 live in production before the baking workshop on **Sat 2 Jan 2027** (and a possible house-party potluck the same day). App freeze: **Thu 31 Dec, 6 pm IST.**

## 3. Users
| User | Need |
| --- | --- |
| New signed-in member | See who's on huco, feel safe joining a table alone |
| Attendee after an event | Find the people from that table and wave |
| Host | Show past tables with real faces; guests who come back |
| Aniket (admin, reviewing from Sri Lanka) | Ship safely, review each slice on a real phone |

## 4. Scope by slice
| Slice | Sprint | Priority | Ships by |
| --- | --- | --- | --- |
| 1. Richer profile, You tab "how people see you", completeness | 07-people-profiles | P0 | Sat 26 Dec |
| 2. People tab v1 (replaces Waves): full-screen people, swipe, v1 ranker with reason tiles, Would love to meet, mutual pop-up, Report and Block | 08-people-tab | P0 | Tue 29 Dec |
| Parked: past events redesign and "People who came" | later | being redesigned | after 2 Jan |
| Parked: note to the table, notes from the table, waves window, moments, emails | later | P1 | after 2 Jan |
| Grand Prix team pairing | later | P2 | before the Grand Prix |

Sprint numbers start at 07 because `sprint/06-past-events` already exists in the repo. That branch is parked as it is: don't merge, extend or delete it.

## 5. Decisions that shape the build (23 Dec)
- Cards **without a photo still appear** in People, with an initials avatar. A photo becomes mandatory later.
- **Exact age is shown.** Date of birth is asked at profile creation; 18+ check; the date itself is never shown.
- The **note to the table is optional.**
- **"Was there" = request status `in`** for an event that has ended. No door check-in needed. The "Met at …" reason and the mutual pop-up use this. QR check-in comes later.
- **Interests are a fixed list**, picked at profile creation, no member suggestions: Therapy, Mindfulness, Active, Sports, Running, Padel, Pickleball, Movies, TV shows, Cooking, Baking, Formula 1, Go-karting.
- People shows **everyone signed in**, not opt-in. A "Show me in People" setting (`discoverable`, default on) is the safety valve.
- Logged-out visitors see Events and You (sign in) only; People needs sign-in.

## 6. User stories and acceptance criteria

### Slice 1: richer profile (sprint 07)
- **As a new member, I set my date of birth, profession and interests when I create my profile.**
  - DOB is required; under-18 is refused with a kind message; the existing adult confirmation stays consistent.
  - Profession: optional, up to 60 characters.
  - Interests: pick at least 1, up to 8, from the fixed list only. No free text.
  - One prompt answer, optional, from active prompts (seed: "My third place growing up was…", "Ask me about…"), up to 120 characters.
- **As a member, I see my card exactly as others see it** on You ("This is how people see you").
- **As a member, I see what's missing** in a completeness meter: photo, pitch, bio, 3+ interests, a prompt. Each missing item links to the field.
- **As a member, I can turn off "Show me in People".**
- Existing members are asked for DOB and interests on next open (a soft gate that can be skipped once, then required before requesting an event).

### Slice 2: People tab v1 (sprint 08)
- **As a signed-in member, I browse everyone on huco one person at a time, full screen.** Swipe left and right for the next person; scroll up for their details. See `sprints/08-people-tab/contract.md` for the screen.
  - Over the photo: first name, age, profession, then flat tiles: the reason ("You both love Baking", "Met at Lunch with Imposters", "Someone outside your usual" on every 5th person) and show-ups.
  - Details: pitch, interests as chips with shared ones highlighted, bio, prompt answer, "Find me on weekends".
  - Never shown: upcoming plans, venue, phone, Instagram, LinkedIn, date of birth.
- **As a member, I can tap "Would love to meet."** It's private and toggles. Nobody is told about a one-sided wish.
- **When it's mutual and we're both going to the same event,** we each see a pop-up: "You and Riya would love to meet. You're both going Saturday."
- **As a member, I can report or block** from ⋯. Blocked people disappear from each other's People, cards, guest lists and pop-ups.
- The `waves` route becomes `people`; old links redirect. Logged-out visitors who open People are sent to sign in.

### Parked until after 2 Jan
Past events with faces ("People who came", past tables on a person) are being redesigned. Notes, the 7-day wave window, moments and emails follow later. Add them to `docs/parking-lot.md`.

## 7. Visibility and privacy rules
| Data | Logged out | Signed-in member | People "in" the same event | Host of an event you requested |
| --- | --- | --- | --- | --- |
| Card fields (photo, first name, age, profession, pitch, interests, bio, prompt, weekends, show-ups) | No | Yes (if discoverable, not blocked) | Yes | Yes |
| Upcoming plans of a person | No | No | Only the mutual pop-up, only when both wished | Their own event's guests |
| Date of birth | No | No (age only) | No (age only) | No (age only) |
| Phone, Instagram, LinkedIn | No | No | No | Instagram/LinkedIn for vetting only (unchanged) |
| Venue address | No | No | Yes (unchanged) | Yes |
| Wishes | No | Only your own | Only your own | No |

## 8. Metrics and events to log
Log into `analytics_events` (insert-only, own user) from the first release:
`profile_completed`, `interest_selected`, `people_opened`, `card_viewed`, `card_reason_shown`, `wish_added`, `wish_removed`, `mutual_moment_seen`, `report_submitted`, `block_added`, and later `wave_sent`, `note_posted`.

Watch after 2 Jan: profile completion rate, share of members who open People, wishes per active member, waves within 7 days of each event, and the north-star repeat connections.

## 9. Out of scope (goes to docs/parking-lot.md)
Past events redesign and People who came, notes, waves window, moments and emails, cached feed (v2), embeddings and AI ranking, chat or DMs, QR door check-in, mandatory photos, member-suggested interests, Grand Prix team pairing (until its own sprint), App Store build.

## 10. Risks
| Risk | Mitigation |
| --- | --- |
| Someone uses People to find and follow a person to events | Upcoming plans never shown; host approves every request; block hides both ways |
| Thin profiles make People look empty | Completeness meter, soft gate before requesting an event, nudge email on 1 Jan |
| Not enough time before 2 Jan | Slices are independent; if 08 slips, ship 07 on 31 Dec and 08 on 3 Jan |
| Privacy bug from UI-only checks | Every rule enforced in RLS / security-definer functions, with tests |
| Review delays (Aniket abroad) | Fixed review checkpoints; Claude Code sends 375 px screenshots of every screen |
