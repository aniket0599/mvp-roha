# Sprint 05 fixes after QA round 1 (5 Dec 2026)

| Bug | Fix |
|---|---|
| **B1** (criterion 21) the browser cut emoji at half the limit (HTML `maxLength` counts UTF-16 units) | `ProfileForm` drops `maxLength` and cuts by code points as you type, for name, pitch, weekends and bio, the same count Postgres uses. `profile.spec.ts` now types 60 emoji into the pitch and 50 into weekends, and all of them are kept. |
| **B2** "groups hosted" counted upcoming events | `private.host_events` counts only published events that have happened. The label is now "events hosted". The migration was edited in place; it isn't on production yet. |
| **B3** the "Approved: awaiting payment" count floated apart at 375 px | Dashboard group headings are inline text, so the count follows the last word when the title wraps. |

Checks: `test:db` 365/365 and Playwright 51/51 on a fresh seed; typecheck and lint are clean.
