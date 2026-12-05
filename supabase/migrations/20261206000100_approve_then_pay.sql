-- Sprint 05: approve first, then pay; host profiles; a richer member profile (decided 5 Dec).
--
--   requested ─host approves─▶ approved_unpaid (paid) ─guest pays─▶ payment_submitted ─host confirms─▶ in
--             └─host approves─▶ in (free)
--             └─host declines─▶ declined          (before any payment: never a refund)
--   approved_unpaid / payment_submitted ─host releases─▶ released (any payment becomes void)
--
-- Held seats: approved_unpaid, payment_submitted, in. "Writing host" = private.can_write_event.
-- Every new table or view grants its own privileges (hosted Supabase grants none by default).

-- ─── 1. Existing pay-first rows (production), before any new trigger exists ──
-- A paid `requested` row whose guest already paid (a pending payment) waits for the host
-- to confirm: payment_submitted. Everything else is untouched. The old triggers send no
-- email for this status, so nothing is queued. Kept as a function so a test can run it on
-- rows shaped like production's.

create function private.migrate_pay_first() returns integer
language sql security definer set search_path = '' as $$
  with moved as (
    update public.requests r set status = 'payment_submitted'
    where r.status = 'requested'
      and exists (select 1 from public.events e where e.id = r.event_id and e.price_paise > 0)
      and exists (select 1 from public.payments p where p.request_id = r.id and p.status = 'pending')
    returning 1
  )
  select count(*)::integer from moved;
$$;

select private.migrate_pay_first();

-- ─── 2. Profiles: pitch, weekends, host bio ─────────────────────────────────

alter table public.profiles
  add column weekends text check (weekends is null or (char_length(weekends) between 1 and 60 and btrim(weekends) <> '')),
  add column bio text check (bio is null or (char_length(bio) between 1 and 300 and btrim(bio) <> '')),
  add column show_instagram boolean not null default false;

-- The pitch (`hook`) is 90 characters from now on; older longer ones stay until edited.
alter table public.profiles add constraint profiles_pitch_90 check (hook is null or char_length(hook) <= 90) not valid;

-- ─── 3. Private social links ────────────────────────────────────────────────
-- Stored normalised by the app: an Instagram handle, a canonical LinkedIn profile URL.

alter table public.member_contacts
  add column instagram text check (instagram ~ '^[a-z0-9._]{1,30}$'),
  add column linkedin text check (linkedin ~ '^https://www\.linkedin\.com/in/[A-Za-z0-9_%-]{2,100}$');

-- Hosts read only the Instagram and LinkedIn of people who requested one of their events
-- (any status), never the phone, never across a block. There is no host policy on the
-- table itself: this definer function is the only path.
create function private.requester_link_rows()
returns table (user_id uuid, instagram text, linkedin text)
language sql stable security definer set search_path = '' as $$
  select c.user_id, c.instagram, c.linkedin
  from public.member_contacts c
  where (c.instagram is not null or c.linkedin is not null)
    and auth.uid() is not null
    and exists (
      select 1 from public.requests r
      where r.user_id = c.user_id and private.can_write_event(r.event_id)
    )
    and not private.is_blocked_pair(auth.uid(), c.user_id);
$$;

create view public.requester_links with (security_invoker = true) as
  select * from private.requester_link_rows();

-- ─── 4. Public host profiles (Verified = profiles.is_host, set only by huco) ──

create function private.host_events(p_host uuid)
returns setof uuid
language sql stable security definer set search_path = '' as $$
  select e.id from public.events e
  join public.communities c on c.id = e.community_id
  -- Events that have happened: a new host shows 0 until their first event is over.
  where e.status = 'published' and e.starts_at < now() and coalesce(e.created_by, c.owner_id) = p_host;
$$;

create function private.host_profile_rows()
returns table (user_id uuid, name text, photo_path text, pitch text, bio text, instagram text, events_hosted integer, show_ups integer)
language sql stable security definer set search_path = '' as $$
  select
    p.user_id,
    p.name,
    p.photo_path,
    p.hook,
    p.bio,
    case when p.show_instagram then c.instagram end,
    (select count(*)::integer from private.host_events(p.user_id)),
    (select count(*)::integer from public.check_ins ci where ci.event_id in (select private.host_events(p.user_id)))
  from public.profiles p
  left join public.member_contacts c on c.user_id = p.user_id
  where p.is_host and p.name is not null;
$$;

create view public.host_profiles with (security_invoker = true) as
  select * from private.host_profile_rows();

