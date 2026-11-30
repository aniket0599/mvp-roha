# Sprint 01 — Sign-in with Google and profile with standing

Status: agreed (evaluator, 2026-11-30); amended by founder decisions (30 Nov): phone field dropped

Dates: 30 Nov–1 Dec 2026. Read `docs/spec.md` (v0.3), `docs/architecture.md` (still v0.1: see "Depends on architecture" below), `docs/design-direction.md` and `design/brand/huco-logo/README.md` first. Built on sprint 00 (tables, RLS, session middleware, app shell).

## Plan change (30 Nov)

- **Google is the only sign-in for the pilot.** The email sign-in link is switched off, not deleted: it stays behind a server-side flag `EMAIL_SIGNIN=on`, which is unset in production and set only on the local stack and in CI, where Google can't run. Tests and the evaluator sign in through it locally.
- **How the flag works (evaluator review):** it is read on the server at request time (not `NEXT_PUBLIC_`, not baked in at build), so one `npm run build` behaves both ways depending on how `npm run start` is launched. It fails closed: only the exact value `on` enables it. When off, (a) `/sign-in` renders no email form, (b) the send-link server action refuses, and (c) `/auth/callback` refuses `token_hash` email links. The app flag alone does not stop anyone calling Supabase's own `/auth/v1/otp` with the anon key, so production also needs the Supabase Email provider switched off (added to the sprint 04 founder steps below).
- The Supabase email templates are no longer a founder step (sprint 00 founder step 5 is dropped). The files stay in `supabase/templates/` for the local test path.
- Notification emails (welcome and the rest) are sprint 03.

## What will be built

