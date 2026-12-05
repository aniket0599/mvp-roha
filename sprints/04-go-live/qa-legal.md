# QA round 1 — 5 Dec 2026 (legal pages, public home, pay apps)
Result: FAIL

Branch `sprint/04-pay-apps` plus the uncommitted working tree (legal pages, home, routes, `vercel.json`), against the local stack at http://localhost:3000. Includes the founder's change to criterion 7 (homepage tagline; the longer description now opens "Who runs huco" on both pages).

Evidence came from the running app: a Playwright script at 375 / 360 / 320 px, Pixel 7, an iPhone user agent, a 1280 laptop, and 915×412 sideways, plus the repo suites. `legal.spec.ts`, `join.spec.ts` and `tests/unit` passed (23/23). After the founder's change, `host.spec.ts` and `legal.spec.ts` passed (10/10). Claims were checked against the migrations and `src/`.

## Criteria
| # | Criterion | Result | Evidence |
|---|---|---|---|
| A1 | No placeholders; "currently run by Aniket Chaudhary… not yet incorporated"; no street address; hello@huco.space only | PASS | Rendered text on both pages has no `[` or `]`. The grep of `src/app/privacy`, `src/app/terms` and `src/components/legal` finds only Tailwind classes. The sentence is present verbatim on both pages. The only address given is "Gurugram, Haryana, India". The only email and mailto is hello@huco.space. |
| A2 | Grievance Officer on both pages; 24 h / 15 days; Data Protection Board; no "30 days" grievance deadline | PASS | `#grievance-officer` on both pages: name, email, "Gurugram, Haryana, India", "within 24 hours", "within 15 days", Data Protection Board of India. The only "30 days" is the deletion line under retention. |
| A3 | Privacy contents (14 items) | PASS, with accuracy notes (B3, B4, B6) | Every item is present. The plain-words card has 5 bullets. The intro uses "small groups of people… meet in person, again and again" and "community" appears nowhere. `vercel.json` sets `["bom1"]`. Retention: 30 days for deletion, then 30 more for backups, payment proofs 12 months at most, email logs 12 months. The DPDP rights include nominating someone, and breach notification is covered. |
| A4 | Terms contents (13 items), including the IT Rules 2021 prohibited categories | **FAIL** | Every heading the founder listed is present: ₹1,000 cap with the carve-out, Gurugram courts, severability, "Talk to us first". The "Not allowed" list leaves out several Rule 3(1)(b) categories, though (B1). The terms also state a feature that doesn't exist (B2) and name an unincorporated "huco" as the contracting party (B3). |
| A5 | Design: Night, Figtree 17–18 px / ~1.65, condensed Bricolage, ≤680 px, wordmark → /, date, contents, Lilac card, footer, 360/375 no scroll, focus states, prints light | **FAIL** (one item) | Measured: body background #160F2B; body text Figtree 18 px with 29.7 px line height (1.65); headings Bricolage at 75% stretch, weight 800; column max width 680 px. The wordmark links to `/` with alt "huco home". "Last updated 5 December 2026" shows. The footer has Privacy, Terms, hello@huco.space and © 2026 huco. Document width equals the viewport at 320, 360 and 375 px. In print, html and body are white and text is black. Focus ring is 3 px Sun (#FBE47A) and shows clearly on Night, but it is nearly invisible on the Lilac card link (B5). |
| A6 | Anchors land; axe clean; contrast incl. Lilac card links; h1 → h2 only | PASS | Privacy has 19 contents links and terms has 15. Each one sets the hash and brings its section into view; the last 1–2 sections sit lower only because the page can't scroll further. axe at 375 px: 0 violations and 0 incomplete, colour contrast included. The card link is Deep lilac #3B2A86 on #C9B6FA, about 7:1. Headings go h1, then only h2. |
| A7 | `/` public, no redirect, founder tagline, footer links; signed-in → /events; sign-in agreement line; /waves guarded | PASS | Signed out, `/` returns 200 with no redirect and shows "Small events, the same faces, real friends." (accepted per the founder's change). Footer links go to /privacy, /terms and the mailto. Maya signed in on `/` lands on /events. The sign-in screen shows the agreement line, and both links return 200. Signed out, /waves, /events, /you and /host all go to `/sign-in?next=…`. The longer description opens "Who runs huco" on both pages. axe on `/`: 0 violations. |
| B8 | Pay app buttons, tap handler, copy, laptop QR, sideways, preview = guest | PASS | Pixel 7: the three buttons show, each href is the plain `upi://pay?pa=hana.test%40okaxis&pn=Hana&am=450.00&cu=INR&tn=…`, and no QR shows. Taps (recorded through the Navigation API) go to `intent://pay?…#Intent;scheme=upi;package=` with `com.google.android.apps.nbu.paisa.user`, `com.phonepe.app` and `net.one97.paytm`. iPhone user agent: `gpay://upi/pay?…`, `phonepe://pay?…`, `paytmmp://pay?…`. Copy puts `hana.test@okaxis` on the clipboard, then shows "Open any UPI app, paste it and pay ₹450." With the clipboard refused, the ID appears as selectable text. Laptop (1280, no touch): QR shows, app buttons are hidden. Sideways 915×412 with touch: buttons show, no QR, no horizontal scroll. `host.spec.ts` "preview equals the guest page" passes. |
| B9 | UPI hint on new event; gone once locked | PASS | As Hana, `/host/events/new` shows the exact hint, linked to the field by `aria-describedby="upiId-hint"`. On `/host/events/E9/edit` the field is disabled, the hint is gone, and "Price and UPI ID are locked: people have already requested." shows. On an unrequested event the ID stays editable, so the hint stays, which is correct. |

## Bugs

### B1 — Terms "Not allowed" list misses IT Rules 2021 categories (severity: major, legal)
Steps: 1. Open /terms#not-allowed.
Expected: the user-agreement categories from Rule 3(1)(b) of the IT (Intermediary Guidelines) Rules 2021, which the founder asked for.
Actual: The list covers harassment, hate, obscene, harm to children, impersonation, infringement, false or misleading content, and breaking the law. It leaves out:
- pornographic, paedophilic, or invasive of another's privacy, including bodily privacy
- insulting or harassing on the basis of gender
- racially or ethnically objectionable
- money laundering or gambling
- threats to the unity, integrity, defence, security or sovereignty of India, friendly relations with foreign states, or public order
- incitement to an offence
- viruses or malicious code
"Try to break or misuse huco" is too vague to count. Rule 3(1)(b) asks for these categories to be stated to users. Related gap, minor: the Rule 3(2)(b) promise to remove intimate or impersonating images within 24 hours of a complaint isn't stated anywhere.

### B2 — Terms promises hosts a "remove members" feature that doesn't exist (severity: major, accuracy)
Steps: 1. /terms#if-you-host says "You can remove members from your events." 2. Sign in as Hana and open the dashboard.
Expected: a remove action, or wording that matches what the app does today.
Actual: No remove action exists in `src/app/host` or `src/components`. The spec plans it for 8–10 Dec. The link goes out 8 Dec with the terms already making the promise. Reword it (for example, "Tell us at hello@huco.space and we'll remove them") or ship the feature first.

### B3 — The contracting party "huco" is not a legal person (severity: major, legal)
Steps: 1. /terms#who-we-are says "These terms are an agreement between you and huco."
Expected: An unincorporated name can't be a party to a contract. The party is Aniket Chaudhary, trading as huco.
Actual: The same problem runs through other clauses:
- "huco's total liability… ₹1,000"
- "the huco name, logo and app belong to huco"
- privacy: "huco decides why and how your personal data is used" (the Data Fiduciary)

Suggested wording: "an agreement between you and Aniket Chaudhary, who runs huco ('huco', 'we')". The same definition belongs in the privacy notice.

### B4 — Retention promises have no mechanism behind them (severity: major, accuracy)
Steps: 1. Read /privacy#retention. 2. Search `supabase/migrations` for deletion jobs.
Expected: a scheduled purge, or a documented manual process, for what the notice promises:
- payment proofs deleted within 12 months at most
- email records deleted after 12 months
- deletion within 30 days of a request
Actual: There is no cron job and no deletion function for `payment-proofs`, `notification_outbox`, or account deletion. Only the outbox flush is scheduled. The DPDP Act s.8(7) makes keeping data past the stated period a breach. Two more gaps:
- `analytics_events` ("records of what you do in the app") has no retention period stated at all.
- The notice doesn't mention technical data: IP address and device or browser, which Supabase auth sessions and Vercel logs record.

### B5 — Focus ring invisible on the Lilac card link (severity: major, accessibility)
Steps: 1. Open /privacy at 375 px. 2. Press Tab twice to reach hello@huco.space in "In plain words".
Expected: a focus indicator with at least 3:1 contrast against its background (WCAG 1.4.11), as the founder's "visible focus states" asks.
Actual: The Sun ring (#FBE47A) on Lilac (#C9B6FA) is about 1.4:1 and barely visible. Screenshot: `/private/tmp/claude-501/-Users-aniketchaudhary-Workspace-serendipity-mvp-roha/7055eee5-5afe-43d5-80ad-e9dbd8f51bbd/scratchpad/qa/shots/privacy-card-focus.png`. A Deep lilac or Night ring inside `.legal-card` would fix it.

### B6 — Google section overstates use of the Google photo (severity: minor, accuracy)
Steps: 1. /privacy#google-user-data says "We use them… to show your name and photo to people at the events you join."
Actual: The app never shows the Google photo. Members upload their own photo into the private `avatars` bucket, and `welcome/page.tsx` uses only `given_name`. Supabase still stores the Google `picture` URL in `auth.users` metadata, so "we receive" is true, but "we show" isn't. Google's brand and OAuth reviewers compare stated use with actual use. Suggested wording: "we use your name to pre-fill your profile and your email to sign you in and email you; we store but don't display the Google photo".

### B7 — Print: list bullets stay light lilac on white (severity: minor)
Steps: 1. Use print emulation on /terms.
Actual: The `::marker` pseudo-element isn't matched by `.legal-doc *`, so the bullets print in Moon muted and almost disappear on paper. Screenshot: `/private/tmp/claude-501/-Users-aniketchaudhary-Workspace-serendipity-mvp-roha/7055eee5-5afe-43d5-80ad-e9dbd8f51bbd/scratchpad/qa/shots/t-print.png`.

### Other wording to review (not failing)
- Privacy, "Who sees what": "Other members see your name, photo…" is broader than the real rule. `private.can_see_profile` limits it to people at an event with you, so the notice overstates exposure. That is safe, but it's an easy win to say "people at events with you".
- Terms: "the host must refund you in full within 7 days" binds the host, but huco can't enforce it. Consider adding "if they don't, tell us; we may remove them". Hosts also can't cancel an event in the app today (no cancel action). That's fine for the terms, but the founder should know.
- Terms: a line on in-person safety that "huco doesn't check members' or hosts' identities or backgrounds" is standard and lowers risk. It isn't in the founder's list, so it's only a suggestion.
- Content licence: "You let huco show that content in the app" doesn't say whether the licence is non-exclusive, royalty-free, or ends when the content is deleted. Minor.

## Scores (minimum)
Functionality 8/10 (9) · Product depth 8/10 (7) · Design 8/10 (7) · Code quality 8/10 (7)

Functionality is below its minimum because A4 and A5 fail on specific items (B1, B5) and the legal text promises behaviour the app doesn't have (B2, B4). The app's own flows all work: pay buttons, the hint, home, guards and anchors.

## Notes for the founder
- What works is solid:
  - The pay-app buttons do exactly what was specified on Android, on an iPhone user agent, on a laptop and sideways. The copy fallback covers a refused clipboard.
  - The legal pages are clean, readable at 375 px and pass axe.
  - The homepage tagline looks good.
- Before 8 Dec, fix the text:
  - Name yourself as the contracting party (B3).
  - Complete the IT Rules list (B1).
  - Reword "remove members" (B2).
- Then either schedule the retention purges or soften the promises to what you'll actually do by hand (B4).
- B5 is a one-line CSS fix.
- None of this is legal advice. Have the final text read by an Indian lawyer before you rely on it.

---

# QA round 2 — 5 Dec 2026
Result: PASS

Re-tested the working tree at http://localhost:3000 after the fixes in `sprints/04-go-live/fixes-legal.md`. I ran a fresh Playwright pass at 375, 360 and 320 px, with axe, keyboard focus, every contents anchor and print emulation. I re-read both pages' rendered text and checked the runbook `docs/privacy-operations.md` against the migrations. `legal.spec.ts` passes 5/5 and `tsc --noEmit` is clean.

## Criteria
| # | Criterion | Result | Evidence |
|---|---|---|---|
| A4 | Terms contents, incl. IT Rules 2021 | PASS | **IT Rules list:** "Not allowed" now covers the Rule 3(1)(b) categories: gender-based insult, bodily privacy, obscene, pornographic or paedophilic content, harm to children, racially or ethnically objectionable content, infringement, false or misleading content, impersonation, money laundering or gambling, threats to India's unity, integrity, defence, security or sovereignty, relations with other countries, or public order, incitement, malware, and breaking the law. It also adds the 24-hour removal of intimate, sexual or morphed images. **Founder's other items:** the ₹1,000 cap with the carve-out, Gurugram courts, severability, "Talk to us first", 7-day refunds, and "we don't verify members' identities or run background checks". |
| A5 | Design, incl. visible focus | PASS | **Focus:** the card link's computed focus ring is a 3 px solid Deep lilac (`rgb(59, 42, 134)`), clearly visible (screenshot `shots/r2-privacy-card-focus.png`). Contents links keep the Sun ring on Night. **Width:** no horizontal scroll at 320, 360 or 375 px. **Print:** white page, with list markers, card markers included, computed `rgb(0,0,0)`. **Unchanged:** fonts, sizes and the 680 px column, as in round 1. |
| A1 | Placeholders, owner, contact | PASS (spot-check) | No `[` or `]` on either page. The "currently run by Aniket Chaudhary… not yet incorporated" sentence is on both. The only email on `/`, /privacy and /terms is hello@huco.space. |
| A2 | Grievance Officer | PASS (spot-check) | Both pages say 24 hours and 15 days and name the Data Protection Board. "30 days" appears only in the deletion line. |
| A3 | Privacy contents | PASS (spot-check) | **Still there:** Limited Use, no AI training, Mumbai, Google Workspace, nominate, phone, photo consent, no third-party tracking, emailed changes, under-18s. The summary still has 5 bullets and "community" appears nowhere. **New:** technical data and how long action records are kept. |
| A6 | Anchors, axe, headings | PASS (spot-check) | All 19 privacy and 15 terms contents links land on their sections. axe finds 0 violations on `/`, /privacy and /terms. Headings are h1 then h2 only. |
| A7 | Home and guards | PASS (spot-check) | `/` returns 200 signed out with the tagline, and axe is clean. `legal.spec.ts` covers the sign-in links. |

## Round-1 bugs
| Bug | Result | Evidence |
|---|---|---|
| B1 IT Rules categories | Fixed | See A4. |
| B2 "You can remove members" | Fixed | It now reads "tell us at hello@huco.space and we can remove them", which matches the app. |
| B3 Contracting party | Fixed | Terms: "an agreement between you and Aniket Chaudhary, who runs huco ('huco', 'we', 'us')". Privacy defines the same terms, so "we decide", the liability cap and "belong to us" now refer to a real person. |
| B4 Retention mechanism | Fixed for the pilot (see judgement) | The runbook covers daily grievances, 24-hour image removal, access and correction, account deletion step by step, monthly 12-month purges, 180-day records, and under-18s. Privacy now states the technical data and how long action records are kept. Cascades checked: deleting the auth user cascades through `profiles` to requests, payments, waves, blocks, reports and connections. `notification_outbox` cascades. `analytics_events.user_id` is `on delete set null`. |
| B5 Focus on Lilac | Fixed | See A5. |
| B6 Google photo | Fixed | It now says the email is used for sign-in and emails, the first name pre-fills the profile, and the Google photo isn't shown to anyone. That matches `welcome/page.tsx`. |
| B7 Print bullets | Fixed | Markers compute to black in print. |

**B4 judgement.** For 5–10 hosts and a few hundred members, a documented manual runbook is acceptable. Expected volume is a handful of deletion requests a month at most, and the founder is the only operator. The DPDP Act requires that the promises are kept, not that they are automated. Automate before scaling past the pilot.

These promises are still not fully covered by the runbook or the app. None of them fails the sprint, but each is worth a line in the runbook:
1. **Host account deletion is blocked by the community too, not only by events** (minor). `communities.owner_id` and `events.created_by` reference `profiles` with no cascade. Step 3 says "cancel or hand over those events", but the founder also has to move or delete the host's community, or the delete fails.
2. **Email records: 12 months covers the outbox table, not Gmail** (minor). Every notification sent from hello@huco.space through Workspace SMTP also sits in that mailbox's Sent folder: recipient address, name, event, sometimes venue. Nothing purges it. Add a Workspace retention rule (Gmail, 12 months) or a monthly step in the runbook.
3. **Payment proofs: "until the event is over and settled, and at most 12 months"** (minor). The runbook only purges at 12 months, so proofs from settled events stay up to a year. That satisfies "at most 12 months", but "until the event is over and settled" reads as earlier deletion. Either drop that phrase or add a step to purge proofs once an event is settled.
4. **Action records "lose your name"** (wording). They never held a name. They lose the user id (`on delete set null`). "lose your user id" would be exact.

## New issues
None found in the changed text. The "who sees what" wording now matches `private.can_see_profile`: people who are in the same event, plus that event's hosts. The new content licence (free, non-exclusive, store, show and resize, ends on deletion) is clear.

## Scores (minimum)
Functionality 9/10 (9) · Product depth 8/10 (7) · Design 8/10 (7) · Code quality 8/10 (7)

## Notes for the founder
- The legal pages, the public home, the pay-app buttons and the UPI hint all pass in the running app.
- Before 8 Dec, add three lines to `docs/privacy-operations.md`: the host's community in the deletion steps, a Gmail Sent-mail retention rule, and a decision on settled-event proofs. These are minutes of work and close the last gaps between the text and practice.
- This is still not legal advice. Have an Indian lawyer read the final text before you rely on it.