-- A verified host's saved photo is public (their profile page works signed out).
create function private.is_host_avatar(object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.user_id = private.avatar_owner(object_name) and p.photo_path = object_name and p.is_host
  );
$$;

create policy avatars_select_host on storage.objects for select to anon, authenticated
  using (bucket_id = 'avatars' and private.is_host_avatar(name));

-- The guest list gains the weekends line (never a social link).
drop view public.event_guests;
drop function private.event_guest_rows();
create function private.event_guest_rows()
returns table (event_id uuid, user_id uuid, name text, photo_path text, hook text, weekends text, shared_communities text[])
language sql stable security definer set search_path = '' as $$
  select
    r.event_id,
    p.user_id,
    p.name,
    p.photo_path,
    p.hook,
    p.weekends,
    case when p.show_shared_communities then coalesce((
      select array_agg(c.name order by c.name)
      from public.community_members theirs
      join public.community_members mine
        on mine.community_id = theirs.community_id and mine.user_id = auth.uid()
      join public.communities c on c.id = theirs.community_id
      where theirs.user_id = p.user_id and p.user_id <> auth.uid()
    ), '{}') else '{}' end
  from public.requests r
  join public.profiles p on p.user_id = r.user_id
  where r.status = 'in'
    and auth.uid() is not null
    and (private.is_in_event(r.event_id) or private.is_event_host(r.event_id))
    and not private.is_blocked_pair(auth.uid(), p.user_id);
$$;
create view public.event_guests with (security_invoker = true) as
  select * from private.event_guest_rows();

-- ─── 5. Seats: held = approved_unpaid, payment_submitted, in ────────────────

create or replace function private.event_waiting_or_in(p_event uuid) returns integer
language sql stable security definer set search_path = '' as $$
  -- Name kept from sprint 03; since sprint 05 it counts held seats.
  select count(*)::integer from public.requests
  where event_id = p_event and status in ('approved_unpaid', 'payment_submitted', 'in');
$$;

create function private.my_request_status(p_event uuid) returns text
language sql stable security definer set search_path = '' as $$
  select status::text from public.requests where event_id = p_event and user_id = auth.uid();
$$;

-- ─── 6. Pay-first retired ───────────────────────────────────────────────────

drop trigger requests_need_payment on public.requests;
drop function private.request_has_payment();
drop policy payments_insert_own on public.payments;
-- Payments are written only by submit_payment (definer), which checks everything itself.
drop trigger payments_guard on public.payments;
drop function private.guard_payment();
drop function public.request_to_join(uuid, text, text, text);

