# Sprint 03 — Join and pay

Status: agreed (evaluator, 2026-12-02); amended by founder decisions 1–5 (2 Dec)

Dates: 4–5 Dec 2026 (started early, 2 Dec). **Hosting, joining and paying must work on production by 7 Dec**; the link goes out on 8 Dec. Read `docs/architecture.md` ("Revised plan for the first event on 12 Dec" and the decisions of 30 Nov and 2 Dec are the source of truth), `docs/spec.md` (payment and emails sections), `docs/design-direction.md`, and sprints 00–02.

Founder decisions this contract is built on (2 Dec):

- **Flat price.** Every guest pays the event's price; no unique amounts. The sprint 00 rule "unique pending amounts per event" is dropped.
- **Proof is the UPI reference or a screenshot**, either is enough (both allowed).
- **Nothing is reserved or held** when a guest opens Pay; the request exists only once it is sent with proof. Nothing expires.
- **Refund, then decline.** For a paid request the host refunds by hand in her UPI app first; Decline asks her to confirm the refund before it goes through.
- **Emails come from "huco"** with the host's name in the text, from **templates the founder can edit without a deploy**.

## What will be built

**Joining, on the guest page `/e/<code>`** (the same `EventPage` component and loader as sprint 02, so the host's preview keeps showing exactly what guests see). The join area has one state per viewer. When more than one row applies, the first matching row wins (so someone who is in still sees You're in after the event has started, and someone waiting still sees Request sent when the event fills up):

| Viewer | Join area |
|---|---|
| The event's host or cohost | A "Manage event" link to `/host/events/<id>`; never Pay or Send request |
| In | "You're in", the venue name and address (sprint 02 rule), and **Who's going**: everyone who is in, with photo (or the initial on a colour block when there is no photo), first name, their one interesting thing and shared-community tags (the sprint 00 `event_guests` view, so blocked people never see each other). With only the viewer in, one short line instead of an empty list |
| Requested | "Request sent. Waiting for {hosted by}." |
| Declined | One line saying the host couldn't fit them in this time |
| Event started or past (no request) | "This event has happened." No request can be sent |
| Event full (people in plus people waiting = capacity, no request; founder decision 3) | "All spots are taken." No request can be sent |
| Signed out | "Request to join" → sign-in → first run → back to the event (sprint 02). No UPI ID, no price link |
| Signed in, no request, event open, paid | **Pay**: the price, a "Pay ₹800" button that opens the phone's UPI app (`upi://pay` with the host's UPI ID, the price, the "hosted by" name and a note with the event title and the guest's first name), a QR of the same link on wider screens, and "Copy UPI ID" and "Copy amount" as fallbacks. Below it, **proof**: the 12-digit UPI reference and/or a screenshot, the host's question if there is one, and "Send request" |
| Signed in, no request, event open, free | The host's question if there is one, and "Send request" |

Legacy statuses from sprint 00 (`approved`, `waitlisted`, `expired`, only on past seed events) show the Requested line; nothing new writes them.

A request is created only when it is sent, with proof for paid events, **in one transaction with its payment** (one server action calling one database function, or equivalent): a paid-event request without its payment can never be committed. With approval off, a sent request on a **free** event is let in at once (`approved_by = auto`); paid events always need the host's approval (founder decision 1).

**Host, on `/host/events/<id>`** (sprint 02 page): each waiting request shows the person (photo, first name, one interesting thing), their answer, the amount, the reference and the screenshot (opens larger), with **Approve** and **Decline**. Approve lets them in (payment marked paid, confirmed by host). Decline on a paid request first asks "Refunded ₹800 to Tara?" with "Yes, decline" and "Cancel"; on a free request it declines directly. When the event is full, Approve is disabled with one line saying so, and Decline still works. Going shows everyone who is in. With no waiting requests, one short empty-state line.

**Emails** (from "huco", via `notification_outbox`, sent through SMTP; the local mail catcher until production):

| Email | To | When |
|---|---|---|
| Welcome | Member | First time their profile is complete (first run done) |
| Request received | Member | They send a request (paid or free, approval on) |
| New request | The event's host (role `host`, `is_host`; the person who can approve) | A request arrives (approval on) |
| You're in | Member | Approved, or let in automatically: event, date and time in India time, venue name, address, what to expect, link |
| Declined | Member | Declined (paid: "Hana has refunded you ₹800", per the refund-first rule; free: no refund line) |

