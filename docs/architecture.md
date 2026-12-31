# huco — architecture v0.1

Source: the doc "huco — Architecture and implementation plan v0.1" (23 Nov 2026). When it changes, update this file.

## Shape

- One Next.js 14 app (App Router, TypeScript, Tailwind) on Vercel, Mumbai region. Member app (phone, installable) and host app (laptop) share the codebase.
- Supabase, Mumbai: Auth (Google and email sign-in link for the pilot, sent through a custom SMTP provider; WhatsApp sign-in after incorporation; no SMS OTP), Postgres with row-level security on every table, Realtime, Storage.
- Layers: route handlers and pages → domain services (`lib/services/`: events, requests, payments, checkin, waves, standing, notifications) → repositories (`lib/repos/`, Supabase implementation plus in-memory for tests). Extends the existing `lib/store/DataStore` pattern.
- The browser uses the user's session. The service-role key is used only by webhooks, the outbox worker, cron, and `/api/events` for signed-out analytics events.
- Outside services: WhatsApp Business and email (through `notification_outbox` only; no SMS, so no DLT registration). Later: Gmail for automatic payment confirmation (P1, via Google Pub/Sub push to `/api/webhooks/gmail`, Claude as fallback alert parser) and Razorpay Route (stage 2). Both sit behind a `PaymentProvider` interface so they change no screens.
- Installable app: web manifest + service worker; the entry pass is cached for offline use.
- Background jobs: Vercel Cron for event reminders, nudging hosts about payments waiting over 2 hours, and asking hosts after 24 hours whether to release an unconfirmed spot to the waitlist.

## Data model

| Table | Key columns | Who can read |
|---|---|---|
| profiles | user_id (= auth user), name, photo_path, hook, adult_confirmed_at, is_host (default false; service role only), show_shared_communities (default true) | Self; people who are in the same event; hosts of events you requested |
| member_contacts | user_id (PK, = auth user), phone, whatsapp_opt_in, updated_at | Owner only (read, insert, update); server reads with the service role to send. Hosts never see it |
| communities | id, slug, name, about, owner_id | Everyone |
| community_members | community_id, user_id, role (host, cohost, member) | Members of that community |
| events | id, community_id, title, starts_at, area, capacity, approval (host, auto), price_paise, one_liner, cover_path, status | Everyone once published |
| event_private | event_id, venue, address, host_upi_id | Members who are in (approved, and paid for paid events) and hosts |
| requests | event_id, user_id, status (requested, waitlisted, approved, in, declined, expired), approved_by (host, auto), approved_at; unique (event_id, user_id) | Member and hosts |
| payments | request_id, amount_paise, method (upi, razorpay), status (pending, paid), confirmed_by (host, auto), confirmed_at; amount unique among an event's pending payments | Member and hosts |

Later, with automatic confirmation (P1): `payment_alerts` (host_id, amount_paise, received_at, message_hash unique, payment_id; host only) and `inbox_connections` (host_id, provider, token in Supabase Vault, history_id, watch_expires_at; server only). Not created in the pilot.
| check_ins | event_id, user_id, checked_in_at, method (qr, host) | Member, hosts, approved attendees |
| waves | event_id, from_id, to_id; insert allowed only if both checked in and no block | Sender only |
| connections | user_a, user_b, first_event_id; created by trigger when waves match | The two people |
| messages, feedback | Host thank-yous; one-question answers | Member and hosts |
| notification_outbox | user_id, channel, template, payload, status, attempts, send_after | Server only |
| blocks, reports | Safety | Server only |
| analytics_events | Every meaningful action | Nobody reads through the app. Signed-in users may insert only rows with user_id = auth.uid(); signed-out events are written server-side |
| member_private (sprint 07) | user_id (PK), birth_date, discoverable (default true), details_skipped_at | Owner only. Not on `profiles`, because people in the same event and hosts read whole `profiles` rows |
| interests, prompts (sprint 07) | slug or text, sort, active | Everyone; written only by migrations |
| profile_interests, prompt_answers (sprint 07) | user_id, interest_id / prompt_id, answer | Whoever can see the profile (`can_see_profile`); owner writes |
| wishes, wish_dismissals (sprint 08) | from_id, to_id; user_id, other_id, event_id | Owner of the row only |

