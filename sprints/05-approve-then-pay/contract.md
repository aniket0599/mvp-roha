# Sprint 05 contract: approve first, then pay; host profile; richer member profile

Founder brief: 5 Dec 2026 (decisions in `docs/architecture.md` "Decisions (5 Dec)" and `docs/spec.md`). Deadline: Mon 7 Dec, 6 pm.
This version takes in the evaluator's review (`contract-review.md`, R1 to R10).

Terms used below:
- **Writing host** = `private.can_write_event(event)`: the event's host role together with `profiles.is_host`. Cohosts are paused, and get nothing new here.
- **Held seat** = a request in `approved_unpaid`, `payment_submitted` or `in`.

Viewport: 390 px, the harness default, plus 375 px for screenshots. Test accounts: seed users on the local stack, signing in with email links (`EMAIL_SIGNIN=on`).

## A. Approve first, then pay

### Statuses and transitions

1. **Request statuses:**
   - `requested`, `approved_unpaid`, `payment_submitted`, `in`, `declined`, `released`.
   - Payment statuses: `pending`, `paid`, `void`, and the legacy `refunded`, which stays for old rows.
2. **Who can make each transition** (each one is a pgTAP case, and so is every refusal by another actor: the guest, another member, a cohost, anon, or a host of another event):

   | From | To | Who | How |
   |---|---|---|---|
   | (none) | `requested` | the member themself | `request_to_join(event, answer)`. On a free event with approval off, it goes straight to `in` (auto). |
   | `requested` | `approved_unpaid` (paid) or `in` (free) | writing host | update the request. Refused when held seats ≥ capacity ("All spots are taken"). |
   | `requested` | `declined` | writing host | update the request |
   | `approved_unpaid` | `payment_submitted` | the member themself | `submit_payment(request, reference, screenshot_path)`. At least one of the two is required. The reference is 12 digits and unique per event. |
   | `payment_submitted` | `payment_submitted` | the member themself | `submit_payment` again: replaces the proof on the same payment row, so a mistyped reference can be fixed. Reference uniqueness still applies. |
   | `payment_submitted` | `in` | writing host | "Confirm payment". The payment becomes `paid` and `confirmed_by` is the host. |
   | `approved_unpaid` or `payment_submitted` | `released` | writing host | "Release seat". Any payment becomes `void`, and its reference stays blocked for reuse on that event. |
   | anything else | anything | nobody | refused (`42501`) |

3. **Seats:**
   - `events.spots_taken` always equals the count of held seats. A pgTAP check compares it to a fresh count for every seeded event after the migration and after each transition.
   - Two concurrent approvals of the last seat (two sessions of the same host): exactly one wins.
   - A release racing an in-flight `submit_payment` ends in exactly one of the two states; a released seat never ends up with `payment_submitted`.
   - `requested` holds no seat. A request on a full event is refused, as today.
4. **Pay-first is retired in the database (R2):**
   - The old 4-argument `request_to_join` is dropped. The new one takes no reference or screenshot.
   - The `requests_need_payment` deferred constraint is dropped.
   - `guard_decision` and `payment_follows_request` are replaced. A decline never touches a payment.
   - `payments_insert_own` is dropped: payments are created only by `submit_payment`.
5. **The UPI ID only after approval (R1):** `event_payment_details` is readable only by:
   - the writing host;
   - a member whose request on that event is `approved_unpaid` or `payment_submitted`.

   A member who is `requested`, `declined`, `released` or `in`, a signed-in stranger, and anon all read nothing (pgTAP). The page source of the waiting page contains no UPI ID, `upi://` link or QR (Playwright).
6. **Proof files (R6):**
   - `payment-proofs` uploads are allowed only into the member's own folder while their request is `approved_unpaid` or `payment_submitted`. There is no update or delete policy.
   - Uploads refused (pgTAP): while `requested`, `declined`, `released` or `in`, and into another member's folder.
   - Payment rows, references and screenshots are readable by the member themself and the writing host only. `payments_select` and `payment_proofs_select` move from `is_event_host` to `can_write_event`. pgTAP: a cohost reads no payment, reference or screenshot.

### Pages, one per status (Playwright, 390 px)

7. **Requested:**
   - "Waiting for <host first name> to approve".
   - "Meet your host": the host's photo, name, pitch, the ✓ Verified host badge, Instagram if the host shows it, and a link to their profile.
   - "What to expect": the date, time, area and what to expect, without the venue address.
   - No list of other events.
8. **Approved, paid:**
   - "You're approved! Pay ₹<price> to lock your seat" and "Pay within 24 hours or the host may release your seat."
   - The pay area as shipped in sprint 04: touch screens get the GPay, PhonePe and Paytm buttons, anything else gets the QR (touch case run with `hasTouch: true`, QR case without), plus "Copy UPI ID and pay in any app".
   - A flat price, no unique amounts.
   - Then the proof form: the 12-digit reference and/or a screenshot, and "Send payment".
9. **Payment submitted:** "Payment sent. <host first name> will confirm shortly." The guest can correct the proof from here.
10. **In:** "You're in", with the venue, the address, the time, what to expect, and Who's going (free events reach it straight from approval).
11. **Declined** and **released:** one kind line each. Neither shows a pay area or a refund line.
12. **Refresh and back** on the approved and payment-sent pages keep the right state.

### Host dashboard

13. **Guests are grouped with counts:**
    - Requests
    - Approved: awaiting payment, with hours since approval
    - Payment to check, with the reference and a screenshot link
    - In
    - Declined or released, collapsed

    A group with no guests shows "0", not a missing section.