- **Designed sign-in screen** (`/sign-in`): the huco wordmark from the logo kit (the lilac wordmark on the Night page; accessible name "huco"), one short line, and a "Continue with Google" button. Before sending anyone to Google, the server checks the Supabase auth settings (`/auth/v1/settings`, `external.google`); if Google is off it shows an inline error rather than sending the browser to Supabase's raw JSON error page. With `EMAIL_SIGNIN=on`, the email-link form appears below it; without the flag the form is absent and the server action refuses to send links.
- **Logo kit in the app:** the app icons, apple-touch-icon, favicon and manifest icons switch from the generated "h" stamp to the files in `design/brand/huco-logo/` (copied into `public/brand/`).
- **18+ confirmation** on first sign-in (`/welcome`): "I'm 18 or older" sets `profiles.adult_confirmed_at`; "I'm not" signs the person out and explains, in one line, that huco is for adults. Until confirmed, every member and host route sends the person to `/welcome`, keeping their `next` path.
- **Profile form** (`/you/edit`, and as the second step of `/welcome`): first name (required, trimmed, 1–40 characters), one interesting thing (required, trimmed, 1–140), photo (optional but prompted; JPEG, PNG or WebP up to 5 MB, uploaded to a private Supabase Storage bucket `avatars` under the person's own folder). No phone field (founder decision 4). Until name and the interesting thing are filled, member routes send the person to `/welcome`. After saving, the person lands on their original `next` path (for example the event a host shared), otherwise Events.
  - Every field has a visible short label. The direction's "no labels above content" applies to content, not to form inputs; accessibility wins.
  - Photos are re-encoded in the browser (canvas to JPEG or WebP, longest side at most 1080px) before upload. This strips EXIF, including GPS location, and keeps uploads small on mobile data. Each upload gets a new file name so caches never show the old photo.
  - If anything is prefilled from Google, it is `given_name` only, never the family name or the Google photo.
- **Database limits match the form (one migration):** `profiles.name` at most 40 and not blank when set; `hook` at most 140 and not blank when set; `profiles.photo_path` null or starting with `<user_id>/`. `member_contacts` is unchanged (no UI uses it this sprint).
- **Bucket in a migration:** `avatars` is created by a migration (`storage.buckets`, `public = false`, `file_size_limit` 5 MB, `allowed_mime_types` JPEG, PNG and WebP), not in `config.jsonc` or the dashboard, so production gets the same rules.
- **You tab** shows the profile and standing: photo, name, the interesting thing; show-ups as the biggest number on the screen; passport stamps, one per community, with the community name, the streak and a Regular mark; an empty state when there are no show-ups. Edit and sign out are quiet actions.
- **Standing** read from `member_standing` (sprint 00), never stored.
- **Storage policies:** a person can upload, replace and delete only files in `avatars/<their user id>/`; a photo is readable by anyone who can see that profile (`private.can_see_profile`), and by nobody signed out. Photos are shown through signed URLs created with the viewer's own session (never the service role), valid for at most 1 hour.
- **Analytics:** `adult_confirmed`, `adult_declined`, `profile_completed`, `profile_updated`, `photo_uploaded` added to the allow-list (TypeScript and database, one migration). `profile_completed` fires once per person ever; later saves are `profile_updated`. Props never hold a phone number, email, name or the interesting thing's text.

## Not in this sprint

Events, requests, payments, notification emails (sprint 03), check-in flows, waves, the host app beyond the sprint 00 placeholder, the `show_shared_communities` setting (sprint 08). Standing shows seeded check-ins only.

## Seed additions

The seed gains:

- Maya with a photo and check-ins in two communities. **C1:** 3 published past events in the last 8 weeks, all attended: 3 show-ups, streak 3, Regular. **C2:** 3 published past events; she attended the first, missed the second and attended the latest: 2 show-ups, streak 1, not Regular. That makes 5 show-ups in total, and it tests the streak reset. Maya is a `community_members` row in C2. The seed puts her photo in storage with a small script (for example `npm run seed:storage`, run after `db reset`), because `seed.sql` cannot upload a file.
- Nia (`nia@huco.test`), brand new: no name, no interesting thing, no photo, `adult_confirmed_at` null.

All sprint 00 pgTAP tests must still pass against the new seed.

## Acceptance criteria

All run on the local stack with `EMAIL_SIGNIN=on`, at 390×844 unless stated.

**Sign-in**

1. `/sign-in` shows the wordmark (accessible name "huco"), one short line and "Continue with Google". **Flag off:** the same production build started without `EMAIL_SIGNIN` (and once with `EMAIL_SIGNIN=yes`) has no email field in the HTML. Replaying the send-link server action (captured from a flag-on run) returns an error, Mailpit stays empty, and no `auth.users` row is created. Opening a valid `token_hash` link at `/auth/callback` does not sign in. **Flag on:** the email form appears below the Google button, and sprint 00's A9 still passes.
2. **Google on** (enabled on the local stack with dummy credentials): "Continue with Google" sends the browser to Supabase `/auth/v1/authorize?provider=google` with `redirect_to` = this site's `/auth/callback?next=<same-site path>`. The evaluator checks this URL and the 302 to `accounts.google.com`; it does not sign in to Google. **Google off:** an inline error on `/sign-in` with `role="alert"`, with no navigation to a JSON error page. **Cancelled or failed Google sign-in:** `/auth/callback?error=access_denied&error_description=…` lands on `/sign-in` with a Google-specific line (not "link expired"), and `next` is kept. The full Google round trip is checked by the founder (see open questions) and on production in sprint 04.
3. Signed-in visitors to `/sign-in` go to their `next` path or Events. `next` accepts same-site paths only (the five sprint 00 open-redirect attempts still land on Events), including when `next` is carried through `/welcome`.

**First run**

4. Nia signs in with `next=/events/<E3 id>` and lands on `/welcome` with the 18+ question. `/events`, `/waves`, `/you`, `/you/edit`, `/host` and `/events/<id>` all redirect to `/welcome` until she confirms. Confirming sets `adult_confirmed_at`; a double tap, or back then confirming again, keeps the first timestamp and logs exactly one `adult_confirmed`. Declining signs her out (a later `/you` goes to `/sign-in`), shows the one-line explanation on `/sign-in`, leaves `adult_confirmed_at` null and logs `adult_declined`. Signing in again asks the question again.
5. After confirming, `/welcome` shows the profile step: two required fields, plus an optional photo, on one screen, with no other steps. Required-field errors (empty, whitespace only, over the limit) are inline, set `aria-invalid`, are announced, and move focus to the first error, and the other fields keep what was typed. Saving without a photo is allowed. Refreshing on the profile step stays on it. Saving lands on `/events/<E3 id>`, her original `next`. A double tap saves once and logs one `profile_completed`. Afterwards, `/welcome` and the back button go to Events, not back into the flow. Until the required fields are saved, member routes still redirect to `/welcome`.
6. **Photo:** JPEG, PNG and WebP up to 5 MB are accepted. A GIF, a PDF renamed to `.jpg`, and a 6 MB file show an inline error and upload nothing. The same files sent straight to the Storage API as Nia are rejected by the bucket where it can tell: a disallowed declared type (GIF) and over 5 MB. Storage does not sniff content, so a non-image declared as `image/jpeg` is stopped by the app, which decodes and re-encodes every photo before upload; others only ever read the saved photo (round 1 fix B1). (Amended after QA round 1, B3.) The stored object is at `avatars/<her user id>/…` and has no EXIF GPS (checked with a phone JPEG that carries GPS). While uploading, a pending state shows and Save cannot submit a half-finished upload. With the network cut mid-upload there is an inline error, the typed fields are kept, and no broken image is shown. Setting `profiles.photo_path` to another person's folder over REST fails.

**Profile and standing**

7. The You tab shows the photo (or the name's first letter on a Sun circle when there is none; the image has the person's name as its alt text), name, the interesting thing and standing. The show-ups number has the largest computed font size of any text on the screen. Phone is not shown on the You tab, and neither is email.
8. Maya's You tab shows 5 show-ups. There is a C1 stamp with the community name, streak 3 and a Regular mark, and a C2 stamp with streak 1 and no Regular mark. Regular is never shown by colour alone. Changing her check-ins in the database (as postgres) changes the display on reload. If she misses C1's latest event, the C1 stamp shows no streak, not a bare "0". No standing value is stored in a table: `member_standing` is still a view, and no new columns are added. **Break tests:** a 60-character community name and 8 communities stay inside 390px, with no horizontal scroll.
9. Nia, with no show-ups, sees a welcoming one-line empty state in place of the number and stamps, with no bare zeros.
10. `/you/edit` opens prefilled and changes the name, the interesting thing, and the photo. After replacing the photo, `avatars/<id>/` holds exactly one object and the You tab shows the new photo without a hard reload. Removing the photo leaves zero objects and the initial shows. Each save logs one `profile_updated`, and `photo_uploaded` is logged only for an actual upload.

**Privacy**

11. Maya's phone and email never reach another person. As Ravi (in the same event) and as Hana (her host), they appear in no page HTML Ravi or Hana can load, and in no PostgREST response (`profiles`, `member_contacts`, `member_standing`, `event_guests`, `/rpc/*`) or GraphQL response with their session. Maya can read her own `member_contacts` row, and nobody else can, Hana included.
12. **Storage, through the Storage API with each person's session:**
    - Sam cannot upload to, overwrite, move into or delete from `avatars/<Maya's id>/`, or upload outside his own folder (the bucket root, `../`).
    - Reading or signing Maya's photo is denied to anon (signed out), to Sam (stranger), to Ben (blocked pair) and to Tara (approved but not in).
    - It is allowed for Ravi (in the same event) and Hana (her host).
    - `/storage/v1/object/public/avatars/…` fails, since the bucket is not public.
    - A signed URL's expiry is at most 1 hour.
    - After Maya blocks Ravi in the database, Ravi can no longer sign her photo.

**Quality**

13. Every new analytics event is written once per action with the person's user id. `signed_in` records `method` (`email` locally, `google` on Google). No new event's props contain a phone number, email, name or interesting-thing text (checked by SQL over `analytics_events`). A direct insert of a name not on the allow-list fails (sprint 00 rule extended), and the TypeScript and database lists stay in sync (the sprint 00 unit test).
14. **Design and accessibility.** `/sign-in`, `/welcome` (both steps), `/you` (Maya and Nia) and `/you/edit` work at 390×844 and at 1280×800 with no horizontal scroll. They follow `docs/design-direction.md`: one loud thing per screen, at most one short sentence, Night background, stamps for standing, no all-caps labels, no middle-dot strings. Every control can be reached and used by keyboard with a visible focus ring. Targets are at least 44px, text contrast is at least 4.5:1, and inputs have the right `type`, `inputmode` and `autocomplete` (`given-name`). Reduced motion is respected. axe finds no serious or critical violations on each screen, including with errors showing. Long values (a 40-character name, a 140-character interesting thing, emoji) do not overflow. A database rejection always shows an inline message, never a raw error or a 500.
15. **Signed out:** `/welcome` and `/you/edit` redirect to `/sign-in?next=…`. **Logo kit:** the favicon, the apple-touch-icon and the manifest icons (including the maskable one) are served from `public/brand/` and are byte-identical to `design/brand/huco-logo/`. The old generated "h" stamp route is no longer referenced. sprint 00's A16 installability check still passes.
16. `npm run typecheck`, `lint`, `build`, `test:db` and `test:e2e` pass. New pgTAP tests cover the storage policies (owner, stranger, blocked, anon), the new column limits and the analytics names. No phone field appears on any screen. New Playwright tests cover the flag off and on, the first-run flow (confirm, decline, `next` carried through) and the profile form (errors and photo).

## Carried over (not blocking this sprint)

From sprint 00 Part B, now checked on production in sprint 04: hosted project, Google sign-in, green GitHub CI run on main. Email from hello@huco.space moves to sprint 03 (Workspace SMTP).

Added to the sprint 04 founder steps by this review:

- In the hosted Supabase project, switch **off** the Email provider (or at least email sign-ups and magic links). Otherwise anyone with the public anon key can create accounts through `/auth/v1/otp`, and once SMTP is connected those emails are sent from hello@huco.space.
- Leave `EMAIL_SIGNIN` unset on Vercel for both Production and Preview.
- Add `https://<app domain>/**` to Authentication → URL Configuration. Google's `redirect_to` carries `?next=` and needs it (sprint 00 N3).
- Apply the `avatars` bucket migration, and check that the bucket is private.

## Depends on architecture (still v0.1)

`docs/architecture.md` is still v0.1, and the founder will paste a revision. These parts of this contract rely on it or go beyond it. If the revision disagrees, the revision wins and the contract is amended before building:

- Sign-in: v0.1 says "Google and email sign-in link … custom SMTP". This contract is Google-only, with email behind `EMAIL_SIGNIN`.
- Storage: v0.1 names Storage but has no bucket layout or read rule. This contract fixes the private `avatars` bucket, the `<user_id>/` folders, reads through `can_see_profile`, and signed URLs valid for at most 1 hour.
- Who sees a profile: criterion 12 uses "in" (paid, for paid events), as decided in sprint 00 round 2. v0.1's table still says "approved attendees" in places, and its request statuses (`approved` and `in`) differ from spec v0.3 (`requested`, `in`, `declined`).
- Phone: `member_contacts` exists, with owner-only access, as in v0.1. No screen collects a phone in this sprint.

## Evaluator review (30 Nov 2026)

Agreed after these changes:

- **Flag made testable and closed on all paths:** it is read at runtime and fails closed, and when off the callback also refuses email links. The test runs one build started both ways. I added the sprint 04 step to switch off Supabase's own Email provider, because without it the app flag is cosmetic in production.
- **Google criterion made testable without signing in to Google:** the evaluator checks the authorize URL and the redirect, the "Google off" check goes through `/auth/v1/settings` (today the button would land on Supabase's raw JSON 400), and cancel/error returns get their own message (today they show "link expired").
- **The `next` path is carried through `/welcome`:** the original said saving lands on Events, which would lose the event a host shared, the main way people arrive on 8 Dec.
- **18+:** spelled out the double tap, decline, sign-out and sign-in-again cases. "Under a minute" is replaced by a measurable single profile step.
- **Privacy additions:** EXIF/GPS is stripped from photos, signed URLs are created by the viewer and expire, `photo_path` cannot point into another person's folder, analytics props carry no personal data, and the phone label says only huco sees it.
- **Database limits match the form:** `name` was 60 in the database and 40 in the form, and the phone check was loose. The bucket's size and type limits now live in a migration, so they hold in production.
- **Seed:** C2 now actually tests the streak reset (2 show-ups, streak 1). Total show-ups go from 4 to 5. Storage seeding needs a script.
- **Added:** the storage matrix (Tara, Ben, anon, the public URL, block after the fact), a "no bare 0 streak" check, break tests for long names and many communities, the signed-out redirect for the new routes, logo kit checks, visible form labels (an accessibility exception to "no labels"), and a criterion split so the CI tooling is criterion 16.
- **Nothing cut:** everything here is P0 (sign-in and profile with standing). `show_shared_communities` and the welcome email stay out (sprints 08 and 03).

## Founder decisions (30 Nov 2026)

1. **Google before 6 Dec:** yes. The founder creates the Google OAuth client in testing mode, with themselves as a test user, and does one real sign-in round trip by 1 Dec.
2. **Logo kit:** commit `design/brand/` as the source; the app serves copies from `public/brand/`.
3. **18+ decline:** accepted as is for the pilot. Someone who declines can sign in again and answer again.
4. **Phone:** dropped for now. The profile has no phone field; the pilot's messages are email. The number is asked for when WhatsApp arrives. `member_contacts` stays in the schema, unused.
5. **CLAUDE.md:** the generator updates it to the 30 Nov plan.
