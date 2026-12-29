# huco — MVP spec v0.4

Source: the PRD "huco — MVP PRD v0.1", updated 23 Nov 2026 and re-planned 30 Nov 2026 with the founder. When the PRD changes, update this file. People (sprints 07 and 08) was added on 23 Dec 2026 from `docs/people-prd.md`; its rules are in `docs/people-guardrails.md`.

## North star

huco engineers serendipity: it helps small, recurring communities turn strangers into people who keep showing up for each other.

- Vision: rich human connections, built offline. Status comes from showing up, not from likes or followers.
- Strategy, the host economy: Instagram let anyone create; huco lets anyone host.
- North-star metric: repeat connections, meaning pairs who met at a huco event and attend an event together again within 30 days, per 100 attendees.
- Guardrail: every event feels welcoming, measured as the share of first-timers who come back.

Personas and matching are the long-term engine, not in this MVP. The MVP logs verified data so they can be built later.

## Who it's for

- **Hosts** run events for 15–40 people at least twice a month, today on WhatsApp, Instagram, Google Forms and UPI.
- **Members** are 20–35 in Gurgaon. They lose the people they meet to an Instagram handle, and showing up leaves no trace.
- **Pilot:** 5–10 Gurgaon hosts in mixed formats.

## MVP metrics

| Metric | Target |
|---|---|
| Hosts who run 3+ events on huco | 5 hosts |
| Attendees checked in | 70% |
| Mutual waves per attendee per event | 1.5 |
| Members back within 30 days | 40% |
| First-timers back within 30 days | 30% |
| Repeat connections per 100 attendees | Baseline in weeks 1–2 |
| Hosts who'd be very disappointed to lose huco | 40% |

## Features

Mobile web app for the pilot; the host side is laid out for a laptop too. Re-planned 30 Nov 2026: what's P0 is what one real paid event on 12 Dec needs. Hosting, joining and paying work on production by 7 Dec; the rest by 12 Dec.

| Feature | For | Priority | What it does |
|---|---|---|---|
| Sign-in | Member, host | P0 | Google only, 18+. Email sign-in links are switched off for the pilot (the code path stays, unused). No phone number in the pilot (asked for when WhatsApp arrives). No SMS OTP; WhatsApp sign-in after incorporation |
| Profile with standing | Member | P0 | Photo, name, a one-line pitch (required, 90 characters), "Find me on weekends…" (optional, 60); show-up count, streak per community, Regular badge. Instagram handle and LinkedIn URL are private (`member_contacts`): only the member, huco and the host of an event they requested see them; at least one is needed to request a paid event (decided 5 Dec) |
| Richer profile (sprint 07) | Member | P0 | Birthday (required, 18+; only age is ever shown), what you do (optional, 60), interests from a fixed list of 13 (1–8), one optional prompt answer (120), a bio for every member (300). You shows "How people see you", completeness out of 5 (photo, pitch, bio, 3+ interests, a prompt) and a "Show me in People" switch. Members from before are asked once on next open; "Later" works once, and it's required before requesting an event (decided 23 Dec) |
| People (sprint 08) | Member | P0 | Replaces the empty Waves tab. Signed-in members browse everyone on huco who hasn't turned off "Show me in People" or been blocked (either way), one person at a time, full screen: photo or initials, first name, age, what they do, the reason (shared interests, "Met at …", and a "Host" tag for hosts) and show-ups, in an order set by a swappable ranking algorithm (29 Dec), then pitch, interests, bio, prompt and weekends. "Would love to meet" is private; a pop-up appears only when it's mutual and both are in the same upcoming event. Nobody is ever told about a one-sided wish. Report and Block. Logged-out visitors are sent to sign in; old Waves links redirect. Never shown: upcoming plans, venue, contacts, date of birth (decided 23 Dec) |
| Host profile and Verified badge | Member, host | P0 | Public page per host, linked from every event page and the waiting page: photo, name, pitch, bio (300 characters), Instagram if the host chooses to show it, events hosted and total show-ups. "Verified host" = `profiles.is_host` (set only by huco): "Verified by huco. We've met this host." (decided 5 Dec) |
| Host: create and edit an event | Host | P0 | Modelled on Luma and Partiful. Cover photo plus up to 6 photos (Supabase Storage), title, date and time, venue name and address (address visible only to members who are in), description, what to expect, who it's for, price and UPI ID, capacity, approval on or off, one custom question. Poster preview as guests will see it; share link |
| Host dashboard | Host | P0 | Guests grouped by status with counts: Requests, Approved: awaiting payment (hours since approval), Payment to check (reference and screenshot), In. Approve, decline, confirm payment, release seat; edit event |
| Event list | Member | P0 | Every upcoming huco event in Gurgaon, then past ones (most recent first, up to 12) as the same posters; a past event can't be requested (decided 8 Dec); filters later |
| Join and pay | Member, host | P0 | Approve first, then pay (decided 5 Dec): see "Payment for the pilot" below |
| You're in | Member | P0 | Venue, address, time and what to expect unlock; guest list of who's going |
| Notification emails | Everyone | P0 | From hello@huco.space (see below) |
| Check-in | Member, host | P0 (lite) | Host taps names at the door; QR pass later |
| After the event | Member | Parked | Waves and their 7-day window, until after 2 Jan (decided 23 Dec). People shows "Met at …" meanwhile |
| Safety | Everyone | P0 (lite) | Report, block, host removes a member |
| Host update to everyone going | Host | P0 (lite) | One email to everyone who is in |
| Home-screen install, QR entry pass | Member | After 12 Dec | The app is already installable (sprint 00); the prompt and the offline pass come after 11 Dec |
| Host thank-you with one feedback question | Host, member | After 12 Dec | |
| Waitlist, auto-approve when full | Member, host | After 12 Dec | Capacity is enforced; a waitlist comes later |
| Communities and host stats | Host | After 12 Dec | A host's events become a community; new vs returning |
| Payment nudges to hosts | Host | After 12 Dec | Reminders about requests waiting |
| WhatsApp messages | Everyone | P1 | After WhatsApp Business approval; email covers the pilot |
| Automatic payment confirmation | Host | P1 | huco reads the host's payment alerts; after the pilot starts |
| Payment, stage 2 | Member, host | P1 | Razorpay Route once the company is approved |
| One-to-one chat after a mutual wave | Member | P1 | Opens only when both waved |
| Event group chat | Member | P1 | Only if hosts ask |
| Season leaderboard | Member | P1 | After visible standing proves itself |
| Regulars-only events | Host | P1 | Needs regulars first |
| Filters by city, area, vibe | Member | P1 | When the list needs them |

