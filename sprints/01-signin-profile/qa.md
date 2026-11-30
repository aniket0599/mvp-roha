# QA round 2 — 2026-11-30
Result: PASS

This round re-tests the round 1 fixes in `fixes.md`. The sprint 01 migration was edited in place.

**Setup**
- A fresh production build on :3000 with `EMAIL_SIGNIN=on`. `.next/BUILD_ID` (21:06) is newer than every source file.
- The same build started without the flag on :3100 and with `EMAIL_SIGNIN=yes` on :3101.
- The database was reset by the generator. I reset it again with `npm run db:reset` before the suites and at the end.

I reran my round 1 scripts (scratchpad `qa/`) plus new ones: `b1.cjs` for the fix, and `loop*.cjs`, which found B4. I did not edit any product code. :3100 and :3101 are stopped.

## Criteria re-verified

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Flag off closes every email path | PASS | Regression after the sign-in page change.<br>**Action replay:** on :3100 and :3101 it returns "Sign in with Google.", Mailpit stays at 18 → 18, and 0 users are created.<br>**Callback:** a valid `token_hash` on :3100 and :3101 goes to `?error=link` with no auth cookie. On :3000 it signs in.<br>**Copy:** the flag-off `?error=link` line now reads "That link has expired or was already used. Sign in with Google." With the flag on it keeps "Send a new one." |
| 2 | Google off and cancel | PASS | Regression check: the Google-off inline alert works on both builds. Cancel and a bogus `code` give "Google sign-in didn't finish. Try again." with `next` kept. The Google-on redirect is unchanged code; it was verified in round 1. |
| 4–5 | First run | PASS | Reran the whole first-run flow as Nia, starting from the UI sign-in with a Mailpit link:<br>- **Gate:** all 8 routes redirect to `/welcome`.<br>- **Decline:** gives the message, `adult_confirmed_at` stays NULL, and `adult_declined` is logged.<br>- **Sign in again:** asks the question again.<br>- **Confirm:** a double tap gives one timestamp and 1 event.<br>- **Profile step:** the errors behave as before (focus, `aria-invalid`, kept values).<br>- **Refresh:** stays on the step.<br>- **Double tap "Done":** lands on `/events/<E3>` with 1 `profile_completed`.<br>- **After saving:** back and `/welcome` go to `/events`.<br>See B4 for one back-button edge case after declining. |
| 6 | Photo rules (amended) | PASS | **In the UI:** GIF, the renamed PDF and the 6.3 MB file each give an inline error and leave 0 objects. PNG, WebP and the 4.6 MB JPEG are accepted.<br>**EXIF:** the GPS JPEG is stored as a 142 KB WebP with no Exif segment.<br>**Pending and network cut:** "Uploading…" shows and Save is disabled. With the network cut there is an inline error and the typed fields are kept.<br>**REST:** pointing `photo_path` at Maya's folder gives 23514.<br>**Storage API:** GIF gives 415 and 6 MB gives 413, as amended. A PDF declared as `image/jpeg` is still accepted, which the amended criterion allows; others can't read it unless it is the saved photo. |
| 10 | Edit | PASS | **Save with no change:** the folder is cleaned to 1 object.<br>**Replace (with emoji):** exactly 1 object, and the new signed image shows without a reload.<br>**Remove:** 0 objects, `photo_path` NULL, the initial shows.<br>**Analytics:** `profile_updated` goes up by 1 per save (including a double tap), and `photo_uploaded` only for a real upload. |
| 12 | Storage matrix | PASS | The full round 1 matrix gives the same results:<br>- Anon, Sam, Ben and Tara are denied (404) and their list is `[]`.<br>- Ravi, Hana, Omar, Cleo and Maya are allowed.<br>- Every write Sam attempts into Maya's folder gives 403, and his `remove` deletes nothing.<br>- The public path returns 400.<br>- The signed URL's expiry is 3600 s.<br>- Once Maya blocks Ravi, his sign gives 404. |
| 14 | Design and accessibility | PASS | **New member's You tab:** now has a 200px dashed Mint "Soon" stamp, tilted −8°, as the one loud thing, above the one line (screenshot `qa/c9-nia-you.png`). The stamp is `aria-hidden`, and the line carries the meaning.<br>**Stamps:** 132px with 15px text. A 60-character community name hyphenates ("Extraordinarily" now fits whole) and clamps to 3 lines with an ellipsis. 8 communities give `scrollWidth` 390, and the last action ends at y=708 above the nav at 764.<br>**axe:** 0 violations of any impact on every screen and state at 390 and 1280. Keyboard order, focus rings, 44px targets and reduced motion are unchanged from round 1. |
| 15 | Logo kit and icons | PASS | `/favicon.ico` returns 200 `image/x-icon`, a 16 and 32 px icon built from the kit's favicon. The rest is unchanged from round 1. |
| 16 | Tooling | PASS | `tsc` exits 0. Lint reports no warnings. `next build` compiles successfully on a clean copy. `test:db` passes 178/178. Playwright passes 20/20 against :3000, including the new B1 test. |