-- Paid requests need an Instagram or LinkedIn link (only the event's host sees it).
create function private.has_social_link(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.member_contacts
    where user_id = p_user and (instagram is not null or linkedin is not null)
  );
$$;

-- Runs as the caller, so every policy and trigger applies. No payment here any more.
create function public.request_to_join(p_event uuid, p_answer text default null) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  rid uuid;
  price integer;
  ans text := nullif(btrim(coalesce(p_answer, '')), '');
begin
  select price_paise into price from public.events where id = p_event;
  if price is null then
    raise exception 'this event isn''t open' using errcode = '23514';
  end if;
  if price > 0 and not private.has_social_link(auth.uid()) then
    raise exception 'add your Instagram or LinkedIn' using errcode = '23514';
  end if;
  insert into public.requests (event_id, user_id, answer)
    values (p_event, auth.uid(), ans)
    returning id into rid;
  return (select status::text from public.requests where id = rid);
end;
$$;

revoke all on function public.request_to_join(uuid, text) from public, anon;
grant execute on function public.request_to_join(uuid, text) to authenticated;

-- ─── 7. Host transitions ────────────────────────────────────────────────────

create or replace function private.guard_decision() returns trigger
language plpgsql set search_path = '' as $$
declare
  cap integer;
  paid boolean;
begin
  if current_user not in ('authenticated', 'anon') then
    return new; -- auto-approve, submit_payment (definer), the seed and the dashboard
  end if;
  if new.event_id is distinct from old.event_id or new.user_id is distinct from old.user_id
     or new.answer is distinct from old.answer or new.created_at is distinct from old.created_at then
    raise exception 'only the status can change' using errcode = '42501';
  end if;
  paid := (select price_paise > 0 from public.events where id = new.event_id);

  if old.status = 'requested' and new.status in ('approved_unpaid', 'in') then
    if (new.status = 'approved_unpaid') is distinct from paid then
      raise exception 'paid events are approved first, then paid; free events go straight in' using errcode = '23514';
    end if;
    perform private.lock_event(new.event_id);
    cap := (select capacity from public.events where id = new.event_id);
    if cap is not null and private.event_waiting_or_in(new.event_id) >= cap then
      raise exception 'the event is full' using errcode = '23514';
    end if;
    new.approved_by := 'host';
    new.approved_at := now();
  elsif old.status = 'requested' and new.status = 'declined' then
    new.approved_by := null;
    new.approved_at := null;
  elsif old.status = 'payment_submitted' and new.status = 'in' then
    new.approved_by := old.approved_by;
    new.approved_at := old.approved_at;
  elsif old.status in ('approved_unpaid', 'payment_submitted') and new.status = 'released' then
    new.approved_by := old.approved_by;
    new.approved_at := old.approved_at;
  else
    -- Names what happened, for the stale-tab message.
    raise exception 'already %', old.status using errcode = '23514';
  end if;
  return new;
end;
$$;

create or replace function private.payment_follows_request() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'in' and old.status = 'payment_submitted' then
    update public.payments set status = 'paid', confirmed_by = 'host', confirmed_at = now()
    where request_id = new.id and status = 'pending';
  elsif new.status = 'released' and old.status is distinct from 'released' then
    -- The reference stays on the row, so it can't be reused on this event.
    update public.payments set status = 'void' where request_id = new.id and status = 'pending';
  end if;
  return null;
end;
$$;

-- ─── 8. The guest pays (after approval) ─────────────────────────────────────

-- Definer: the only way a payment row is written. Locks the request row, so a release
-- racing this call ends in exactly one of the two states.
create function public.submit_payment(p_request uuid, p_reference text default null, p_screenshot text default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  ref text := nullif(regexp_replace(coalesce(p_reference, ''), '\s', '', 'g'), '');
  shot text := nullif(btrim(coalesce(p_screenshot, '')), '');
begin
  select q.id, q.user_id, q.event_id, q.status, e.price_paise into r
  from public.requests q join public.events e on e.id = q.event_id
  where q.id = p_request
  for update of q;
  if r.id is null or r.user_id is distinct from auth.uid() then
    raise exception 'payments are for your own request' using errcode = '42501';
  end if;
  if r.status not in ('approved_unpaid', 'payment_submitted') then
    raise exception 'already %', r.status using errcode = '23514';
  end if;
  if ref is null and shot is null then
    raise exception 'add the UPI reference or a screenshot' using errcode = '23514';
  end if;
  if ref is not null and ref !~ '^[0-9]{12}$' then
    raise exception 'a UPI reference is 12 digits' using errcode = '23514';
  end if;
  if shot is not null and (
    shot not like (r.event_id::text || '/' || auth.uid()::text || '/%')
    or not private.object_exists('payment-proofs', shot)
  ) then
    raise exception 'that screenshot didn''t upload' using errcode = '23514';
  end if;

  if exists (select 1 from public.payments where request_id = r.id) then
    -- Correcting the proof while the host hasn't confirmed yet.
    update public.payments set upi_reference = ref, screenshot_path = shot
    where request_id = r.id and status = 'pending';
  else
    insert into public.payments (request_id, event_id, amount_paise, upi_reference, screenshot_path)
      values (r.id, r.event_id, r.price_paise, ref, shot);
  end if;

  if r.status = 'approved_unpaid' then
    update public.requests set status = 'payment_submitted' where id = r.id;
  end if;
  return 'payment_submitted';
end;
$$;

revoke all on function public.submit_payment(uuid, text, text) from public, anon;
grant execute on function public.submit_payment(uuid, text, text) to authenticated;

-- ─── 9. Who reads what: the writing host only (cohosts paused) ──────────────

drop policy payments_select on public.payments;
create policy payments_select on public.payments for select to authenticated
  using (
    private.can_write_event(event_id)
    or exists (select 1 from public.requests r where r.id = request_id and r.user_id = (select auth.uid()))
  );

-- The UPI ID only once the host has approved you (never before: no paying first).
drop policy event_payment_details_select on public.event_payment_details;
create policy event_payment_details_select on public.event_payment_details for select to authenticated
  using (
    private.can_write_event(event_id)
    or private.my_request_status(event_id) in ('approved_unpaid', 'payment_submitted')
  );

-- Proof screenshots: uploaded only while approved and unconfirmed, into your own folder.
drop policy payment_proofs_insert_own on storage.objects;
create policy payment_proofs_insert_own on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and private.proof_owner(name) = (select auth.uid())
    and private.my_request_status(private.proof_event(name)) in ('approved_unpaid', 'payment_submitted')
  );
drop policy payment_proofs_select on storage.objects;
create policy payment_proofs_select on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (private.proof_owner(name) = (select auth.uid()) or private.can_write_event(private.proof_event(name)))
  );

