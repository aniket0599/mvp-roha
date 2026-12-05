# Keeping the privacy and terms promises (by hand, for the pilot)

`/privacy` and `/terms` make promises that nothing in the app does automatically yet. Until they're
automated, the founder keeps them using these steps. Run SQL in the huco-prod SQL editor (Supabase
dashboard). Never paste a member's data into chat or tickets.

## Every day: hello@huco.space

- **Grievances:** acknowledge within 24 hours and resolve within 15 days.
- **Intimate, sexual or morphed images:** remove within 24 hours of the complaint (Terms, "Not allowed").
- **Photo removal requests:** delete the photo from the event (host edit page or Storage), then reply.

## A member asks for a copy of their data, or a correction

1. Reply only to the email address on their account.
2. To find the account: `select id, created_at from auth.users where email = '<their email>';`
3. Send a summary of their data: their profile row, their requests, their payments with the reference
   but not the screenshot, and their show-ups. Correct anything they ask, then confirm by reply.

## A member asks to delete their account (promised: within 30 days)

1. Confirm the request came from the account's own email address. Note the date.
2. Find their user id (step 2 above).
3. If they're a host, deal with their community and its events first (hand them over or delete them).
   A host's community (`communities.owner_id`) and events (`created_by`) don't delete with the account,
   so the delete fails until they're gone.
4. In Storage, delete their files:
   - `avatars/<user id>/`
   - every `payment-proofs/<event id>/<user id>/` folder. To list them:
     `select name from storage.objects where bucket_id = 'payment-proofs' and split_part(name, '/', 2) = '<user id>';`
5. Under Authentication → Users, delete the user. This removes their profile, requests, payments, waves,
   blocks and reports. Their in-app action records stay, but with the user id cleared, so they can't be
   traced back to them.
6. Reply to confirm. Backups age out on their own within a further 30 days.

## On the 1st of every month

- Email records older than 12 months:
  `delete from public.notification_outbox where created_at < now() - interval '12 months';`
- Payment proofs older than 12 months, for events that are over: list them with
  `select name from storage.objects where bucket_id = 'payment-proofs' and created_at < now() - interval '12 months';`
  then delete those files in Storage and clear `payments.screenshot_path` on the matching rows.
- Sent emails in Gmail: delete hello@huco.space Sent mail older than 12 months, or set a Google
  Workspace retention rule (Admin console, Data retention) to do it automatically. Set the rule once
  and this step goes away.
- Removed content or accounts: records kept for an investigation are deleted after 180 days.

## Under-18s

If you learn a member is under 18, delete their account using the steps above, without waiting for a
request.

## To automate later (after the pilot)

A scheduled job for the 12-month purges, and an in-app "Delete my account" button.