Criteria 3, 7, 8, 9, 11 and 13 are code the fixes didn't touch, and my reruns of the scripts covering them gave the same results: standing 5 → 4 on a miss with no bare streak, the 150px number is the largest text, no contact leaks, and the redirect checks hold.

## Round 1 bugs

| Bug | Status | Evidence |
|---|---|---|
| B1 Unsaved photos readable by co-attendees | Fixed | Maya picks a photo and leaves without saving. Ravi's and Hana's list then shows only `seed-maya.jpg`, and download and sign of the unsaved file are DENY. Maya can still read both, and Sam neither. After Maya saves a new photo, Ravi reads the new one and the old seed file is gone. After she removes her photo, Ravi's list is `[]`. |
| B2 New member's You tab had no loud thing | Fixed | The "Soon" stamp described under criterion 14. It is on direction: a stamp, Mint, tilted, and one line. |
| B3 Storage accepts a mislabelled non-image | Closed by contract amendment | Criterion 6 now matches what Storage can enforce. A REST user can still point their own `photo_path` at a mislabelled file in their own folder; the only effect is a broken image on their own profile. |

## New finding (not blocking)

### B4 — The back button can hit "too many redirects" after a decline and a second sign-in (severity: minor)
Steps (Chromium, deterministic; script `qa/loop2.cjs`):
1. Nia signs in and taps "I'm not". She is signed out.
2. In the same tab she opens `/you`, which redirects to `/sign-in?next=/you`.
3. She signs in again (callback), and `/welcome` asks again. She taps "I'm 18 or older".
4. She presses back.

Expected: a page (sign-in or welcome).

Actual: `ERR_TOO_MANY_REDIRECTS`. `/sign-in?next=/you` gives a live 307 to `/you`. Then the browser reuses the cached 307 for `/you` (to `/sign-in?next=/you`) from step 2, and the two bounce forever.

Cause: the middleware's redirect responses carry no `Cache-Control`, and Chrome reuses cached redirects on back and forward. With the cache disabled over CDP, the same steps land correctly on `/welcome?next=%2Fyou`, and replaying the cookie with `fetch` shows the server answering correctly.

I could not reproduce it on the common paths:
- share link, then sign-in, then `/welcome`, then back
- sign out, then `/you`, then sign in, then back

Those re-request the page fresh, so I'm rating it minor.

Fix (one line, sprint 02 is fine): set `Cache-Control: no-store` on every redirect `redirectTo` returns in `src/middleware.ts`, and on the callback's redirects.

## Scores (minimum)
Functionality 9/10 (9) · Product depth 8/10 (7) · Design 8/10 (7) · Code quality 8/10 (7)