Views: `member_standing` (show-ups, streak, Regular per member per community, from check_ins) and `event_guests` (guest list for approved attendees and hosts, with shared communities, the tags on guest cards for communities both people belong to, unless `profiles.show_shared_communities` is false).

Database-enforced rules: one request per member per event; unique pending amounts per event; waves only between checked-in attendees; connections only when both waves exist; blocked people never see each other.

## Key flows

- **Join:** request → host approves (or auto) → free event: in; paid event: status approved, message "you're approved, pay to keep your spot" → host taps "Paid": in. Host nudged after 2 h; after 24 h asked to keep or release the spot (release → expired, next waitlisted person approved). Capacity counts in + approved.
- **Payment stage 1 (pilot):** unique amount (price + unused paise) → UPI link with member/event note, QR, or copy UPI ID → member pays the host directly → host's "Waiting for payment" list shows name and exact amount → host taps "Paid" → in, "you're in" message. No money or bank data touches huco.
- **Later (P1), automatic confirmation:** bank alert email → Gmail push → webhook reads only alert senders → bank parser, Claude fallback → match on unique amount → same "Paid" action as the host's tap. Store amount, time, hash only.
- **Why confirmation is receiver-side:** a web page that opens a UPI app gets no result back, and an app's on-device result can be faked. Proof comes only from where the money lands: the host now, the host's bank alerts later, a gateway webhook in stage 2.
- **Check-in:** server-signed QR (event, member, expiry) → host scanner page → verify → `check_ins` row → Realtime stamp on the member's pass.
- **Waves:** after the event, insert wave (database checks both checked in) → trigger creates connection when reciprocal → outbox notifies both.

## Repo cross-reference

| Part | Verdict |
|---|---|
| Next.js/Tailwind/Vercel setup, `docs/DEPLOYMENT.md` | Keep; add Invite tokens; Mumbai region |
| `lib/store/*` | Adapt into per-domain repositories; keep in-memory versions for tests |
| `lib/analytics.ts`, `lib/track-client.ts`, `/api/events` | Keep; new event names; real user ids |
| `supabase/schema.sql` | Replace with versioned migrations (keep analytics_events) |
| `lib/types.ts` | Adapt (drop social mode, activity, now-lines, age, emoji) |
| `ProfileForm`, `profileFormModel` | Adapt to name, photo, one interesting thing |
| `PersonCard` | Adapt into guest card and wave tile |
| `BottomNav`, `AppBar`, `Icon`, `TrackOnView` | Adapt (BottomNav → floating pill) |
| `middleware.ts` | Replace with Supabase session refresh and route guards |
| `admin-auth`, `/admin/[venue]`, admin APIs | Replace with `profiles.is_host` and the host app |
| `lib/seed.ts` | Adapt to pilot seed data |
| `matching`, `prioritize`, `derive`, `present`, `facilities` | Retire to `legacy/` (personas engine later) |
| `join/[venue]`, `space/[venue]`, `venues`, `qr-codes/`, ApproachSheet, SocialModePicker, ModeBadge, CafeBanner, FacilityBanner, VenueClock, AutoRefresh, ResetExperiment | Retire to `legacy/` |

Nothing is deleted without the founder's say-so; `legacy/` is excluded from the build.

## Hosts

A host is anyone with `profiles.is_host` true. Only the service role can set it (the founder flips it in the Supabase dashboard for pilot hosts; no self-serve). Community ownership stays in `community_members` (role host or cohost). A signed-in non-host visiting `/host` goes to `/host/apply`; the request form there is sprint 02.

