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


RLS on every table from the first migration; evaluator tests as stranger, member and host each sprint. When Gmail arrives (P1): tokens encrypted, read-only scope, webhook signature checked. Passes signed and expiring. Email never leaves the auth tables; the phone number lives only in `member_contacts`, readable by its owner and the server. Rate limits on sign-in, requests, waves. DPDP: consent at sign-up (and separately for Gmail, when it arrives); data download and deletion; 18+.