- **Functionality 9:** all 16 criteria pass in the running app. B1 is closed with database tests. B4 is an edge case off the main paths.
- **Product depth 8:** first run, edit and photo handling cover the real states: errors, pending, network loss, stale tabs and double taps.
- **Design 8:** the "Soon" stamp fixes the weakest screen and makes it the most inviting one for a newcomer. Stamps now meet the type floor. Every screen is clean on axe.
- **Code quality 8:** reads are tight in the database (owner folder, or only the saved photo for viewers). The tests grew to 178 pgTAP and 20 Playwright.

## Notes for the founder
- Sprint 01 passes. The generator can commit on `sprint/01-signin-profile`.
- One small fix to schedule: B4, adding `no-store` on redirects.
- Still yours before 6 Dec: one real Google sign-in round trip with your OAuth client (founder decision 1). Then the sprint 04 steps in the contract: switch off the Supabase Email provider, leave `EMAIL_SIGNIN` unset on Vercel, set the redirect allow-list, and apply the bucket migration.

---

# QA round 1 — 2026-11-30
Result: FAIL

Tested on branch `sprint/01-signin-profile`. The build is uncommitted in the working tree.

**Setup**
- Production build on :3000 with `EMAIL_SIGNIN=on`. I confirmed `.next/BUILD_ID` is newer than every source file.
- The same build started twice more: on :3100 with `EMAIL_SIGNIN=` (flag off) and on :3101 with `EMAIL_SIGNIN=yes`.
- Local Supabase with Mailpit.
- Playwright (Chromium) at 390×844, and at 1280×800 where the contract says so. Separate browser contexts for each person.
- API checks with real sessions for Hana, Omar, Maya, Ravi, Tara, Sam, Ben, Cleo, Nia and a fresh user. SQL as postgres.
- For criterion 2 I enabled Google in `supabase/config.jsonc` with dummy credentials and restarted the stack. Afterwards I restored the file (`git status` is clean for it) and restarted again; `/auth/v1/settings` reports `google:false`.
- At the end I ran `npm run db:reset` to restore the seed, and stopped :3100 and :3101.

My scripts are in the session scratchpad under `qa/`. I did not edit any product code.

