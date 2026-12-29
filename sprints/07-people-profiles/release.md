# Sprint 07 release order (huco-prod)

The order matters. If the second migration arrives before the app, every member without a birthday is refused when they request an event, with nowhere to add one.

1. **Email members** about the privacy change (birthday, interests, what you do, prompt answer, bio). `/privacy` promises an email before a material change takes effect. Founder sends or approves it.
2. Apply `20261224000000_people_profiles.sql` only. It adds tables and one column; the current app keeps working.
3. Merge and deploy the app. Check `/privacy` shows the new date, sign in, and see "About you."
4. Apply `20261224000100_require_details.sql`. From now on a new request needs a birthday and an interest. Requests already made are not affected.
5. Smoke test: an existing account sees the gate once, saves, requests a free event, and withdraws or is declined.

`supabase db push` applies every pending file at once, so for step 2 move the second file aside, push, and put it back for step 4.

To undo: run the down steps in the comments of the second file, redeploy the previous app, then run the down steps of the first. The first deletes the birthdays, interests and prompt answers collected since.

**Previews:** a preview needs a database with the first migration. It does not need anything on huco-prod.

## Must go out with sprint 07: the request privacy fix (founder, 29 Dec)

A request made in someone else's name gives different errors, which can reveal whether that person asked to join, or is going to, an event. The parked `waves` table's errors reveal who was marked at an event, and blocks. The founder chose to fix this with sprint 07, not as a separate release before it.

- [x] Before release: put both fixes on the 07 branch, in `20261224000100_require_details.sql` (step 4): the identity check at the top of `guard_new_request`, and the revoke on `waves`. Both are written and tested in sprint 08's `20261229000000_who_came.sql`, sections 1 and 2, which can safely run again later.
- [x] Matching database tests are in `20_rules` and `65_request_privacy`.
- [ ] Apply it to huco-staging again.
- [ ] After step 4 on production: check that a request in another person's name gets "requests are for yourself".