- Outbox rows are written by the database when the thing happens (profile completed, request created, status changed), so an email can't be forgotten by a code path. The migration queues nothing for profiles, requests or decisions that already exist.
- A server-only sender renders the template, looks up the recipient's email (it never leaves the server), sends through SMTP, and marks the row `sent`, or `failed` after 5 attempts with the error kept. Each row is **claimed atomically before sending** (for example `update … set status = 'sending' … returning`, or `for update skip locked`), so two senders running at once never send the same row twice. It runs right after each action that queues mail, **without making the action wait on SMTP** (SMTP connect and send time out within 10 s, and the user sees their result regardless), and from `/api/outbox/flush` (secret-protected, for a scheduled job in sprint 04), which retries `queued` and not-yet-`failed` rows.
- **Templates** live in an `email_templates` table (key, subject, body with `{{placeholders}}`), seeded with the defaults, server-only, editable by the founder in the Supabase dashboard; the next email uses the edit. Placeholder values are HTML-escaped in the body and stripped of line breaks in the subject. An unknown placeholder renders as empty, never as `{{…}}`; a broken template falls back to the built-in default and is logged. Each email has a plain-text part as well as HTML. Links use the configured site URL (`NEXT_PUBLIC_SITE_URL`), never a request's host header.
- Configuration: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` (`huco <hello@huco.space>`), `OUTBOX_SECRET` in `.env.example` (no real values); the local stack's mail catcher accepts SMTP.

## Data and privacy

One migration:

- Drop `payments_unique_pending_amount`. `payment_status` gains `refunded`. `payments` gains `screenshot_path`; a paid-event payment needs a reference or a screenshot (check constraint). `screenshot_path` must start with `<event id>/<the requester's id>/` and name an object that exists in `payment-proofs` (trigger). **A UPI reference is unique within an event** (unique index on `event_id, upi_reference`), so one payment can't be reused by two guests.
- **Writes by members:** a member inserts their own request (status `requested`, published event, not started, not full, not an event they host, first run done, their own answer, optional, up to 300 characters (founder decision 4)) and its payment (amount equal to the event's price, status `pending`, their own reference or screenshot). Members still cannot set `in`, `paid` or `refunded`, update or delete their request or payment after sending, or touch anyone else's rows (sprint 00 rules). A deferred constraint trigger refuses to commit a `requested` or `in` request on a paid event with no payment row.
- **Writes by hosts:** only the event's host (`private.can_write_event`: `is_host` and role `host`, as in sprint 02) approves or declines; the sprint 00 policies `requests_update_host` and `payments_update_host` (any host or cohost, any column) are replaced. Transitions are only `requested → in` and `requested → declined`; the payment moves with its request in the same statement (`pending → paid` on approve, `pending → refunded` on decline), enforced by a trigger, so a request that is `in` with a `pending` payment, or `declined` with a `paid` one, never exists. A host cannot change a request's person, event or answer, or a payment's amount, reference or screenshot. No one deletes requests or payments through the API.
- **Capacity:** approving and auto-approving lock the event row (or equivalent), so concurrent approvals never leave more people in than the capacity. Approving when full is refused. An auto-approved request that would exceed capacity is refused whole (no row left behind).
- **Auto-approve:** a trigger lets a request in when the event's approval is off (after the payment row for paid events).
- **Payment screenshots:** a private bucket `payment-proofs` (5 MB; JPEG, PNG, WebP), files at `<event id>/<user id>/<random>`, uploaded only by that user into their own folder and only while they have no request for that event, readable only by that user and the event's hosts (host and cohost read, as for references in sprint 02) through signed URLs (1 hour). No one updates or deletes them through the API. Re-encoded in the browser (no EXIF), but **not shrunk like avatars**: the longest side is kept up to 2560px so the 12-digit reference in a phone screenshot stays readable.
- `email_templates` and `notification_outbox` stay server-only (no policies, all grants revoked from `anon` and `authenticated`; service role only, used by the sender as the architecture allows). Outbox payloads hold ids, not email addresses.
- The guest list for people who are in is `event_guests` (sprint 00). The UPI ID is shown to signed-in guests in the Pay state only (founder decision, sprint 02), never signed out.
- **Analytics:** `pay_started` (Pay button tapped), `upi_copied`, `request_sent`, `request_approved`, `request_declined` added to the allow-list (TypeScript and database). Props: ids, booleans (`has_reference`, `has_screenshot`, `auto`) and `upi_copied`'s `what` (`upi_id` or `amount`) only; never a reference, answer, amount typed by a person, UPI ID or name.

## Seed additions

- E9 stays as sprint 02 left it (Maya in, Tara and Ravi requested), with **every E9 payment set to 80000 (flat price)**, Ravi's payment given a screenshot (uploaded by `npm run seed:storage` into `payment-proofs/<E9 id>/<Ravi's id>/`) and Tara's a reference only.
- A free upcoming event E10 by Hana with approval off, capacity 3, one person in.
- A full event E11 (capacity 2, two in).
- E3 (Omar's free event) switched to approval on, so a free event that needs approval is covered.
- Default email templates.

## Not in this sprint

Reminder, waves and host-update emails (05–07); waitlist; a guest cancelling or changing a sent request; requesting again after a decline (the one-request-per-event rule stands); host-customised templates; automatic payment confirmation; WhatsApp; realtime updates on the host page or the waiting state (a reload shows the new state); cancelling an event with paid guests (handled by hand).

## Acceptance criteria

All on the local stack (`EMAIL_SIGNIN=on`, server at `TZ=UTC`), at 390×844 and 1280×800 unless stated. Cast as in sprint 02, plus E10 and E11. "Over REST" means PostgREST and the storage API with that person's token, as in sprint 02.

**Paying and requesting**

1. **Sam joins E9 from his phone.** On `/e/<E9 code>` the Pay area shows ₹800 and "Pay in your UPI app" on phones (renamed after QA round 1 so ₹800 isn't repeated; on wide screens the QR with "Scan with your phone's UPI app" takes its place). The button's link is `upi://pay?pa=hana.e9@okaxis&pn=<hosted by>&am=800.00&cu=INR&tn=<event title and first name>` (URL-encoded, checked in the HTML); `tn` is at most 50 characters and has no emoji (a 60-character emoji title and a long first name are truncated, not broken). Copy UPI ID and Copy amount put `hana.e9@okaxis` and `800` on the clipboard, each with a visible confirmation; where the clipboard is refused, the value is shown selectable instead. At 1280 a QR encodes the same link (decoded in the test). Tapping Pay logs `pay_started` once. Signed out, the page's HTML and RSC payload contain neither the UPI ID nor a `upi://` link.
2. **Proof.** The reference field is labelled, `inputmode="numeric"`, and accepts a pasted reference with spaces. Sending with neither a reference nor a screenshot is refused inline. A reference that isn't exactly 12 digits after stripping spaces is refused inline. A reference already used on another E9 request (Tara's) is refused inline and over REST. A screenshot alone is enough; a reference alone is enough; both are kept. A 1179×2556 PNG screenshot is stored re-encoded at `payment-proofs/<E9 id>/<Sam's id>/…` with no EXIF, longest side at least 2000px, and its reference digits readable when the host opens it. A PDF or HEIC gives an inline error; "Uploading…" shows and Send request is disabled until the upload finishes. If E9 has a question, an answer is optional (founder decision 4); a 301-character answer is refused. The same rules hold over REST: a paid-event payment without either proof, with a wrong amount (80001), with a `screenshot_path` in another user's folder or naming no stored file, fails; Sam cannot upload into Tara's folder.
3. **Sending.** After "Send request", Sam's join area says "Request sent. Waiting for Hana." on this and every later load, including after the back button and a refresh (no form comes back). One `requests` row (status `requested`, his answer) and one `payments` row (amount 80000, `pending`) exist; a double tap creates one of each, logs `request_sent` once and queues each email once. Request received goes to Sam and New request goes to Hana in the mail catcher.
4. **Free events and auto-approve.** On E10 (free, approval off), Nia (after first run) sends a request with no payment step and is in at once (`approved_by = auto`); her join area shows You're in and Who's going; the You're in email arrives (and no request emails). With one spot left on E10, Sam and Ravi sending at the same moment (two contexts, or two parallel REST calls) leaves exactly 3 people in; the other sees "All spots are taken." with no row left behind. On E3 (free, approval on) Sam's request is `requested` and both request emails go out.
5. **Closed events.** On E11 (full) the join area says "All spots are taken.", and a request over REST is refused; on E1 (past) it says the event has happened, and a request over REST is refused. A draft can't be requested. A second request by the same person for the same event is refused (sprint 00 rule), in the UI and over REST. Hana on `/e/<E9 code>` sees Manage event, not Pay, and her own request over REST is refused. A signed-in person who hasn't finished first run cannot insert a request over REST.