## Criteria

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Sign-in screen; flag off closes every email path | PASS | **Screen:** `/sign-in` has the wordmark `<img alt="huco">` inside the `h1`, one line, and "Continue with Google".<br>**HTML:** :3000 has `type="email"` and "Email me a link". :3100 (unset) and :3101 (`yes`) have neither.<br>**Action replay:** I captured the send-link action from :3000 (aborted before it sent) and replayed it to :3100 and :3101. Both return `{"status":"error","message":"Sign in with Google."}`. Mailpit stayed at 45 → 45 messages, and there are 0 `auth.users` rows for the replayed address.<br>**Callback:** a valid `token_hash` on :3100 and :3101 gives 307 to `/sign-in?error=link` with no auth cookie. The same kind of link on :3000 signs in and lands on `/you`.<br>**Flag on:** sprint 00's A9 tests in `auth.spec.ts` pass, and Nia signed in through the real form and a Mailpit link. |
| 2 | Google on, Google off, cancel | PASS | **Google on (dummy client):** the button navigates to `127.0.0.1:54321/auth/v1/authorize?provider=google&redirect_to=http://localhost:3000/auth/callback?next=%2Fevents%2Fe0…03`, with a PKCE `code_challenge` and `prompt=select_account`. That URL returns 302 to `accounts.google.com` with `redirect_uri=…/auth/v1/callback`. The same holds on :3100, the flag-off build. With `next=//evil.example`, `redirect_to` carries `next=/events`. I did not sign in to Google. With the dummy client, Google's own `invalid_client` page loaded.<br>**Google off:** the alert "Google sign-in isn't available right now. Try again soon." appears, the URL stays on `/sign-in`, and there is no JSON page. Same on :3100.<br>**Cancel:** `/auth/callback?error=access_denied…&next=/events/abc` lands on `/sign-in?error=google&next=%2Fevents%2Fabc` with "Google sign-in didn't finish. Try again.", on both builds. A bogus `?code=` gives the same result. |
| 3 | Signed-in `/sign-in` and same-site `next` | PASS | **Sam on `/sign-in`:** the five sprint 00 open-redirect values all land on `/events`, and `next=/waves` lands on `/waves`.<br>**Through `/welcome`:** a callback with `next=//evil.example` goes to `/welcome?next=%2Fevents`, and four hostile `next` values all render the hidden field as `/events`. When I tampered the hidden field to `//evil.example` before saving, the save still landed on `/events`. |
| 4 | 18+ gate, confirm, decline | PASS | **Sign-in:** Nia signed in through the UI with `next=/events/<E3>` and landed on `/welcome?next=…E3` with "Are you 18 or older?".<br>**Gate:** `/events`, `/waves`, `/you`, `/you/edit`, `/host`, `/host/apply`, `/events/<E3>` and `/` all go to `/welcome?next=<that path>`.<br>**Decline:** lands on `/sign-in?error=adult&next=…E3` with "huco is for people 18 and over." `adult_confirmed_at` stays NULL and one `adult_declined` row is logged. `/you` then goes to `/sign-in?next=%2Fyou`.<br>**Sign in again:** the question is asked again.<br>**Confirm:** a double tap gives one timestamp and one `adult_confirmed`. Confirming again from a second tab that was open before the confirm keeps the first timestamp, and the count stays 1. |
| 5 | Profile step, errors, `next`, double tap, after-state | PASS | **Screen:** "Who's coming?" with a photo control, First name and One interesting thing on one screen.<br>**Empty save:** both errors show (`role="alert"`), both fields get `aria-invalid`, and focus goes to `#name`.<br>**Whitespace-only name:** the name error shows and the interesting thing is kept.<br>**41 characters** (maxlength removed): "Keep it to 40 characters.", and both fields are kept.<br>**Interesting thing only missing:** focus goes to `#hook`.<br>**Refresh:** stays on the profile step, and `/events` and `/you` are still gated.<br>**Double tap "Done" with `"  Nia  "`:** lands on `/events/<E3>` (the member 404 at the right URL, as agreed). The database holds `[Nia]`, trimmed, with exactly 1 `profile_completed` and 0 `profile_updated`.<br>**After saving:** back goes to `/events`, and `/welcome` goes to `/events`. |
| 6 | Photo rules | **FAIL** (one sub-check, minor) | **In the UI:** GIF gives "Choose a JPEG, PNG or WebP photo." A PDF renamed `.jpg` gives "That file isn't a photo we can read." A 6.3 MB JPEG gives "Choose a photo under 5 MB." Each leaves 0 objects. PNG, WebP and a 4.6 MB JPEG are all accepted.<br>**EXIF:** a 2400×1800 JPEG carrying GPS EXIF is stored as `avatars/<nia>/<uuid>.webp` (142 KB) with no `Exif` segment.<br>**Pending and network cut:** while the upload is held, the button reads "Uploading…" and Save is disabled. With the network cut there is an inline error, both typed fields are kept, and the earlier photo still renders (no broken image).<br>**REST:** setting `photo_path` to Maya's folder gives 23514.<br>**Direct Storage API as Nia:** GIF gives 415 and 6 MB gives 413, but **the PDF uploaded with `contentType: image/jpeg` is accepted** (see B3). |
| 7 | You tab: photo or initial, alt, largest number, no contacts | PASS | **Maya:** her photo renders with `alt="Maya"`. The largest computed font size is 150px on "5". No phone or email anywhere in the HTML.<br>**Nia (no photo):** "N" on a Sun circle, `role="img"` with `aria-label="Nia"`. |
| 8 | Maya's standing; live from check-ins; break tests | PASS | **Stamps:** 5 show-ups. "Sunday Supper / Streak 3 / Regular" and "Board Game Night / Streak 1". Regular is a text pill, not colour alone.<br>**Live:** deleting her E1 check-in shows 4, the C1 stamp shows no streak (no "0") and loses Regular. Restoring it restores both.<br>**Not stored:** `member_standing` is a view (`relkind v`), and no table has `show_ups`, `streak` or `is_regular` columns.<br>**Break tests:** a 60-character community name plus 8 communities give `scrollWidth` 390 (1280 at desktop), and the last action ends at y=708 above the nav at 764. Long names are clamped to 3 lines (see N3). |
| 9 | Empty state | PASS (but see B2) | Nia sees "Your first stamp comes at the door." with no number and no zeros. |
| 10 | Edit: prefill, replace, remove, analytics | PASS | **Prefill:** `/you/edit` opens with the saved values.<br>**Save with no change:** the folder is cleaned to 1 object, and `profile_updated` goes up by 1.<br>**Replace photo with emoji name and hook:** exactly 1 object and `photo_path` updated. The You tab shows the new image (a new signed URL that loads) without a hard reload. `photo_uploaded` goes up by 1.<br>**Remove photo and save:** 0 objects, `photo_path` NULL, the initial "N" shows, and `photo_uploaded` does not change.<br>**Double tap Save:** `profile_updated` goes up by 1.<br>**Empty name in edit:** inline error. |
| 11 | No phone or email reaches others | PASS | **Ravi and Hana, with their own JWTs:** `profiles`, `member_standing`, `event_guests`, `communities`, `community_members` and `check_ins` contain neither `maya@huco.test` nor `98100`. `member_contacts` returns `[]`. `rpc/standing_rows`, `rpc/can_see_profile` and `rpc/get_user_email` return 404. GraphQL's schema has no contacts type, and querying contacts errors ("pg_graphql extension is not enabled").<br>**Page HTML** for Ravi and Hana on `/you`, `/you/edit`, `/events`, `/waves`, `/host` and `/welcome`: no hits.<br>**Maya** reads her own `member_contacts` row, and Sam reads only his. |
| 12 | Storage matrix | PASS | **Denied (404 "Object not found") for download and sign:** anon, Sam, Ben and Tara. Their `list` of Maya's folder returns `[]`.<br>**Allowed:** Ravi, Hana, Omar (host of C2 events she requested), Cleo and Maya.<br>**Sam writing:** upload into Maya's folder, overwrite, update, and `move` own→Maya are 403. `remove` returns `[]` and the file survives. Uploading to the bucket root, `<sam>/../<maya>/…` or a nested `<sam>/a/b.png` is 403.<br>**Public path:** `/object/public/avatars/…` returns 400.<br>**Signed URL:** made with Ravi's session, `exp − iat = 3600`.<br>**Block after the fact:** once Maya blocks Ravi, his sign gives 404. Unblocking restores it.<br>Unsaved uploads are exposed; see B1. |
| 13 | Analytics | PASS | **New events:** `adult_confirmed`, `adult_declined`, `profile_completed`, `profile_updated` and `photo_uploaded` all have a user id, and all props are `{}`.<br>**`signed_in`:** `{"method":"email"}`.<br>**No personal data:** a regex over every `analytics_events.props` for `huco.test`, `@`, `98100`, `Nia` or `Yamuna` returns 0 rows.<br>**Allow-list:** as `authenticated`, inserting `profile_deleted` fails `analytics_events_name_check`. The allow-list sync unit test passes. |
| 14 | Design and accessibility | **FAIL** | Everything checked passes except one rule:<br>- **axe:** 0 serious or critical (and 0 of any impact) on `/sign-in` (with and without error), welcome 18+, the welcome profile step (with and without errors), `/you` for Maya and for a new user, and `/you/edit` (with and without errors), at both 390 and 1280. `scrollWidth` equals the viewport everywhere.<br>- **Keyboard:** tab order is logical and every stop has a 3px outline. "I'm 18 or older" works by keyboard (Enter).<br>- **Targets:** every control is at least 44px; the only flags were labels and the sr-only email label.<br>- **Inputs:** `autocomplete="given-name"` on the name.<br>- **Motion:** 0 running animations with reduced motion.<br>- **Long values:** a 40-character name and 70 emoji in the interesting thing do not overflow.<br>**The failure:** the direction's "one loud thing per screen" is not met on **`/you` for a new member** (B2). |
| 15 | Signed-out redirects; logo kit; installability | PASS | **Signed out:** `/welcome` gives 307 to `/sign-in?next=%2Fwelcome`, and `/you/edit` to `/sign-in?next=%2Fyou%2Fedit`.<br>**Logo kit:** all 8 files in `public/brand/` are byte-identical (`cmp`) to `design/brand/huco-logo/` and served as 200 with the right types. The manifest has the 192, 512 and maskable 512 icons. `<link>` tags exist for the SVG favicon, the 32px PNG and the 180px apple-touch-icon.<br>**Old route:** `/icons/icon-192.png` returns 404 and is no longer referenced (the service worker now caches `/brand/icon-192.png`, cache `huco-shell-v2`).<br>**Installability:** CDP `getInstallabilityErrors` returns `[]`, the manifest has no errors, and the service worker controls the page. `design/brand/` is committed. |
| 16 | Tooling and tests | PASS | `typecheck` exits 0. `lint` reports no warnings. `next build` succeeds on a clean copy of the tree, built outside the repo so the running server was not disturbed. The client bundle contains neither the service-role key nor `EMAIL_SIGNIN`. `test:db` passes 174/174. Playwright passes 19/19 against :3000 after `db:reset`; I ran it without `CI=true`, because CI mode tries to start its own server on the busy :3000. |

