# Legal pages: fixes after QA round 1 (5 Dec 2026)

| Bug | Fix |
|---|---|
| **B1** IT Rules 2021 categories missing | "Not allowed" now lists all of them: gender-based insult, bodily privacy, pornographic or paedophilic content, racially or ethnically objectionable content, money laundering and gambling, threats to India's sovereignty or public order, incitement, and malware. It adds the 24-hour removal of intimate, sexual or morphed images. |
| **B2** terms said hosts can remove members (no such feature) | Now: "If someone makes your event unsafe or breaks these terms, tell us at hello@huco.space and we can remove them." |
| **B3** an unincorporated name was the contracting party | Terms: "an agreement between you and Aniket Chaudhary, who runs huco ('huco', 'we', 'us')". Privacy defines the same, so "we decide why and how…", the liability cap and the brand line all refer to him. |
| **B4** retention promises had nothing behind them; technical data not mentioned | `docs/privacy-operations.md` is the founder's runbook: daily grievance and 24-hour image checks, access and correction, account deletion step by step (storage files, then the auth user; cascades checked in the migrations), monthly 12-month purges with SQL, the 180-day records, and under-18s. Privacy now covers technical data (IP address and browser type from the sign-in and hosting providers) and how long action records are kept (while the account is open, then kept without the user id). |
| **B5** Sun focus ring at about 1.4:1 on the Lilac card | `.legal-card a:focus-visible` uses Deep lilac (6.3:1). Checked: computed outline `rgb(59, 42, 134) solid`. |
| **B6** said the Google photo is shown | It isn't. Privacy now says the email is used for sign-in and emails, the first name pre-fills the profile, and the Google photo isn't shown to anyone. The summary drops "photo from Google". |
| **B7** print bullets nearly invisible | `.legal-doc li::marker` is black in print. Checked in a print screenshot. |

Notes also addressed:
- "Who sees what" is narrowed to people going to the same events.
- The terms add "We don't verify members' identities or run background checks."
- The content licence now says it is free and non-exclusive, covers storing, showing and resizing, and ends when the content or the account is deleted.

Checks: typecheck and lint are clean. `legal.spec.ts` passes 5/5.

## After round 2 (passed), the evaluator's 4 notes

1. **Deleting a host:** the runbook now says to deal with their community (`communities.owner_id`) and events first.
2. **Gmail Sent folder:** the monthly step now deletes Sent mail older than 12 months, or sets a Workspace retention rule. Privacy now says "Emails we sent you, and our records of them: 12 months".
3. **Payment proofs:** now "at most 12 months after the event", which matches the runbook's 12-month purge.
4. **Action records:** now "unlinked from your account and can't be traced back to you" (they held a user id, never a name).
