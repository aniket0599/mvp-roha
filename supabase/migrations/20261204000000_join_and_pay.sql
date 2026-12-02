-- Sprint 03: join and pay.
-- Decisions (2 Dec): flat price; proof is a UPI reference or a screenshot; nothing is held
-- before a request is sent; paid events always need the host's approval; refund, then
-- decline; emails from "huco" via editable templates.

-- The new enum values below are used by functions in this same migration.
set check_function_bodies = off;

-- ─── Payments: flat price, proof, refunds ─────────────────────────────────

drop index public.payments_unique_pending_amount;
alter type public.payment_status add value 'refunded';
alter type public.outbox_status add value 'sending' before 'sent';

-- Proof (a reference or a screenshot) is required of every payment a member sends
-- (guard_payment below); older seed payments predate it.
alter table public.payments add column screenshot_path text;

-- One payment can't be claimed by two guests.
create unique index payments_unique_reference on public.payments (event_id, upi_reference)
  where upi_reference is not null;

-- ─── Paid events always need approval ─────────────────────────────────────

create function private.guard_paid_approval() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.price_paise > 0 and new.approval = 'auto' then
    raise exception 'paid events need the host''s approval' using errcode = '23514';
  end if;
  return new;
end;
$$;

update public.events set approval = 'host' where price_paise > 0 and approval = 'auto';
create trigger events_paid_approval before insert or update of price_paise, approval on public.events
  for each row execute function private.guard_paid_approval();

-- ─── Helpers ──────────────────────────────────────────────────────────────