14. **Each request shows:**
    - the guest's answers and profile (photo, name, pitch, weekends line);
    - their Instagram and LinkedIn as links built from the stored values (`https://instagram.com/<handle>`, the stored LinkedIn URL), opened with `rel="noopener noreferrer"`;
    - "No links added" when there are none.
15. **Actions:** Approve, Decline, Confirm payment, Release seat.
    - Releasing from "Payment to check" asks "You didn't find ₹<price> from <name> in your UPI app?", and says to refund by hand if they did.
    - A stale tab names what happened and changes nothing in the database, for example "Maya's seat was already released".
    - A double tap on any action produces one row, one status change and one email. That covers the host's Approve, Decline, Confirm payment and Release seat, and the guest's Send request and Send payment.
    - Proof form errors (Playwright): a reference that isn't 12 digits, or was already used on this event, and a screenshot over 5 MB or of the wrong type, each get an inline error, and nothing is sent.
    - Keyboard: every guest and host action in criteria 7–15 can be reached by keyboard and shows a visible focus ring.

### Emails

16. **Seven templates**, each sent once per transition through `notification_outbox`, with no contact details in any payload:

    | Template | To | When |
    |---|---|---|
    | `request_received` | guest | on request |
    | `new_request` | host | on request, with no `{{payment_line}}` |
    | `approved_pay` | guest | requested → approved_unpaid |
    | `payment_submitted` | host | approved_unpaid → payment_submitted (the first time only) |
    | `you_are_in` | guest | free approval, or payment confirmed |
    | `declined` | guest | on decline: kind, no refund line |
    | `seat_released` | guest | on release: no refund promise |

    The migration updates a template only if it still matches the shipped default, and leaves edited ones alone.

### Production migration (R8)

17. **Order and scope:**
    - The enum values are added in one migration, and the data is moved in a later one.
    - Existing pay-first rows: a paid `requested` row with a pending payment becomes `payment_submitted`, since the money was already sent and the host confirms. A paid `requested` row without a payment, and every free `requested` row, stay `requested`. `in` and `declined` (with `refunded` payments) are untouched.
    - The migration queues no email: the outbox count is unchanged.
    - It is tested with `supabase db reset` plus a pgTAP fixture shaped like those production rows.

## B. Host profile and Verified badge

18. **`/hosts/<id>` is public** (works signed out) for `is_host` profiles; any other id gives a 404. It shows:
    - the photo, name, pitch and bio (up to 300 characters);
    - Instagram, only if the host turned on "Show my Instagram on my host profile";
    - the number of events hosted, and total show-ups so far;
    - "✓ Verified host", with the accessible description "Verified by huco. We've met this host."
19. **Every event page and the waiting page** say "Hosted by <name> ✓ Verified host" and link to the host's profile.
20. **The host's Instagram:**
    - It reaches the public `host_profiles` view only through the opt-in.
    - With the opt-in off, the column is null for anon and for signed-in members (pgTAP).
    - Host photos are readable by anyone only at the saved `photo_path` of an `is_host` profile.

## C. Richer member profile

21. **Profile fields:**
    - "Your one-line pitch" replaces "one interesting thing". It is required, at most 90 characters, with the helper "Imagine you're being introduced to the table. Pitch yourself in one line." and rotating example placeholders.
    - "Find me on weekends…" is optional, at most 60 characters.
    - Over the limit: an inline error. Emoji count as one character each.
22. **Instagram handle and LinkedIn URL (R5):**
    - Normalised before saving: `@maya.k`, `instagram.com/maya.k/` → `maya.k`; `linkedin.com/in/maya-k/`, `https://in.linkedin.com/in/maya-k?utm=x` → `https://www.linkedin.com/in/maya-k`.
    - Invalid input gets an inline error.
    - At least one is required to request a paid event. Without one, the request form asks for one inline and saves it to the profile.
23. **Privacy (R4):**
    - The links live only in `member_contacts`. The owner reads and writes their own row.
    - The writing host of an event the member has requested, in any status, reads only the Instagram and LinkedIn, through `public.requester_links` (a `security_invoker` view over a security-definer function that returns only those two columns, only for the writing host's requesters, and nothing across a block; no `anon` grant). There is no host `select` policy on the table.
    - A blocked pair gets nothing.
    - pgTAP:
      - another member, a cohost, a host of a different event and anon read nothing;
      - a host's direct `select phone from member_contacts` returns 0 rows;
      - `event_guests`, `host_profiles` and outbox payloads have no social columns or values.
    - Playwright: a second member going to the same event sees the guest's pitch and weekends line, and no social links in the UI or in network responses.
24. **`/privacy`** names the Instagram and LinkedIn links and who sees them.

## D. Analytics (R10)

25. **Each action writes its `analytics_events` row** (test per action): `request_sent`, `request_approved`, `request_declined`, `payment_submitted`, `payment_confirmed`, `seat_released`, `socials_saved`, `host_profile_viewed`.

## Out of scope (in `docs/parking-lot.md`)

- An automatic seat-expiry timer, and auto-promoting the waitlist.
- Browse more events on the waiting page.
- LinkedIn verification, and more profile prompts.
- Cohost access.

## Done when

- `npm run test:db`, the unit tests and Playwright pass on a fresh seed; typecheck, lint and build are clean.
- The evaluator walks a paid event and a free event at 375 px with a host and a guest, including the decline and release paths, and passes every criterion.