## Bugs

### B1 — Photos someone picked but never saved can be read by co-attendees and hosts (severity: major, privacy)
Steps:
1. As Maya, open `/you/edit` and choose a photo. It uploads straight away to `avatars/<maya>/<uuid>.webp`.
2. Change your mind and leave without saving (go to Events).
3. As Ravi (same event), call `storage.from('avatars').list('<maya id>')`, then download the extra file. Do the same as Hana.

Expected: only the photo Maya saved, her `profiles.photo_path`, is readable by others. A photo she picked and abandoned stays private to her, and is cleaned up.

Actual: Ravi's list returns `["9217d562-….webp", "seed-maya.jpg"]`, and both Ravi and Hana download the unsaved photo (106 KB). The file stays until Maya next saves her profile, which may be never.

Why it matters: the person picked a photo and backed out, often because it was the wrong one. huco promised them their profile is what they chose. This only takes the API, but it is the kind of leak a pilot can't afford.

Fix direction:
- Restrict `avatars_select_visible` to the saved photo: owner, or `name = (select photo_path from profiles where user_id = private.avatar_owner(name))` and `can_see_profile`. This also stops others listing the folder.
- Optionally, delete the previous unsaved upload when a new one is picked.
- Add pgTAP tests for an unsaved object (owner can read it; Ravi cannot).