**Host decisions**

6. **Approve.** On `/host/events/<E9 id>`, Hana sees Tara and Ravi with amount ₹800, Tara's reference and Ravi's screenshot (opens larger through a signed URL that expires within an hour; Escape closes it and focus returns to the opener). Approving Tara moves her to Going, sets request `in` and payment `paid` (`confirmed_by host`) in one transaction, logs `request_approved` once, and sends Tara the You're in email with the venue name, address, date and time in India time, what to expect and the event link. A double tap on Approve approves once, shows no error, and sends one email.
7. **Decline after refund.** Declining Ravi asks "Refunded ₹800 to Ravi?" in a dialog (focus moves into it; Escape and Cancel change nothing). "Yes, decline" sets request `declined` and payment `refunded` in one transaction, logs `request_declined`, and sends the Declined email saying the host has refunded him. Declining a free request (Sam on E3, as Omar) does not ask about a refund and its email has no refund line.
8. **Limits.** With E9 full (capacity lowered by the service role), Approve is disabled with one line saying the event is full, approving is refused over REST, and Decline still works. Two contexts approving the last two waiting requests for one remaining spot at the same moment leave exactly one in; the other gets an inline error. Only `requested` requests can be approved or declined (approving a declined request over REST fails; Hana with two tabs approving and declining the same request: one wins, the other shows that it was already decided). Hana cannot change Tara's answer or reference, or delete any request or payment, over REST. Omar, Cleo (cohost), Sam and Maya cannot approve or decline E9 requests over REST, and Cleo's host page shows no Approve or Decline.

