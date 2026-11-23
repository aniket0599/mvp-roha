# Sprint 01 — Sign-in and profile with standing

Status: proposed (awaiting evaluator review)

## What will be built

- Sign-in with Google or an email sign-in link (Supabase auth), with an 18+ confirmation at first sign-in. The profile asks for a phone number for WhatsApp messages (not verified).
- A member profile: photo, first name, one interesting thing.
- Standing on the profile: show-up count, streaks per community and Regular badges, calculated from `check_ins` (empty until sprint 06; seeded data proves the display).
- Supabase tables and row-level security for `users`/`profiles`, `check_ins` (read side only), `analytics_events`.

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