### B2 — A new member's You tab has no loud thing (severity: major, design; fails criterion 14)
Steps:
1. Complete first run as a new member (for example Nia).
2. Open `/you` at 390×844.

Expected: the direction's rule 4, one loud thing per screen, and rule 3, standing is stamps. On 8 Dec every member starts here with zero show-ups, so this is the You tab most of the pilot sees in week one.

Actual: a 72px avatar, a 44px name, one muted 17px line ("Your first stamp comes at the door."), two quiet buttons, and about 500px of empty Night (screenshot `qa/c9-nia-you.png`). Nothing is loud, and there is nothing to want. The copy is good; the screen isn't.

Fix direction: make the unearned stamp the loud thing. For example, one 120px dashed or outlined Mint stamp, tilted like the real ones, with the existing line beside or under it. That keeps "no bare zeros" and gives the screen its one loud thing. Keep it to one sentence.

### B3 — The Storage API accepts a non-image declared as `image/jpeg` (severity: minor; fails one sub-check of criterion 6)
Steps:
1. As Nia, `storage.from('avatars').upload('<nia>/fake.jpg', <PDF bytes>, { contentType: 'image/jpeg' })`.

Expected (contract 6): the bucket rejects files that the UI would reject.

Actual: `OK`. The bucket checks the declared type and size (GIF gives 415, 6 MB gives 413) but does not look at the bytes. The UI is fine, because `createImageBitmap` rejects the file and the canvas re-encode means every real upload is a fresh WebP.