**You're in**

9. After Tara is approved, her `/e/<E9 code>` shows You're in, the venue name and address, and Who's going with Maya and Tara (photo or initial, first name, one interesting thing, shared-community tags). Ben, if let in, never appears to Maya and Maya never to Ben (block). Ravi (declined) sees the declined line, no venue and no guest list. With 15 guests in, including a 40-character name, an emoji name and someone with no photo, Who's going has no overflow or horizontal scroll at 390.
10. **Preview still exact.** Sprint 02 criterion 9 still passes with the new join states: "As a guest" equals Sam's view before he requests (the Pay area), and "Once they're in" equals Maya's view (You're in and Who's going), markup and size identical at 390 and 1280. The only allowed difference is the guest's first name in the `tn` value (and so the QR, whose decoded link differs only there); for a free event (E3) there is no difference at all. In the preview, tapping Pay does not open a link or log `pay_started`, Copy does nothing, and Send request sends nothing (checked in the database).

**Privacy**

11. The venue name and address still reach only people who are in and the host (sprint 02 criterion 13 re-run, now including the Pay area, Request sent, Declined and Who's going). Sam's reference, answer and screenshot are readable only by Sam, Hana and Cleo (cohost, read only) over REST, storage and in HTML; Tara, Ravi, Maya and Omar cannot read them, and cannot list or read `payment-proofs/<E9 id>/…`; anon cannot reach the bucket at all. Who's going and other guests' names and hooks are absent from the HTML and RSC payload for anon, Sam, Ravi (requested and then declined) and Omar. No email address or phone number appears in any page, RSC payload, analytics row or email body sent to someone else; email addresses are read only by the sender with the service role. `email_templates` and `notification_outbox` return nothing to anon or any signed-in person over REST and GraphQL. After a full QA run, no analytics props contain a reference, answer, UPI ID, venue, address or name (checked with a query).

**Emails**

12. Each email in the table arrives once in the mail catcher for its trigger, from `huco <hello@huco.space>`, with the host's name in the text, a plain-text part, links to the configured site URL, and no `{{` left. Editing a template's subject in the database changes the next email. A template with an unknown placeholder renders it empty; a template with broken syntax sends the default and logs it. A guest named `<b>Zed</b>` and an event title with `&` appear escaped in the HTML body, and a name with a line break gives a one-line subject. With SMTP down (catcher stopped), sending a request still shows Request sent within 5 seconds, the outbox row goes to `failed` after 5 attempts with the error kept, and the app action itself still succeeds; when SMTP is back, `/api/outbox/flush` with the secret sends anything still queued; without the secret (or a wrong one) it returns 401. Two flushes started at the same moment send each queued email once.
13. The Welcome email goes once per person, the first time their profile is complete (Nia), and not again on later edits. Running the migration and seed queues no welcome for existing people.

**Quality**

14. **Network failures.** Join, approve and decline work with the network cut mid-request (Playwright offline, and the response dropped after the server committed): an inline error, no half-written request (a request without its payment on a paid event never exists; checked in the database after each attempt), typed values kept, and a retry succeeds. A retry after a dropped response shows Request sent (or the approved state), not a duplicate error. A screenshot upload that fails shows an inline error and Send request stays available for retry.
15. Design: the Pay area is calm and clear on a phone (the price is the loud thing in it; one short line of app copy), Who's going follows the direction (faces first), and the host's Approve and Decline are easy to tell apart (not by colour alone). Judged against both design skills with screenshots of every new state at both widths. No horizontal scroll at 390, 44px targets, visible focus, keyboard reachable in a sensible order, 4.5:1 text, labels on every field, Approve and Decline named with the person ("Approve Tara"), errors tied to fields (`aria-invalid`, `aria-describedby`) and announced, the pending state of Send request, Approve and Decline announced, reduced motion respected, and axe with no serious or critical violations on every new state.
16. `npm run typecheck`, `lint`, `build`, `test:db` and `test:e2e` pass, and CI is green. New pgTAP tests cover the request and payment write rules, the deferred request-without-payment rule, the unique reference, the transitions and the column locks, auto-approve, capacity (including concurrent approvals), the screenshot bucket and the server-only tables. New Playwright tests cover paying and requesting with each kind of proof, a free auto-approved join, approve, decline with the refund question, the You're in page, the preview with the Pay area, and each email.

## Founder decisions (2 Dec 2026)

1. **Every paid event requires approval.** When the price is above ₹0, "I approve each request" is on and can't be turned off (the form shows it locked with one line why; the database refuses approval `auto` on a paid event). Auto-approve applies only to free events.
2. **Declined guests can't request the same event again** (one request per person per event).
3. **No more requests than seats** (chosen by the generator as the safer option, founder to confirm): a new request is refused when people in plus people waiting reach the capacity, in the UI ("All spots are taken.") and in the database, so nobody pays for a seat that doesn't exist. A decline frees the spot again.
4. **The answer to the host's question is optional** (generator's choice: nobody is blocked from joining).
5. **The guest's first name stays in the UPI note** (generator's choice: it helps the host match payments when the paying account has another name); criterion 10's one allowed difference stands.
6. **Email deliverability** (SPF, DKIM, DMARC for huco.space) and 7. **the UPI test on iPhone and Android** are founder tasks for the sprint 04 setup and the 7 Dec walkthrough.

