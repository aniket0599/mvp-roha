-- Sprint 04: send queued emails on a schedule.
--
-- The app sends emails right after each action (waitUntil). This job is the safety net for
-- anything that missed: a failed send waiting for its retry, or a claim that went stale.
-- Vercel Hobby crons run at most once a day, so the schedule lives in the database:
-- pg_cron wakes every minute and, only when an email is due, pg_net calls the app's
-- /api/outbox/flush with the outbox secret.
--
-- The URL and secret live in Supabase Vault, set once per project (never in git):
--   select vault.create_secret('https://huco.space/api/outbox/flush', 'outbox_flush_url');
--   select vault.create_secret('<same value as OUTBOX_SECRET in Vercel>', 'outbox_secret');
-- Without them (the local stack, CI) the job does nothing.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function private.flush_outbox_remote()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  -- Same rule as claim_outbox: due and queued, or claimed over 5 minutes ago.
  if not exists (
    select 1 from public.notification_outbox
    where channel = 'email' and send_after <= now()
      and (status = 'queued' or (status = 'sending' and claimed_at <= now() - interval '5 minutes'))
  ) then
    return;
  end if;

  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'outbox_flush_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'outbox_secret';
  if v_url is null or v_secret is null then
    return;
  end if;

  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
end;
$$;

revoke all on function private.flush_outbox_remote() from public, anon, authenticated;

-- Scheduling by name replaces an existing job of the same name, so this is safe to re-run.
select cron.schedule('flush-outbox', '* * * * *', 'select private.flush_outbox_remote()');
