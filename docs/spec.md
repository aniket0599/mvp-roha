# huco — MVP spec v0.3

Source: the PRD "huco — MVP PRD v0.1", updated 23 Nov 2026 and re-planned 30 Nov 2026 with the founder. When the PRD changes, update this file.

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

Mobile web app for the pilot; the host side is laid out for a laptop too. Re-planned 30 Nov 2026: what's P0 is what must work by the freeze on 11 Dec, 6 pm.

| Feature | For | Priority | What it does |
|---|---|---|---|
| Sign-in | Member, host | P0 | Google only, 18+. Email sign-in links are switched off for the pilot (the code path stays, unused). No phone number in the pilot (asked for when WhatsApp arrives). No SMS OTP; WhatsApp sign-in after incorporation |
| Profile with standing | Member | P0 | Photo, name, one interesting thing; show-up count, streak per community, Regular badge |
| Host: create and edit an event | Host | P0 | Modelled on Luma and Partiful. Cover photo plus up to 6 photos (Supabase Storage), title, date and time, venue name and address (address visible only to members who are in), description, what to expect, who it's for, price and UPI ID, capacity, approval on or off, one custom question. Poster preview as guests will see it; share link |
| Host dashboard | Host | P0 | Requests with amount and UPI reference, approve (= in) or decline; going list; edit event |
| Event list | Member | P0 | Every upcoming huco event in Gurgaon; filters later |
| Join and pay | Member, host | P0 | Pay first, then request: see "Payment for the pilot" below |
| You're in | Member | P0 | Venue, address, time and what to expect unlock; guest list of who's going |
| Notification emails | Everyone | P0 | From hello@huco.space (see below) |
| Check-in | Member, host | P0 (lite) | Host taps names at the door; QR pass later |
| After the event | Member | P0 (lite) | Mutual waves among checked-in attendees |
| Safety | Everyone | P0 (lite) | Report, block, host removes a member |
| Host update to everyone going | Host | P0 (lite) | One email to everyone who is in |
| Home-screen install, QR entry pass | Member | After freeze | The app is already installable (sprint 00); the prompt and the offline pass come after 11 Dec |
| Host thank-you with one feedback question | Host, member | After freeze | |
| Waitlist, auto-approve when full | Member, host | After freeze | Capacity is enforced; a waitlist comes later |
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

Decided 30 Nov 2026 (replaces the 23 Nov order "request → approved → pay → in"). **Order: pay → request with proof → host approves (= you're in) or declines (host refunds by hand).** No payment gateway; no money or bank data touches huco.

- On a paid event, the member taps pay: a UPI link to the host's UPI ID with a unique amount (price plus unused paise, for example ₹800.17) and a note naming the member and event. On desktop, a QR; everywhere, "copy UPI ID and amount" as a fallback.
- After paying, the member pastes the 12-digit UPI reference (UTR), optionally adds a screenshot, answers the host's custom question if there is one, and sends the request.
- The host's dashboard shows each request with the exact amount and the reference. The host checks their UPI app and approves (the member is in) or declines (the host refunds by hand; huco shows the amount to refund).
- The reference and screenshot are the member's claim, not proof: the host confirms against their own UPI app before approving. Unique amounts make that a glance.
- Free events skip the payment step: request, then approve (or auto-approve when approval is off).
- Risk to test before 8 Dec: some UPI apps decline links that pay a personal UPI ID with a preset amount. Test Google Pay, PhonePe and Paytm against each host's UPI ID; a business UPI ID usually avoids this.
- Later (P1), automatic confirmation from the host's bank alerts, and Razorpay Route in stage 2.

### Notification emails

Sent from hello@huco.space through Google Workspace SMTP (app password in `.env.local`, never committed). Until 6 Dec they go to the local mail catcher. Every email goes through `notification_outbox`.

| Email | To | When |
|---|---|---|
| Welcome | Member | First sign-in |
| Request received | Member | They send a request |
| New request | Host | A member sends a request |
| You're in | Member | Approved: venue, address, time, what to expect |
| Declined | Member | Declined (paid events: the host will refund) |
| Reminder | Member | The day before the event |
| Waves | Member | After the event: wave at the people you met |
| Update from the host | Everyone going | The host sends an update |

## Flows

**Member:** open the share link or the event list → sign in with Google → pick an event → (paid) pay the unique amount by UPI, paste the reference, optional screenshot → answer the host's question → request → email "request received" → host approves → email "you're in" with venue, address, time and what to expect; the guest list opens → reminder the day before → host taps them in at the door (show-ups and streak go up) → after the event, wave at checked-in attendees; mutual if both wave.

**Host:** sign in with Google (the founder turns on `is_host`) → create the event (cover and photos, details, venue and address, price and UPI ID, capacity, approval on or off, one question) → check the poster preview → share the link → see requests with amount and reference → approve or decline (refund by hand) → send an update to everyone going → tap people in at the door → see who came.

## Standing v0

Visible on every profile from day one. Earned only from verified check-ins.

- Show-ups: total events checked into.
- Streak: consecutive events attended in one community; resets on a miss.
- Regular: three show-ups in one community within 8 weeks. Shown on profile and that community's guest list.
- No points and no leaderboard in v1.
- Requesting, paying and not coming: nothing shown publicly; the host sees reliability.
- Regulars get first claim on capped events.
- Calculated from `check_ins`, never stored as an editable number.

## Data model

| Table | Holds |
|---|---|
| users, profiles | Identity, photo, one interesting thing |
| communities | Created from a host's events; name, about, host |
| events | Cover and up to 6 photos, title, date and time, venue name, description, what to expect, who it's for, capacity, approval on or off, price (0 = free), one custom question; address and host UPI ID kept private until you're in |
| requests | Member, event, answer to the host's question, status (requested, in, declined; waitlisted and expired later), approved by (host or auto), approved at |
| payments | Request, unique amount, UPI reference (12 digits) and optional screenshot from the member, status (claimed, confirmed, refund due), confirmed by (host; later, automatic) |
| check_ins | Member, event, time, method (host tap for the pilot; QR later) |
| waves | From, to, event; mutual when both exist |
| messages | Host updates to everyone going; thank-yous and feedback answers later |
| notification_outbox | Every email, sent from hello@huco.space |
| blocks, reports | Safety records |
| analytics_events | Every meaningful tap and view |

## Pilot timeline

Re-planned 30 Nov 2026.

- 30 Nov–1 Dec: sprint 01, sign-in (Google) and profile.
- 2–4 Dec: sprint 02, host experience.
- 4–5 Dec: sprint 03, join, pay, approve; you're in; guest list; notification emails.
- 5–6 Dec: the founder sets up production (Supabase, Google sign-in, Workspace SMTP, Vercel); deploy on 6 Dec.
- 7 Dec: hosting, joining and paying work on production.
- 8 Dec: the link goes out.
- 8–10 Dec: check-in by tap, reminder, waves, report, block, remove, host update email (lite versions of 05–07).
- 11 Dec, 6 pm: freeze.
- 21 Dec: first live event (the founder's Claude session).
- 28 Dec–21 Feb: 8-week pilot season; mid-season review 24 Jan.
- 22 Feb 2027: go-or-change decision, including native apps.