create function private.event_waiting_or_in(p_event uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.requests where event_id = p_event and status in ('requested', 'in');
$$;

create function private.first_run_done(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where user_id = p_user and adult_confirmed_at is not null and name is not null and hook is not null
  );
$$;

-- ─── Spots taken (people waiting or in), public so the page can say "All spots are taken"
-- before anyone pays. Kept by a trigger; it is a count only, never who.

alter table public.events add column spots_taken integer not null default 0;

create function private.recount_spots() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ev uuid := coalesce(new.event_id, old.event_id);
begin
  update public.events set spots_taken = private.event_waiting_or_in(ev) where id = ev;
  return null;
end;
$$;

create trigger requests_recount_spots after insert or update of status or delete on public.requests
  for each row execute function private.recount_spots();

-- ─── Requests: who may send one, and when ─────────────────────────────────

create function private.event_for_request(p_event uuid)
returns table (status public.event_status, starts_at timestamptz, capacity integer)
language sql security definer set search_path = '' as $$
  -- Locks the event row until the request's transaction ends, so two people can't take
  -- the last spot at the same moment.
  select status, starts_at, capacity from public.events where id = p_event for update;
$$;

-- Runs for every new request from the app (as the caller, so the seed and the dashboard
-- are exempt like the other guards).
create function private.guard_new_request() returns trigger
language plpgsql set search_path = '' as $$
declare
  e record;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  select * into e from private.event_for_request(new.event_id);
  if e.status is distinct from 'published' then
    raise exception 'this event isn''t open' using errcode = '23514';
  end if;
  if e.starts_at is null or e.starts_at <= now() then
    raise exception 'this event has happened' using errcode = '23514';
  end if;
  if private.can_write_event(new.event_id) or private.is_event_host(new.event_id) then
    raise exception 'hosts don''t request their own events' using errcode = '42501';
  end if;
  if private.has_request(new.event_id, new.user_id) then
    -- Checked before capacity: a retry by someone who already holds the last spot is a
    -- duplicate (the app treats it as sent), not "all spots are taken" (QA round 1, B4).
    raise exception 'already requested' using errcode = '23505';
  end if;
  if not private.first_run_done(new.user_id) then
    raise exception 'finish your profile first' using errcode = '42501';
  end if;
  if e.capacity is not null and private.event_waiting_or_in(new.event_id) >= e.capacity then
    raise exception 'all spots are taken' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger requests_guard_new before insert on public.requests
  for each row execute function private.guard_new_request();

-- A paid-event request can't exist without its payment (checked at commit).
create function private.request_has_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('requested', 'in')
     and exists (select 1 from public.events where id = new.event_id and price_paise > 0)
     and not exists (select 1 from public.payments where request_id = new.id) then
    raise exception 'a paid request needs its payment' using errcode = '23514';
  end if;
  return null;
end;
$$;

create constraint trigger requests_need_payment after insert on public.requests
  deferrable initially deferred
  for each row execute function private.request_has_payment();

-- Free events with approval off: in at once.
create function private.auto_approve() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Only requests sent by someone signed in; rows written by the seed or the dashboard
  -- (no auth.uid()) are left as written.
  if auth.uid() is not null and exists (
    select 1 from public.events where id = new.event_id and approval = 'auto' and price_paise = 0
  ) and new.status = 'requested' then
    update public.requests set status = 'in', approved_by = 'auto', approved_at = now() where id = new.id;
  end if;
  return null;
end;
$$;

create trigger requests_auto_approve after insert on public.requests
  for each row execute function private.auto_approve();

-- Host decisions: only requested → in or declined, only the decision columns, never past capacity.
create function private.guard_decision() returns trigger
language plpgsql set search_path = '' as $$
declare
  cap integer;
  going integer;
begin
  if current_user not in ('authenticated', 'anon') then
    return new; -- auto-approve (definer) and the dashboard
  end if;
  if new.event_id is distinct from old.event_id or new.user_id is distinct from old.user_id
     or new.answer is distinct from old.answer or new.created_at is distinct from old.created_at then
    raise exception 'only the decision can change' using errcode = '42501';
  end if;
  if old.status <> 'requested' then
    raise exception 'this request was already decided' using errcode = '23514';
  end if;
  if new.status not in ('in', 'declined') then
    raise exception 'a request can only be approved or declined' using errcode = '23514';
  end if;
  if new.status = 'in' then
    perform private.lock_event(new.event_id);
    cap := (select capacity from public.events where id = new.event_id);
    going := private.event_going_count(new.event_id);
    if cap is not null and going >= cap then
      raise exception 'the event is full' using errcode = '23514';
    end if;
    new.approved_by := 'host';
    new.approved_at := now();
  else
    new.approved_by := null;
    new.approved_at := null;
  end if;
  return new;
end;
$$;

create function private.lock_event(p_event uuid) returns void
language sql security definer set search_path = '' as $$
  select 1 from public.events where id = p_event for update;
$$;

create trigger requests_guard_decision before update on public.requests
  for each row execute function private.guard_decision();

-- The payment moves with its request, in the same transaction.
create function private.payment_follows_request() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'in' and old.status is distinct from 'in' then
    update public.payments set status = 'paid', confirmed_by = new.approved_by, confirmed_at = now()
    where request_id = new.id and status = 'pending';
  elsif new.status = 'declined' and old.status is distinct from 'declined' then
    update public.payments set status = 'refunded' where request_id = new.id and status = 'pending';
  end if;
  return null;
end;
$$;

create trigger requests_payment_follows after update of status on public.requests
  for each row execute function private.payment_follows_request();

-- ─── Payments sent by members ─────────────────────────────────────────────

create function private.object_exists(p_bucket text, p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from storage.objects where bucket_id = p_bucket and name = p_name);
$$;

create function private.guard_payment() returns trigger
language plpgsql set search_path = '' as $$
declare
  r record;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  select q.user_id, q.event_id, e.price_paise into r
  from public.requests q join public.events e on e.id = q.event_id
  where q.id = new.request_id;
  if r.user_id is distinct from auth.uid() then
    raise exception 'payments are for your own request' using errcode = '42501';
  end if;
  if new.method = 'upi' and new.upi_reference is null and new.screenshot_path is null then
    raise exception 'add the UPI reference or a screenshot' using errcode = '23514';
  end if;
  if new.upi_reference is not null and new.upi_reference !~ '^[0-9]{12}$' then
    raise exception 'a UPI reference is 12 digits' using errcode = '23514';
  end if;
  if new.amount_paise <> r.price_paise then
    raise exception 'the amount must be the event''s price' using errcode = '23514';
  end if;
  if new.screenshot_path is not null and (
    new.screenshot_path not like (new.event_id::text || '/' || auth.uid()::text || '/%')
    or not private.object_exists('payment-proofs', new.screenshot_path)
  ) then
    raise exception 'that screenshot didn''t upload' using errcode = '23514';
  end if;
  if new.status <> 'pending' or new.confirmed_by is not null then
    raise exception 'a new payment is pending' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger payments_guard before insert on public.payments
  for each row execute function private.guard_payment();

-- ─── Policies ─────────────────────────────────────────────────────────────

-- Members: a request and its payment, in one call to request_to_join (below).
drop policy requests_insert_own on public.requests;
create policy requests_insert_own on public.requests for insert to authenticated
  with check (
    user_id = (select auth.uid()) and status = 'requested'
    and approved_by is null and approved_at is null
  );

create policy payments_insert_own on public.payments for insert to authenticated
  with check (
    status = 'pending' and confirmed_by is null and confirmed_at is null
    and exists (select 1 from public.requests r where r.id = request_id and r.user_id = (select auth.uid()))
  );

-- Hosts decide. Sprint 00's host policies let cohosts change any column; replaced.
drop policy requests_update_host on public.requests;
drop policy payments_update_host on public.payments;
create policy requests_update_host on public.requests for update to authenticated
  using (private.can_write_event(event_id)) with check (private.can_write_event(event_id));

-- ─── The one call that sends a request ────────────────────────────────────

-- Runs as the caller, so every policy and trigger above applies. One transaction: a paid
-- request is never left without its payment.
create function public.request_to_join(
  p_event uuid,
  p_answer text default null,
  p_reference text default null,
  p_screenshot text default null
) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  rid uuid;
  price integer;
  ref text := nullif(regexp_replace(coalesce(p_reference, ''), '\s', '', 'g'), '');
  ans text := nullif(btrim(coalesce(p_answer, '')), '');
begin
  select price_paise into price from public.events where id = p_event;
  if price is null then
    raise exception 'this event isn''t open' using errcode = '23514';
  end if;
  insert into public.requests (event_id, user_id, answer)
    values (p_event, auth.uid(), ans)
    returning id into rid;
  if price > 0 then
    if ref is not null and ref !~ '^[0-9]{12}$' then
      raise exception 'a UPI reference is 12 digits' using errcode = '23514';
    end if;
    if ref is null and p_screenshot is null then
      raise exception 'add the UPI reference or a screenshot' using errcode = '23514';
    end if;
    insert into public.payments (request_id, event_id, amount_paise, upi_reference, screenshot_path)
      values (rid, p_event, price, ref, p_screenshot);
  end if;
  return (select status::text from public.requests where id = rid);
end;
$$;

revoke all on function public.request_to_join(uuid, text, text, text) from public, anon;
grant execute on function public.request_to_join(uuid, text, text, text) to authenticated;

-- ─── Payment screenshots ──────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- <event id>/<user id>/<file>
create function private.proof_event(object_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case
    when object_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9._-]+$' then split_part(object_name, '/', 1)::uuid
  end;
$$;

create function private.proof_owner(object_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case
    when object_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9._-]+$' then split_part(object_name, '/', 2)::uuid
  end;
$$;

create function private.has_request(p_event uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.requests where event_id = p_event and user_id = p_user);
$$;

create policy payment_proofs_insert_own on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and private.proof_owner(name) = (select auth.uid())
    and not private.has_request(private.proof_event(name), (select auth.uid()))
  );