## Security and privacy

Helper and trigger functions live in a `private` schema that the API does not expose, so none can be called as an RPC; RLS policies and views use them. Sign-in emails carry a `token_hash` link (templates in `supabase/templates/`, mirrored in the hosted dashboard), so a link asked for on a laptop works on a phone.


RLS on every table from the first migration; evaluator tests as stranger, member and host each sprint. When Gmail arrives (P1): tokens encrypted, read-only scope, webhook signature checked. Passes signed and expiring. Email never leaves the auth tables. Instagram, LinkedIn (and a phone, later) live only in `member_contacts`, readable by the owner, the server, and the hosts of events the member has requested (decided 5 Dec); a host's own Instagram is public only if they choose to show it. Rate limits on sign-in, requests, waves. DPDP: consent at sign-up (and separately for Gmail, when it arrives); data download and deletion; 18+.

## Revised plan for the first event on 12 Dec (decided 29–30 Nov)

The first live event is on 12 Dec: a paid group of 10–15 people in a café, hosted by an influencer who runs it herself in the host app. Sprint 00 and sprint 01 are done. Everything below is cut to what one real event needs.

**The real deadline is 7 Dec:** the host shares the link on 8 Dec, so hosting, joining and paying must work on production by 7 Dec. Check-in, waves and safety can land by 12 Dec.

| Dates | Work | Scope for 12 Dec |
| --- | --- | --- |
| 30 Nov – 1 Dec | 01 Sign-in and profile (done) | Google sign-in only, 18+, profile with photo, name, one interesting thing, phone; welcome email |
| 2 – 4 Dec | 02 Host experience | Create and edit an event, modelled on Luma and Partiful: cover photo plus up to 6 photos (Supabase Storage), title, date and time, venue name and address (address visible only to members who are in), description, what to expect, who it's for, price and UPI ID, capacity, approval on or off, one custom question for guests; poster preview as guests will see it; share link; host dashboard with requests (amount and UPI reference), going list, edit event; event list for members |
| 4 – 5 Dec | 03 Join and pay | Attendee pays the host's UPI from a link with a unique amount, pastes the 12-digit UPI reference and an optional screenshot, then asks to join (plus the host's question). Host sees amount and reference, checks her UPI app, approves (= in) or declines (she refunds by hand). You're in page with venue, time, what to expect and the guest list. Emails at each step |
| 5 – 6 Dec | Go live (founder setup) | Hosted Supabase (Mumbai), Google OAuth published to production (no logo yet), Vercel on huco.space, Google Workspace SMTP app password for hello@huco.space, CI passing; first production deploy on 6 Dec |
| 7 Dec | Host walkthrough | The host creates the real event on production; the founder and two friends do a full paid join on real phones |
| 8 Dec | Link goes out | Requests come in from 8 to 11 Dec |
| 8 – 10 Dec | 05 + 06 + 07 lite | Host checks people in by tapping names; reminder email the day before; mutual waves after the event; report, block, host removes a member; host sends an update email to everyone going |
| 11 Dec | Freeze | Nothing new after 6 pm; reminder email goes out |
| 12 Dec | First event | Waves open that night |

**Decisions (30 Nov):**

- Sign-in is Google only for the pilot. Email sign-in links and their templates are out of scope (keep the code path off, not deleted).
- Notification emails are sent from hello@huco.space through Google Workspace SMTP with an app password in `.env.local`: welcome, request received, new request (to the host), you're in (venue, time, what to expect), declined, reminder the day before, waves after the event, and the host's update to everyone going. Use the local mail catcher until production.
- For this paid event, the attendee pays first and pastes the proof; one host approval lets them in. This replaces approve-then-pay for now.
- Profiles are visible to each other only once both people are in the same event (changed 23 Dec for card fields, see below).

**Decisions (2 Dec):**

