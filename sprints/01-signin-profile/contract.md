# Sprint 01 — Sign-in and profile with standing

Status: proposed (awaiting evaluator review; scope aligned with sprint 00 on 28 Nov 2026)

## What will be built

- The designed sign-in screen (Google or email sign-in link) on top of sprint 00's auth plumbing, with an 18+ confirmation at first sign-in. The profile asks for a phone number for WhatsApp messages (not verified), stored in sprint 00's `member_contacts`, never in `profiles`.
- A member profile: photo, first name, one interesting thing.
- Standing on the profile: show-up count, streaks per community and Regular badges, calculated from `check_ins` (empty until sprint 06; seeded data proves the display).
- No new tables: sprint 00 owns every table and its row-level security, the profile trigger and the session middleware.
- Carried over from sprint 00 Part B: hosted Mumbai project, Google sign-in on it, email from the `huco.space` sender, green GitHub CI run (B1–B4).

## Not in this sprint

Events, requests, payments, check-in flows, waves, host app. Standing reads seeded check-ins only.

## Acceptance criteria

1. Email sign-in: an address receives a sign-in link; the link signs in once and returns the person to where they started; an expired or used link shows a clear error and a way to get a new one.
2. Google sign-in works and returns the person to the page they started from.
3. First sign-in asks the person to confirm they are 18+; declining blocks access with a plain explanation.
4. A new member completes the profile in under a minute; name and one interesting thing are required, photo is optional but prompted.
5. A profile with no check-ins shows a welcoming empty state for standing, not zeros alone.
6. With seeded check-ins, the profile shows the correct show-up count, the correct streak per community (a missed event resets it), and a Regular badge after three show-ups in one community within 8 weeks.
7. Standing values are calculated from `check_ins`; changing seed data changes the display; no stored count can be edited from the client.
8. A member's phone number and email are never visible to other members, on any page or API response.
9. Every sign-in and profile completion writes a row to `analytics_events`.
10. All screens work at 390×844, have visible keyboard focus, and follow huco's design direction and both design skills.