create policy payment_proofs_select on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (private.proof_owner(name) = (select auth.uid()) or private.is_event_host(private.proof_event(name)))
  );

-- ─── Emails: templates and the outbox ─────────────────────────────────────

alter table public.notification_outbox
  add column last_error text,
  add column sent_at timestamptz,
  add column claimed_at timestamptz;

create table public.email_templates (
  key text primary key,
  subject text not null,
  body text not null,
  updated_at timestamptz not null default now()
);

alter table public.email_templates enable row level security;
revoke all on public.email_templates, public.notification_outbox from anon, authenticated;

create trigger email_templates_touch before update on public.email_templates
  for each row execute function private.touch_updated_at();

-- Defaults; the founder edits them in the Supabase dashboard. {{placeholders}} are filled at
-- send time; a blank line starts a new paragraph.
insert into public.email_templates (key, subject, body) values
  ('welcome', 'Welcome to huco, {{first_name}}',
   E'Hi {{first_name}},\n\nYou''re on huco. Small events, the same faces, real friends.\n\nSee what''s on: {{events_url}}'),
  ('request_received', 'Request sent: {{event_title}}',
   E'Hi {{first_name}},\n\nYour request to join {{event_title}} on {{event_date}} is with {{host_name}}. We''ll email you when {{host_name}} decides.\n\n{{event_url}}'),
  ('new_request', 'New request for {{event_title}}',
   E'Hi {{host_name}},\n\n{{guest_name}} wants to join {{event_title}}.{{payment_line}}\n\nApprove or decline: {{manage_url}}'),
  ('you_are_in', 'You''re in: {{event_title}}',
   E'Hi {{first_name}},\n\n{{host_name}} let you in to {{event_title}}.\n\nWhen: {{event_date}}\nWhere: {{venue_name}}, {{address}}\n\nWhat to expect: {{what_to_expect}}\n\nSee who''s going: {{event_url}}'),
  ('declined', 'About {{event_title}}',
   E'Hi {{first_name}},\n\n{{host_name}} couldn''t fit you in to {{event_title}} this time.{{refund_line}}\n\nSee what else is on: {{events_url}}');

