# Sprint 05 contract review (evaluator, 5 Dec 2026)

Status: changes requested

Checked against `docs/spec.md` ("Payment for the pilot, in detail"), `docs/architecture.md` ("Decisions (5 Dec)"),
CLAUDE.md (reworded contact rule) and `supabase/migrations/*`.

## Answers

1. **Testable?** Mostly yes. Not yet testable as written: 2d (there is normally one writing host; cohosts can't write), 3d
   and 5d (cohost access contradicts today's policies, see R3), 5g ("phone not readable" needs a named mechanism), 11
   ("clear message" with no text or DB check), 12 ("touch screens" needs a stated Playwright setup).
2. **Missing or unsafe:** the UPI ID is still readable before approval; the old pay-first RPC and the
   "paid request needs a payment" constraint are not retired; which request statuses let a host see social links is open;
   payment state on release and re-submitting a wrong reference are undefined; the proof upload policy, the seat count
   and the email templates all need rewriting and only some of that is named.
3. **Contradictions:** a guest can still pay before approval (R1), which breaks "declining happens before any payment, so
   never a refund". The cohost wording in 3 and 5 contradicts `is_event_host` (includes cohosts) used by `payments_select`
   and `payment_proofs_select` (R3).

## Required changes

**R1. UPI ID only after approval.** `event_payment_details_select` lets any signed-in person read the UPI ID of every
published event. Add a criterion: the UPI ID is readable only by the event's writing host and by a member whose request
is `approved_unpaid` or `payment_submitted`; a `requested`, `declined`, `released`, signed-in stranger or anon read
returns nothing (pgTAP), and the waiting page renders no UPI ID, QR or pay button (Playwright, page source too).

**R2. Retire pay-first in the database.** Add criteria: `request_to_join` no longer accepts or stores a reference or
screenshot (old 4-argument signature dropped or refusing proof, so a stale production tab can't pay first); the deferred
`requests_need_payment` constraint trigger is dropped (a paid `requested` row with no payment is valid); `guard_decision`
and `payment_follows_request` are replaced (no `refunded` on decline); `new_request` loses `{{payment_line}}`.

**R3. Name the actor precisely: "writing host" = `private.can_write_event` (role `host` and `is_host`).** Use it
everywhere in this contract: transitions, reading social links, reading payments and references, reading proof
screenshots. Then 3d and 5d must state that `payments_select` and `payment_proofs_select` move off `is_event_host` (which
includes cohosts), with pgTAP cases for a cohost reading a payment row, a reference and a screenshot (all refused).
Replace 2d with "two concurrent approvals of the last seat (two sessions of the same host): exactly one wins".

**R4. Social links: define the read path and its limits.**
- Which request statuses grant the host access: state it (recommend any status, so a host can review declined/released
  history), and that a blocked pair (`is_blocked_pair`) gets nothing.
- Mechanism for 5g: RLS is row-level, so the host must read through a security-definer function or view that returns only
  `instagram` and `linkedin`, with no host `select` policy on `member_contacts` itself. Test: a host `select phone from
  member_contacts` returns 0 rows.
- `event_guests`, `host_profiles`, profile reads and every email payload contain no social link (pgTAP column check on
  the views; outbox payload check).
- A host's own Instagram reaches `host_profiles` only through the opt-in flag; flag off means the column is null for anon
  and for signed-in users.

**R5. Normalise social input (criterion 4 and 17).** People paste `@maya.k`, `instagram.com/maya.k/`,
`linkedin.com/in/maya-k/`, `https://in.linkedin.com/in/maya-k?utm=x`. Add: the app normalises these to the stored forms
(`maya.k`, `https://www.linkedin.com/in/maya-k`) before saving, and shows an inline error only for genuinely invalid input.
Host-side links are built from the stored values (`https://instagram.com/<handle>`), open with `rel="noopener noreferrer"`.

**R6. Payment lifecycle gaps.**
- `payments.request_id` is unique, so a guest who typed a wrong reference is stuck. State the rule: either
  `submit_payment` may replace the proof while `payment_submitted` (same row updated, reference uniqueness still applies)
  or it is refused with a message telling the guest the host will check. Test whichever is chosen.
- On release from `payment_submitted`, state what happens to the payment row (recommend a new status such as `void`,
  never `paid`), and that its reference stays blocked for reuse on that event.
- Release from `payment_submitted` means the guest may have paid. The host's Release button there must ask the host to
  confirm they did not find the payment (and refund by hand if they did); the release email must not promise a refund
  and must not expose any contact details. Add this to criterion 11/14.
- Proof storage: `payment_proofs_insert_own` currently requires that the member has *no* request; it must be rewritten to
  "own folder and own request is `approved_unpaid`" (criterion 3c, keep) plus no update/delete policy (no overwriting a
  proof after submission). Test: upload while `requested`, `payment_submitted`, `released` and as another member, all refused.

**R7. Seats and the counter.** `event_waiting_or_in` counts `requested` and `in`; under the new rule `requested` holds no
seat. Add: `spots_taken` = count of `approved_unpaid`, `payment_submitted`, `in` after every transition and after the data
migration (pgTAP compares it to a fresh count for every seeded event). Add a race case: host releases while the guest's
`submit_payment` is in flight: final state is one of the two, never `payment_submitted` on a released seat.

**R8. Production data migration (criterion 9) needs more.**
- New enum values can't be used in the transaction that adds them: the enum change and the data update must be separate
  migrations. Test with `supabase db reset` and with a dump-shaped fixture of production rows.
- Paid `requested` rows **without** a payment (if any) stay `requested`; free `requested` stay `requested`; `in`,
  `declined` (with `refunded` payments) are untouched.
- The migration queues no email: outbox row count is unchanged by it (create the new email triggers after the data
  update, or test that they don't fire).
- Template changes: `declined` drops `{{refund_line}}`, `new_request` drops `{{payment_line}}`, and three new templates are
  added. Because the founder may have edited templates in production, the migration must update a template only if it
  still matches the shipped default, and report (not overwrite) otherwise.

**R9. App-level states the contract omits.** Add to the Playwright section:
- Double tap on Send request, Approve, Send payment and Confirm payment produces one row, one status change and one email.
- Reference reused on the same event, or not 12 digits: inline error, nothing sent; screenshot over 5 MB or wrong type:
  inline error.
- Stale tab (criterion 11): the action names what happened ("Maya's seat was already released") and the DB row is
  unchanged.
- Each dashboard group with zero guests shows its 0 count, not a broken or missing section.
- Back button and refresh on the approved and payment-sent pages keep the right state.
- A second member (going to the same event) sees the guest's pitch and weekends line but no social links, in the UI and
  in network responses.
- Keyboard: every action reachable and visibly focused. Viewport: 390 px per `docs/harness.md` (375 px also fine to add).
- For criterion 12 the touch case runs in a context with `hasTouch: true`, the QR case without.

**R10. Analytics.** CLAUDE.md requires every meaningful action logged. Add the new names to `analytics_events` and
`ANALYTICS_EVENTS` (for example `request_approved_unpaid`, `payment_submitted`, `payment_confirmed`, `seat_released`,
`host_profile_viewed`, `social_links_saved`) with a test that each action writes its row.

## Optional suggestions

- Decide whether approve, `submit_payment` and release are allowed after `starts_at` or on a cancelled event (confirming
  at the door seems useful; paying for a cancelled event does not).
- If a member clears both social links while a paid request is pending, the host card should say "No links added".
- Lowering capacity below held seats: refuse in the event form, or document that existing holds stay.
- Pitch cut to 90: cut on grapheme boundaries so an emoji is never split, and test with one.
- "Host photos readable by anyone": limit to the saved `photo_path` of an `is_host` profile, not the whole folder.
- "Hosted by <name>" when a community has more than one writing host: use `events.created_by`.

## Round 2 (evaluator, 5 Dec 2026)

Status: changes requested

R1–R8 and R10 are addressed and testable. Three parts of R9 are missing; add them and the contract is approved without another round:

1. **Guest double taps.** Criterion 15 covers host actions only. Add: a double tap on "Send request" (7) and "Send payment" (8/9) produces one row, one status change and one email.
2. **Proof form errors (Playwright).** Add to 8/9: a reference that is not 12 digits, or already used on this event, gets an inline error and nothing is sent; a screenshot over 5 MB or of the wrong type gets an inline error.
3. **Keyboard.** Add: every guest and host action in 7–15 can be reached by keyboard and shows a visible focus ring.

Round 2 additions (double taps for Send request and Send payment, proof form errors, keyboard) folded into criterion 15 on 5 Dec. Status: approved.
