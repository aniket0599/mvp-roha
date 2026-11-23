# huco — MVP spec v0.2

Source: the PRD "huco — MVP PRD v0.1", updated 23 Nov 2026 with the founder. When the PRD changes, update this file.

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

Mobile web app for the pilot. Members are asked to add huco to their home screen as soon as they're in.

| Feature | For | Priority | What it does |
|---|---|---|---|
| Sign-in | Member, host | P0 | Google or email link, 18+. Phone number collected (unverified) for WhatsApp messages. WhatsApp sign-in after incorporation; no SMS OTP |
| Profile with standing | Member | P0 | Photo, name, one interesting thing; show-up count, streak per community, Regular badge |
| Event list | Member | P0 | Every upcoming huco event in Gurgaon; filters later |
| Request to join | Member, host | P0 | Member requests; host approves, or sets the event to auto-approve. Waitlist when full. Order: request → approved → pay → in |
| Payment, stage 1 | Member, host | P0 | After approval, the member pays a unique amount to the host's UPI from huco; the host checks their UPI app and taps "Paid", which lets the member in |
| Automatic payment confirmation | Host | P1 | huco reads the host's payment alerts and taps "Paid" for them; after the pilot starts |
| Event page once in | Member | P0 | Venue, what to expect, past photos, what people said, who's coming and profiles |
| Home-screen install | Member | P0 | Prompt once in; Android one-tap, iPhone guide; entry pass lives there |
| Check-in | Member, host | P0 | QR pass scanned at the door, or host marks names |
| After the event | Member | P0 | Profiles of checked-in attendees open; mutual waves among them |
| Host thank-you | Host, member | P0 | One-tap personal thank-you with one feedback question; host picks quotes for the event page |
| Host web app | Host | P0 | Create events, payment setup, approvals, participants, who came, new vs returning; a host's second event makes their events a community |
| Notifications and safety | Everyone | P0 | WhatsApp Business messages (approved, reminder, thank-you); block, report, remove member |
| Payment, stage 2 | Member, host | P1 | Razorpay Route once the company is approved |
| One-to-one chat after a mutual wave | Member | P1 | Opens only when both waved |
| Event group chat | Member | P1 | Only if hosts ask |
| Season leaderboard | Member | P1 | After visible standing proves itself |
| Regulars-only events | Host | P1 | Needs regulars first |
| Filters by city, area, vibe | Member | P1 | When the list needs them |

Not in the MVP: see `docs/parking-lot.md`.

### Payment stage 1, in detail

Order (decided 23 Nov 2026): **request → approved (by host or auto) → pay → you're in.** Paying comes after approval so nobody pays for a spot they don't get, and no one needs a refund; refunds on person-to-person UPI would be manual for the host.

Decided 23 Nov 2026: no payment gateway for the pilot. Hosts receive the money and confirm it by hand; huco automates the confirmation later.

- On approval, the member gets a message: approved, pay to keep your spot.
- Each approved request on a paid event gets a unique amount (for example ₹800.17) and a UPI link to the host's UPI ID with a note naming the member and event, a QR on desktop, and "copy UPI ID and amount" as a fallback. The unique amount lets the host tell payments apart at a glance, and lets automation match them later.
- The host's "Waiting for payment" list shows each approved member with their exact amount. The host checks their UPI app and taps "Paid"; the member is in and gets "you're in".
- The attendee does nothing after paying.
- Hosts are nudged: a reminder when someone has waited 2 hours to be confirmed. After 24 hours unconfirmed, huco asks the host whether to keep the spot or release it to the waitlist; it never releases on its own, since the member may have paid.
- Why not confirm on the attendee's phone: a web page that opens a UPI app gets no result back, and even a native app's result can be faked, so it is never proof of payment. Proof comes from the receiving side: the host now, the host's bank alerts later (P1), or a payment gateway's server webhook (stage 2).
- Risk to test in week 1: some UPI apps decline links that pay a personal UPI ID with a preset amount. Test Google Pay, PhonePe and Paytm against each host's UPI ID; a free business UPI ID (PhonePe Business, Paytm for Business, Google Pay for Business) usually avoids this.
- Later (P1), automatic confirmation: the host connects the inbox where their bank sends credit alerts (Gmail, read-only, alert senders only, explicit consent); huco matches the unique amount and taps "Paid" for them. Store only amount, time and match result, never the email body. Google allows up to 100 test users before app verification.

## Flows

**Member:** open link or event list → sign in → pick an event → request to join (or join the waitlist) → approved → pay within 24 h if it's a paid event → WhatsApp "you're in" + home-screen prompt → event page unlocks → QR pass checked at the door (show-ups and streak go up) → after the event, wave at checked-in attendees; mutual if both wave → host thank-you with one feedback question → the host's next event appears as a community.

**Host:** sign in to the host web app → create event (details, photos, capacity, entry mode) → for paid events, add UPI ID → share link → approve requests (or turn on auto-approve) → tap "Paid" when money arrives → scan passes or mark names → send thank-you → see who came, new vs returning → next event; events become a community.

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
| events | Details, photos, capacity, approval (host or auto), price (0 = free) |
| requests | Member, event, status (requested, waitlisted, approved, in, declined, expired), approved by (host or auto), approved at |
| payments | Request, unique amount, method (UPI stage 1, Razorpay stage 2), status (pending, paid), confirmed by (host; later, automatic) |
| check_ins | Member, event, time, method (QR or host) |
| waves | From, to, event; mutual when both exist |
| messages | Host thank-yous and feedback answers |
| blocks, reports | Safety records |
| analytics_events | Every meaningful tap and view |

## Pilot timeline

- 23–29 Nov 2026: sign up five hosts; start incorporation, Razorpay and WhatsApp Business applications.
- 30 Nov–20 Dec: build P0.
- 21 Dec: first live event (the founder's Claude session).
- 28 Dec–21 Feb: 8-week pilot season; mid-season review 24 Jan.
- 22 Feb 2027: go-or-change decision, including native apps.