Not in the MVP: see `docs/parking-lot.md`.

### Payment for the pilot, in detail

Decided 5 Dec 2026 from production testing (replaces the 30 Nov pay-first order). **Order: request → host approves (holds a seat) → guest pays by UPI and gives proof → host confirms the payment (= in).** No payment gateway; no money or bank data touches huco. Flat price, no unique amounts (2 Dec, reconfirmed 5 Dec).

| Status | Meaning | Who moves it next |
|---|---|---|
| requested | The guest asked and answered the host's question. Holds no seat | Host: approve or decline |
| approved_unpaid | Paid event, approved. Holds a seat | Guest: pay and give proof. Host: release the seat |
| payment_submitted | The guest gave a 12-digit UPI reference and/or a screenshot. Holds a seat | Host: confirm payment (= in) or release the seat |
| in | Confirmed. Venue, address and the guest list unlock | Nobody (check-in later) |
| declined | The host said no before any payment, so there is never a refund in this path | Nobody |
| released | The host released an approved seat | Nobody |

- Free events: approve goes straight to in (or auto-approve when approval is off).
- A request needs a free seat: seats are held by approved_unpaid, payment_submitted and in. The host can't approve past capacity.
- Paid requests need the guest's Instagram handle or LinkedIn URL (at least one), which only the host of that event sees.
- Approved guests see "Pay within 24 hours or the host may release your seat." There is no automatic timer: the host releases by hand (the dashboard shows hours since approval).
- The reference and screenshot are the guest's claim, not proof: the host checks their own UPI app before confirming.
- Risk to test: some UPI apps decline links that pay a personal UPI ID with a preset amount; the copy-UPI-ID fallback covers it. A UPI ID on a credit card can't receive money (5 Dec).
- Later (P1), automatic confirmation from the host's bank alerts, and Razorpay Route in stage 2.

### Notification emails

Sent from hello@huco.space through Google Workspace SMTP (app password in `.env.local`, never committed). Until 6 Dec they go to the local mail catcher. Every email goes through `notification_outbox`. The sender name is "huco"; the host's name is in the text ("Hana approved your request"). Subjects and bodies are templates with placeholders, editable by the founder without a deploy (decided 2 Dec).

| Email | To | When |
|---|---|---|
| Welcome | Member | First sign-in |
| Request received | Member | They send a request |
| New request | Host | A member sends a request |
| Approved: pay to lock your seat | Member | The host approves a paid request |
| Payment submitted | Host | The guest gives payment proof |
| You're in | Member | Free event approved, or payment confirmed: venue, address, time, what to expect |
| Declined | Member | The host declines (kind; no payment was made) |
| Seat released | Member | The host releases an approved seat |
| Reminder | Member | The day before the event |
| Waves | Member | After the event: wave at the people you met (parked until after 2 Jan) |
| Update from the host | Everyone going | The host sends an update |

## Flows

