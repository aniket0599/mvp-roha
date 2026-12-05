# Sprint 03 fixes

## Round 1 (after qa.md round 1, 3 Dec 2026)

The sprint 03 migration was edited in place (never applied to a hosted project).

| Bug | Fix | Proof |
|---|---|---|
| **B1** major, criterion 12: parallel flushes sent every email twice (stale claims judged by `send_after`) | `notification_outbox.claimed_at`, set by `claim_outbox`; a `sending` row is reclaimed only when its claim is over 5 minutes old | `50_join_and_pay.test.sql`: a row queued an hour ago but claimed just now is not claimed again; a 6-minute-old claim is retried |
| **B2** major, criterion 13: the welcome email stayed queued | `saveProfile` sends queued emails right after the first complete save | `join.spec.ts` "the welcome email goes out on its own after first run" |
| **B3** major, criterion 8: declining in a stale tab failed silently and the card vanished | `decideRequest` reports what happened elsewhere ("Already approved in another tab: they're in. If you refunded them, ask them to send the money again." / "Already declined in another tab."); the card refreshes only on success, so the message stays | `join.spec.ts` "a decline in a stale tab says the guest is already in" |
| **B4** minor, criterion 14: a retry after a lost response on the last spot said "All spots are taken." | `guard_new_request` reports a duplicate (23505, "already requested") before checking capacity; the action treats it as sent | Code path: duplicate before capacity in the trigger; `join-actions.ts` maps it to success |
| **B5** minor: request cards lacked the one interesting thing | Shown under the name on the host's request and going cards | Host page |
| **B6** minor, criterion 15: Approve and Decline gave no pending feedback; the refund dialog focused "Yes, decline" | Buttons read "Approving…" / "Declining…" and a live region announces it; the dialog puts Cancel first and focuses it | `RequestActions.tsx` |
| **B7** minor: a long title cut the guest's name out of the UPI note | The title is shortened to make room; the name (up to 20 characters) is kept | `upi.ts` |
| **B8** minor: a cohost's "Manage event" led to "Want to host?" | Cohosts (paused) see "You co-host this event." instead | `load.ts`, `EventPage.tsx` |
| **B9** minor: "They paid ₹800" stated a claim as fact | "They say they paid ₹800. They gave UPI reference … Check your UPI app before you approve." | `outbox.ts` |
| **B10** minor: analytics booleans stored as strings | Props accept booleans; `request_sent` stores real booleans | `events.ts`, `join-actions.ts` |

Design notes, also done:

- One loud action in the Pay area: the Sun button is now "Pay in your UPI app" (₹800 no longer repeated in it); "Send request" is the quieter Moon pill on paid events. Contract criterion 1 amended for the label.
- On wide screens the Pay button is hidden (a laptop has no UPI app) and the QR leads, with "Scan with your phone's UPI app."
- "You're in" is a tilted sticker, not something that looks like a button.
- The payment screenshot dialog has "Open full size".

Tests added or fixed: concurrent approvals for the last spot (three guests, one approved, capacity lowered, two tabs approve at once: exactly one more gets in and the other tab says the event is full; the database lock was also checked with two raw sessions); the welcome email; the stale-tab decline; the stale-claim pgTAP case. The preview normaliser now replaces only the QR's `<svg>` (inside its labelled box) and the `tn=` value. Test events, names and emails use a random suffix so repeated and parallel runs never collide.

Open for the founder: Who's going shows no shared-community tags (the tags differ per viewer, which would break the preview's exactness; communities come after 12 Dec). The evaluator accepted it; the contract needs the founder's confirmation.

Checks after the fixes: typecheck and lint clean, build passes, `npm run test:db` 306/306, `CI=true npx playwright test` 40/40 (join tests 24/24 over three repeats).

## Carried forward (QA round 2)

- **R2-1** (fixed 5 Dec, sprint/04-pay-apps): touch screens get the app buttons, anything else the QR, decided by `pointer: coarse` instead of width, so a phone held sideways keeps them.
- **R2-2**: tests assume a fresh seed; CI always resets, locally run `npm run db:reset` first.
- Emails marked `failed` (after 5 attempts) are not retried automatically; a failed "You're in" needs a manual resend.
- Founder to confirm: Who's going without shared-community tags.

## After launch (5 Dec 2026, found on production)

- "Pay in your UPI app" opened WhatsApp: a plain `upi://` link opens whichever app the phone chose for UPI. Replaced by one button per app (GPay, PhonePe, Paytm): on Android an intent link naming the app's package, on iPhone the app's own scheme; the href stays the plain link so the host's preview matches. "Copy UPI ID and pay in any app" replaces the two copy buttons and says "Open any UPI app, paste it and pay ₹…" once copied. Unit tests for the links; `join.spec.ts` updated. To check on real iPhone and Android: each button opens its app with the amount filled in.