## Evaluator review

Reviewed 2 Dec 2026 against `docs/architecture.md` (revised plan, decisions of 30 Nov and 2 Dec), `docs/spec.md`, `docs/design-direction.md`, sprint 02, the three migrations and `supabase/seed.sql`. Nothing outside P0 was in the draft; nothing was removed. Changes:

- **Join states:** added an order of precedence (in and waiting beat past and full), a host-on-her-own-event state (Manage event; her own request refused), a fallback for guests without a photo (first run does not require one), an empty Who's going line, and legacy statuses.
- **Money path:** request and payment created in one transaction, backed by a deferred constraint so a paid request without its payment can never commit; payment amount must equal the price; unique UPI reference per event; screenshot path must be the requester's own folder and the file must exist; first run required to request; members can't update or delete after sending.
- **Host writes:** the sprint 00 `requests_update_host` and `payments_update_host` policies let cohosts and any column through; the contract now replaces them with `can_write_event`, locks the columns, and moves request and payment status together. Approve disabled when full, Decline still available; double-tap and two-tab races covered.
- **Capacity races:** row lock on approve and auto-approve; concurrent tests for both (criteria 4 and 8).
- **Screenshots:** avatar re-encoding shrinks to 1080px, which makes a phone screenshot's 12-digit reference unreadable; screenshots now keep up to 2560px. Cohost read access made consistent with sprint 02 criterion 16.
- **Seed:** E9's payments were ₹800.17/₹800.42/₹800.31 (unique amounts); now 80000 to match the flat price.
- **Privacy:** UPI ID absent for signed-out viewers; guest list and other guests' names absent from the HTML and RSC payload for everyone not in; analytics props restricted and checked by query; GraphQL included.
- **Preview equality:** the guest's first name in the UPI note makes the preview differ by one value; that difference is now named and is the only one allowed. Preview controls must do nothing (checked in the database).
- **Emails:** atomic claim so the inline sender and flush never double-send; SMTP timeout that never blocks the user's action; HTML escaping and subject line-break stripping; plain-text part; site URL in links; no welcome backfill; broken-template fallback tested.
- **Quality:** network loss now includes the dropped-response case and a failed upload; accessibility adds named Approve/Decline, dialog focus, announced pending states; 15-guest list with long and emoji names at 390.
- **Open questions** 3–7 added.