- No unique amounts: every guest pays the event's price. The database rule "unique pending amounts per event" is dropped. Proof is the UPI reference or a screenshot (either is enough); the host matches it against her UPI app.
- Nothing is reserved when a guest opens Pay, so nothing is held or expires; the request is created only when the guest sends it with proof.
- For a paid request, the host refunds by hand first, then declines; Decline asks her to confirm the refund.
- Emails come from "huco" with the host's name in the text; subjects and bodies are templates the founder can edit without a deploy.

**Decisions (5 Dec, from production testing and user feedback; sprint 05):**

- Approve first, then pay (replaces the 30 Nov pay-first order): request → host approves (holds a seat) → guest pays and gives proof → host confirms payment (= in). Free events: approve = in. Declining happens before any payment, so the refund-then-decline step is gone. Statuses: requested, approved_unpaid, payment_submitted, in, declined, released.
- The host releases an unpaid or unconfirmed seat by hand; no automatic timer or waitlist promotion in the pilot.
- Flat price stays (no unique amounts).
- Host profile page with a Verified badge (`profiles.is_host`, set only by huco).
- Member profile: one-line pitch (required, 90 characters) replaces "one interesting thing"; optional "Find me on weekends…"; Instagram handle and LinkedIn URL in `member_contacts`, at least one needed for a paid request.
- Contact-details rule, reworded with the founder: members never see each other's Instagram, LinkedIn, WhatsApp or phone. The host of an event a member has requested sees that member's Instagram and LinkedIn (to judge the request). A host may choose to show their own Instagram on their public host profile.

**Decisions (29 Dec, People; full list in `sprints/08-people-tab/contract.md`):** where these differ from 23 Dec, these win.
- Hosts mark who came, by hand (`check_ins`). It is the only source of show-ups and "Met at".
- Everyone who finished first run appears, with or without a birthday, interests or photo. Hosts appear with a "Host" tag. Made-up accounts never appear to real members.
- Ranking is three separate steps: who can appear, signals, ranker. Rankers are named and versioned, and the active one is chosen by a row in the database. v1: people you've been in the same room with, then shared interests.
- A host still sees the name of a guest who blocked them, for that event only.
- People has its own branch and ships only when it passes. It is not planned for the 2 Jan event.

**Decisions (23 Dec, People; sprints 07 and 08, `docs/people-prd.md`):**

- Every signed-in member can browse every other member's card in People, not only people from the same event. This replaces "Profiles are visible to each other only once both people are in the same event" (30 Nov) for card fields only: photo, first name, age, what they do, pitch, interests, bio, prompt, weekends, show-ups. Full `profiles` rows keep the old rule. "Show me in People" (`member_private.discoverable`, default on) switches it off.
- Never revealed by People: upcoming plans, venue, contacts, date of birth. Reads go through one function, `private.can_see_card()`.
- Date of birth is asked when the profile is made, 18+ is checked, and only the exact age is shown. It lives in `member_private`, not `profiles` as the plan first said.
- People without a photo still appear, with initials. A photo becomes mandatory later.
- Interests are a fixed list of 13 with no member suggestions. New interests and prompts are rows, not code.
- "Was there" means a request that is `in` for an event that has ended; no door check-in needed. Used for "Met at …" and People's show-ups. The mutual pop-up uses `in` for an event that hasn't started. Stamps on You still come from `check_ins`.
- "Would love to meet" is private. Nobody is ever told about a one-sided wish.
- Waves becomes People; sending waves waits.
- Past events are parked and being redesigned. The list from 8 Dec (PR 11) was already merged and live, and stays as it is.

**Moved after 12 Dec:** QR pass and scanner, home-screen install prompt, host thank-you and feedback, communities, host stats, waitlist automation, payment nudges, email sign-in links, WhatsApp messages.

**If behind on 8 Dec:** waves ship on 13 Dec and open the day after the event; check-in falls back to the founder marking names in the host page. The 8 Dec link date does not move.