-- ─── 10. Emails ─────────────────────────────────────────────────────────────

-- Updated only where the founder hasn't edited them; edited ones are left alone.
update public.email_templates
set body = E'Hi {{host_name}},\n\n{{guest_name}} wants to join {{event_title}}.\n\nSee their answer and profile, then approve or decline: {{manage_url}}'
where key = 'new_request'
  and body = E'Hi {{host_name}},\n\n{{guest_name}} wants to join {{event_title}}.{{payment_line}}\n\nApprove or decline: {{manage_url}}';

update public.email_templates
set body = E'Hi {{first_name}},\n\n{{host_name}} couldn''t fit you in to {{event_title}} this time. Thank you for asking; we hope to see you at the next one.\n\nSee what else is on: {{events_url}}'
where key = 'declined'
  and body = E'Hi {{first_name}},\n\n{{host_name}} couldn''t fit you in to {{event_title}} this time.{{refund_line}}\n\nSee what else is on: {{events_url}}';

insert into public.email_templates (key, subject, body) values
  ('approved_pay', 'You''re approved: pay to lock your seat at {{event_title}}',
   E'Hi {{first_name}},\n\n{{host_name}} approved your request for {{event_title}} on {{event_date}}.\n\nPay {{price}} to lock your seat: {{event_url}}\n\nPay within 24 hours or {{host_name}} may release your seat.'),
  ('payment_submitted', 'Payment to check: {{guest_name}}, {{event_title}}',
   E'Hi {{host_name}},\n\n{{guest_name}} sent payment for {{event_title}}.{{payment_line}}\n\nCheck your UPI app, then confirm: {{manage_url}}'),
  ('seat_released', 'Your seat at {{event_title}}',
   E'Hi {{first_name}},\n\n{{host_name}} released your seat at {{event_title}}. If you think this is a mistake, reply to this email.\n\nSee what else is on: {{events_url}}')
on conflict (key) do nothing;

create function private.queue_host_email(p_event uuid, p_template text, p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  h record;
begin
  for h in
    select m.user_id from public.events e
    join public.community_members m on m.community_id = e.community_id and m.role = 'host'
    join public.profiles p on p.user_id = m.user_id and p.is_host
    where e.id = p_event
  loop
    perform private.queue_email(h.user_id, p_template, jsonb_build_object('request_id', p_request));
  end loop;
end;
$$;

create or replace function private.queue_decision_email() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  payload jsonb := jsonb_build_object('request_id', new.id);
begin
  if new.status is not distinct from old.status then
    return null;
  end if;
  if new.status = 'approved_unpaid' then
    perform private.queue_email(new.user_id, 'approved_pay', payload);
  elsif new.status = 'payment_submitted' then
    perform private.queue_host_email(new.event_id, 'payment_submitted', new.id);
  elsif new.status = 'in' then
    perform private.queue_email(new.user_id, 'you_are_in', payload);
  elsif new.status = 'declined' then
    perform private.queue_email(new.user_id, 'declined', payload);
  elsif new.status = 'released' then
    perform private.queue_email(new.user_id, 'seat_released', payload);
  end if;
  return null;
end;
$$;

-- ─── 11. Analytics names ────────────────────────────────────────────────────

alter table public.analytics_events drop constraint analytics_events_name_check;
-- Keep in step with ANALYTICS_EVENTS in src/lib/analytics/events.ts (a test checks).
alter table public.analytics_events add constraint analytics_events_name_check check (name in (
  'page_viewed', 'tab_switched', 'sign_in_link_requested', 'sign_in_google_started', 'signed_in', 'signed_out',
  'adult_confirmed', 'adult_declined', 'profile_completed', 'profile_updated', 'photo_uploaded',
  'event_draft_saved', 'event_published', 'event_updated', 'event_preview_viewed', 'share_link_copied', 'event_page_viewed',
  'pay_started', 'upi_copied', 'request_sent', 'request_approved', 'request_declined',
  'payment_submitted', 'payment_confirmed', 'seat_released', 'socials_saved', 'host_profile_viewed'
));

-- ─── 12. Counts, privileges ─────────────────────────────────────────────────

update public.events e set spots_taken = private.event_waiting_or_in(e.id);

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated, service_role;
grant select on public.event_guests, public.host_profiles to anon, authenticated, service_role;
revoke all on public.requester_links from anon;
grant select on public.requester_links to authenticated, service_role;
