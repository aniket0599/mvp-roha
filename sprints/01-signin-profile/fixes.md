# Sprint 01 fixes

## Round 1 (after qa.md round 1, 30 Nov 2026)

The sprint 01 migration was edited in place: it has never been applied to a hosted project.

| Bug | Fix | Proof |
|---|---|---|
| **B1** major, privacy: a photo picked but not saved (the browser uploads on pick) was listable and readable by anyone who could see the profile | Reads split into two policies. `avatars_select_own`: the owner reads their whole folder. `avatars_select_visible`: everyone else reads only the object at the owner's `profiles.photo_path` (new `private.is_saved_avatar`), and only if `can_see_profile` allows it. Unsaved files are still cleaned up on the owner's next save | `30_profile_storage.test.sql`: Ravi and Hana see only the saved photo, Maya sees both files. `profile.spec.ts` "a photo picked but not saved…": Ravi and Hana list only `seed-maya.jpg` and can't sign the unsaved file |
| **B2** major, design: a new member's You tab had no loud thing | An unearned stamp: a 200px dashed Mint circle reading "Soon", tilted like the real stamps, above the one line "Your first stamp comes at the door." (no bare zero) | Screenshot of a new member's You tab; `smoke.spec.ts` checks the empty-state line |
| **B3** minor: Storage accepts a non-image declared as `image/jpeg` | Criterion 6 amended, as the evaluator recommended: the bucket rejects disallowed declared types and sizes; content is checked by the app, which decodes and re-encodes every photo; others only read the saved photo (B1) | Contract criterion 6 |

Notes also fixed:

- N: with the flag off, `?error=link` now says "Sign in with Google." instead of "Send a new one."
- N: stamp text is 15px (the direction's floor), stamps are 132px to fit it, and long community names break with hyphens instead of mid-word.
- N: `/favicon.ico` served (16 and 32 px, from the logo kit's favicon).
- N: `CI=true` makes Playwright start its own server; without `CI` it reuses one already on :3000. That is intended (CI builds then serves; locally the dev server is reused).

Checks after the fixes: typecheck and lint clean, build passes, `npm run test:db` passes, and `CI=true npx playwright test` passes 20/20.

## Carried to sprint 02

- **B4** (QA round 2, minor): a back press after decline → `/you` → sign in again can loop on a cached redirect (`ERR_TOO_MANY_REDIRECTS`). Fix: `Cache-Control: no-store` on redirects in `src/middleware.ts` and `/auth/callback`.
- The event page at `/events/<id>` must exist before the link goes out on 8 Dec (shared links land there).