-- Queues an email. Payloads hold ids, never email addresses.
create function private.queue_email(p_user uuid, p_template text, p_payload jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.notification_outbox (user_id, channel, template, payload)
  values (p_user, 'email', p_template, p_payload);
$$;

-- Welcome: the first time a profile becomes complete.
create function private.queue_welcome() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.adult_confirmed_at is not null and new.name is not null and new.hook is not null
     and (old.adult_confirmed_at is null or old.name is null or old.hook is null) then
    perform private.queue_email(new.user_id, 'welcome', '{}'::jsonb);
  end if;
  return null;
end;
$$;

create trigger profiles_queue_welcome after update on public.profiles
  for each row execute function private.queue_welcome();

-- Request received (member) and new request (the event's hosts), when approval is on.
create function private.queue_request_emails() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  h record;
begin
  if not exists (select 1 from public.events where id = new.event_id and approval = 'host') then
    return null;
  end if;
  perform private.queue_email(new.user_id, 'request_received', jsonb_build_object('request_id', new.id));
  for h in
    select m.user_id from public.events e
    join public.community_members m on m.community_id = e.community_id and m.role = 'host'
    join public.profiles p on p.user_id = m.user_id and p.is_host
    where e.id = new.event_id
  loop
    perform private.queue_email(h.user_id, 'new_request', jsonb_build_object('request_id', new.id));
  end loop;
  return null;
end;
$$;

create trigger requests_queue_emails after insert on public.requests
  for each row execute function private.queue_request_emails();

-- You're in, or declined.
create function private.queue_decision_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'in' and old.status is distinct from 'in' then
    perform private.queue_email(new.user_id, 'you_are_in', jsonb_build_object('request_id', new.id));
  elsif new.status = 'declined' and old.status is distinct from 'declined' then
    perform private.queue_email(new.user_id, 'declined', jsonb_build_object('request_id', new.id));
  end if;
  return null;
end;
$$;

create trigger requests_queue_decision after update of status on public.requests
  for each row execute function private.queue_decision_email();

-- The sender claims rows atomically, so two senders never send the same email.
-- Service role only; stale claims (a crash mid-send) are retried after 5 minutes.
create function public.claim_outbox(p_limit integer default 20) returns setof public.notification_outbox
language sql security definer set search_path = '' as $$
  update public.notification_outbox o
  set status = 'sending', attempts = o.attempts + 1, claimed_at = now()
  where o.id in (
    select id from public.notification_outbox
    where channel = 'email' and send_after <= now()
      -- A claim is stale only if it was *claimed* over 5 minutes ago (a crash mid-send);
      -- send_after says nothing about when a row was claimed (QA round 1, B1).
      and (status = 'queued' or (status = 'sending' and claimed_at <= now() - interval '5 minutes'))
    order by created_at
    limit p_limit
    for update skip locked
  )
  returning o.*;
$$;

revoke all on function public.claim_outbox(integer) from public, anon, authenticated;
grant execute on function public.claim_outbox(integer) to service_role;

update public.events e set spots_taken = private.event_waiting_or_in(e.id);

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated, service_role;

-- ─── Analytics names ──────────────────────────────────────────────────────

alter table public.analytics_events drop constraint analytics_events_name_check;
-- Keep in step with ANALYTICS_EVENTS in src/lib/analytics/events.ts (a test checks).
alter table public.analytics_events add constraint analytics_events_name_check check (name in (
  'page_viewed', 'tab_switched', 'sign_in_link_requested', 'sign_in_google_started', 'signed_in', 'signed_out',
  'adult_confirmed', 'adult_declined', 'profile_completed', 'profile_updated', 'photo_uploaded',
  'event_draft_saved', 'event_published', 'event_updated', 'event_preview_viewed', 'share_link_copied', 'event_page_viewed',
  'pay_started', 'upi_copied', 'request_sent', 'request_approved', 'request_declined'
));