Harm is low: the file sits in the uploader's own folder, and as a profile photo it shows as a broken image only on their own profile.

Fix direction: either amend criterion 6 to say "the bucket enforces declared type and size; content is guaranteed by the browser re-encode" (I'd accept this), or check the saved object's first bytes in `saveProfile` before accepting `photo_path`. Note that once B1 is fixed, an unsaved bad file is unreadable to others anyway.

## Notes (not blocking)

- **N1:** the flag-off build with `?error=link` still says "Send a new one.", though there is no email form. Production reaches this only from a bare `/auth/callback`. Suggested copy: "That sign-in didn't work. Try again."
- **N2** (coordinator's question): with `EMAIL_SIGNIN=on`, a Google error renders inside the email form, above the email field (`qa/c2-cancel-3000.png`). It reads as if the email field caused it. This is local and CI only, so it's acceptable. The flag-off placement, above the Google button, is right.
- **N3:** stamp text is 12–14px; the direction asks for 15–18px Figtree. Long community names break mid-word at 120px ("Extraordinaril/y Long…"), because `overflow-wrap:anywhere` and `line-clamp-3` together chop words. The full name stays in the DOM for screen readers. Consider 15px with `hyphens:auto` and a 2-line clamp.
- **N4:** `/favicon.ico` returns 404. Browsers use the `<link>` icons, but some crawlers and old clients ask for `.ico`. A one-line fix: copy `favicon-32.png` there, or add a rewrite.
- **N5:** Ravi, who can read Maya's photo, can `copy` it into his own folder and set it as his avatar. That is no worse than downloading and re-uploading it, so this is a note for reports and blocks later, not a bug.
- **N6** (coordinator's questions, all fine):
  - `/welcome` after first run going to `/events`, not `next`, matches the contract.
  - The full-screen 18+ `h1` works well: it is the one loud thing, and both buttons are 52px pills.
  - `/events/<id>` showing "Wrong door." is correct for now, but a host's shared link lands there after sign-up until sprint 03 ships. It must exist before 8 Dec.
- **N7:** with `CI=true`, the Playwright config refuses to reuse a running server. Locally that means the server on :3000 has to be stopped first. CI starts its own, so this is fine.

## Scores (minimum)
Functionality 8/10 (9) · Product depth 8/10 (7) · Design 6/10 (7) · Code quality 8/10 (7)

- **Functionality 8:** every flow works in the running app, including the hard edges: flag off on all three paths, Google off and cancel, stale tabs, double taps, network cuts and hostile `next` values. It drops below 9 because of the B1 privacy hole and the B3 sub-check.
- **Product depth 8:** real loading, error and empty states throughout, and `next` survives the whole first run. The photo flow (re-encoding, EXIF stripped, one file kept) is better than most production apps.
- **Design 6:** sign-in, 18+, the profile step and Maya's You tab are on direction and pass axe cleanly. But the screen most pilot members see first, an empty You tab, breaks "one loud thing" (B2), and stamp text sits below the type scale (N3).
- **Code quality 8:** the limits are enforced in the database and match the form. The bucket is created in a migration. The flag is read per request and fails closed. 174 pgTAP and 19 Playwright tests. Signed URLs are made with the viewer's session only. B1 is a policy gap, not sloppiness.

## Notes for the founder
- **Sprint 01 fails round 1 on two things the generator can fix in under an hour:**
  - A storage policy that lets co-attendees read photos someone picked but didn't save (B1).
  - A flat You tab for brand-new members (B2). Everyone sees it on 8 Dec.
- **B3** needs your call or mine on wording; I recommend amending the criterion rather than adding code.
- **Google:** the redirect to Google is correct, with PKCE, `prompt=select_account` and the right callback. The full round trip still depends on your real OAuth client test by 1 Dec (founder decision 1).