**Member:** open the share link or the event list → sign in with Google → pick an event → answer the host's question (paid: add Instagram or LinkedIn) → request → email "request received"; the page says "Waiting for <host>" with Meet your host and What to expect → host approves → (paid) email "approved: pay to lock your seat" → pay the price by UPI, paste the reference or add a screenshot → host confirms → email "you're in" with venue, address, time and what to expect; the guest list opens → reminder the day before → host taps them in at the door (show-ups and streak go up) → after the event, wave at checked-in attendees; mutual if both wave (parked until after 2 Jan).

**Host:** sign in with Google (the founder turns on `is_host`) → create the event (cover and photos, details, venue and address, price and UPI ID, capacity, approval on or off, one question) → check the poster preview → share the link → see requests with answers, profile and social links → approve or decline → (paid) check each payment in their UPI app and confirm it, or release a seat that isn't paid → send an update to everyone going → tap people in at the door → see who came.

## Standing v0

Visible on every profile from day one. Earned only from verified check-ins.

- Show-ups: total events checked into.
- Streak: consecutive events attended in one community; resets on a miss.
- Regular: three show-ups in one community within 8 weeks. Shown on profile and that community's guest list.
- No points and no leaderboard in v1.
- Requesting, paying and not coming: nothing shown publicly; the host sees reliability.
- Regulars get first claim on capped events.
- One count everywhere (29 Dec, replaces the 23 Dec exception): a show-up is an event where the host marked that you came. The host does this by hand on the event's manage page. People shows it from the next day.
- Calculated from `check_ins`, never stored as an editable number.

## Data model

| Table | Holds |
|---|---|
| users, profiles | Identity, photo, one-line pitch (`hook`), weekends line, what you do, bio and "show my Instagram" |
| member_private | Private, owner only: date of birth (others only ever get an age), "Show me in People", when "Later" was used |
| interests, profile_interests | The fixed list of 13 and who picked what (1–8) |
| prompts, prompt_answers | Short prompts and one optional answer |
| wishes, wish_dismissals (sprint 08) | "Would love to meet", readable only by the sender; dismissed mutual pop-ups |
| member_contacts | Private: Instagram handle, LinkedIn URL (phone later); owner, huco and hosts of events they requested |
| communities | Created from a host's events; name, about, host |
| events | Cover and up to 6 photos, title, date and time, venue name, description, what to expect, who it's for, capacity, approval on or off, price (0 = free), one custom question; address and host UPI ID kept private until you're in |
| requests | Member, event, answer to the host's question, status (requested, approved_unpaid, payment_submitted, in, declined, released), approved by (host or auto), approved at |
| payments | Request, amount (the event's price), UPI reference (12 digits) and/or screenshot from the member, sent after approval; status (pending, paid), confirmed by (host; later, automatic) |
| check_ins | Member, event, time, method (host tap for the pilot; QR later) |
| waves | From, to, event; mutual when both exist |
| messages | Host updates to everyone going; thank-yous and feedback answers later |
| notification_outbox | Every email, sent from hello@huco.space |
| blocks, reports | Safety records |
| analytics_events | Every meaningful tap and view |

## Pilot timeline

Source of truth: "Revised plan for the first event on 12 Dec" in `docs/architecture.md` (decided 29–30 Nov). The first live event is on 12 Dec: a paid group of 10–15 people in a café, run by its host in the host app.

- 30 Nov–1 Dec: sprint 01, sign-in (Google) and profile (done).
- 2–4 Dec: sprint 02, host experience, and the event list for members.
- 4–5 Dec: sprint 03, join and pay; you're in; guest list; emails at each step (including the welcome email).
- 5–7 Dec: sprint 05, approve first then pay, host profile with Verified badge, richer member profile (decided 5 Dec from production testing).
- 5–6 Dec: go live. The founder sets up hosted Supabase (Mumbai), Google OAuth for production, Vercel on huco.space and the Workspace SMTP app password; CI passing; first production deploy on 6 Dec.
- 7 Dec: host walkthrough. The host creates the real event on production; the founder and two friends do a full paid join on real phones. **Hosting, joining and paying must work on production by today.**
- 8 Dec: the link goes out; requests come in from 8 to 11 Dec.
- 8–10 Dec: check-in by tapping names, reminder email, mutual waves, report, block, remove member, host update email (lite versions of 05–07).
- 11 Dec: freeze at 6 pm; the reminder email goes out.
- 12 Dec: first event; waves open that night.
- If behind on 8 Dec: waves ship on 13 Dec and open the day after the event; check-in falls back to the founder marking names in the host page. The 8 Dec link date does not move.
- 24–31 Dec: People, sprints 07 and 08, live before the baking workshop on Sat 2 Jan 2027; freeze Thu 31 Dec, 6 pm IST. Changed 29 Dec: 07 ships after the founder's phone check and the member email; People ships only when it passes, and is not planned for the 2 Jan event.
- After 12 Dec: the 8-week pilot season with 5–10 hosts; go-or-change decision at its end, including native apps.
