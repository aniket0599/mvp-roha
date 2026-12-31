-- Sprint 08, part A: the host marks who came, and nobody learns where someone is or will be.
--
-- Additive: no table or column is dropped, no row is changed. Apply before the app.
--
-- Down (put the previous app back first). Marks stay. Three things stay on purpose, because
-- undoing them would reopen a leak: the identity check at the top of guard_new_request, the
-- revoke on waves, and marks staying private until the morning after (check_ins_select,
-- standing_rows, host_profile_rows). The sprint 07 app works with all of them.
--   drop policy check_ins_delete_host on public.check_ins;
--   drop trigger check_ins_stamp on public.check_ins;
--   drop function private.stamp_check_in();
--   delete from public.analytics_events where name in ('guest_marked_came', 'guest_mark_removed');
--   alter table public.analytics_events drop constraint analytics_events_name_check;
--   then add it again with the list in 20261224000000_people_profiles.sql, section 6.
-- The file can be run again after that: everything it creates is replaced, not duplicated.

-- ─── 1. Requests: refuse someone else's name before saying anything about them ───

create or replace function private.guard_new_request() returns trigger
language plpgsql set search_path = '' as $$
declare
  e record;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  -- First, and always the same: this runs before the insert policy, and every check below
  -- would otherwise tell a stranger whether this person has asked, is in, or has a birthday.
  if new.user_id is distinct from auth.uid() then
    raise exception 'requests are for yourself' using errcode = '42501';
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
  if not private.details_done(new.user_id) then
    raise exception 'add your birthday and interests' using errcode = '42501';
  end if;
  if e.capacity is not null and private.event_waiting_or_in(new.event_id) >= e.capacity then
    raise exception 'all spots are taken' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- ─── 2. Waves are parked: nobody writes them ────────────────────────────────
-- Their errors told any member who had been marked at an event, and named a block.

revoke insert, update, delete, truncate on public.waves from anon, authenticated;

-- ─── 3. Marks open to others at 6 am India time, the morning after ──────────

create or replace function private.marks_open(p_starts_at timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(
    now() >= (((p_starts_at at time zone 'Asia/Kolkata')::date + 1) + time '06:00') at time zone 'Asia/Kolkata',
    false
  );
$$;

create or replace function private.event_marks_open(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e
    where e.id = p_event and e.status = 'published' and private.marks_open(e.starts_at)
  );
$$;

drop policy if exists check_ins_select on public.check_ins;
create policy check_ins_select on public.check_ins for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_event_host(event_id)
    or (
      private.is_in_event(event_id)
      and private.event_marks_open(event_id)
      and not private.is_blocked_pair((select auth.uid()), user_id)
    )
  );

-- ─── 4. The event's writing host marks, and takes a mark back ───────────────

create or replace function private.can_mark_came(p_event uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_write_event(p_event) and exists (
    select 1
    from public.events e
    join public.requests r on r.event_id = e.id
    where e.id = p_event and e.status = 'published' and e.starts_at <= now()
      and r.user_id = p_user and r.status = 'in'
  );
$$;

drop policy if exists check_ins_insert_host on public.check_ins;
create policy check_ins_insert_host on public.check_ins for insert to authenticated
  with check (private.can_mark_came(event_id, user_id));

drop policy if exists check_ins_delete_host on public.check_ins;
create policy check_ins_delete_host on public.check_ins for delete to authenticated
  using (private.can_write_event(event_id));

-- The database sets when and how, whatever is sent. Marks can't be edited, only taken back.
create or replace function private.stamp_check_in() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.checked_in_at := now();
    new.method := 'host';
  end if;
  return new;
end;
$$;

drop trigger if exists check_ins_stamp on public.check_ins;
create trigger check_ins_stamp before insert on public.check_ins
  for each row execute function private.stamp_check_in();

revoke all on public.check_ins from anon, authenticated;
grant select, insert, delete on public.check_ins to authenticated;
grant select on public.check_ins to anon;

-- ─── 5. Standing: the same marks, the same moment, guests included ──────────
-- Joining an event never adds anyone to community_members, so counting only its rows left
-- guests at 0. You see every community you came to; others see what they saw before.
-- An event where nobody was marked says nothing about who missed it, so it breaks no streak.

create or replace function private.standing_rows()
returns table (user_id uuid, community_id uuid, show_ups integer, streak integer, is_regular boolean)
language sql stable security definer set search_path = '' as $$
  with past as (
    select e.id, e.community_id, e.starts_at,
           row_number() over (partition by e.community_id order by e.starts_at desc, e.id) as rn
    from public.events e
    where e.status = 'published' and private.marks_open(e.starts_at)
      and exists (select 1 from public.check_ins c where c.event_id = e.id)
  ),
  attended as (
    select c.user_id, p.community_id, p.rn, p.starts_at
    from public.check_ins c join past p on p.id = c.event_id
  ),
  people as (
    select m.user_id, m.community_id from public.community_members m where private.can_see_profile(m.user_id)
    union
    select a.user_id, a.community_id from attended a where a.user_id = auth.uid()
  )
  select
    m.user_id,
    m.community_id,
    (select count(*) from attended a where a.user_id = m.user_id and a.community_id = m.community_id)::integer,
    coalesce(
      (select min(p.rn) - 1 from past p
        where p.community_id = m.community_id
          and not exists (select 1 from attended a where a.user_id = m.user_id and a.community_id = p.community_id and a.rn = p.rn)),
      (select count(*) from past p where p.community_id = m.community_id)
    )::integer,
    (select count(*) from attended a
      where a.user_id = m.user_id and a.community_id = m.community_id
        and a.starts_at >= now() - interval '56 days') >= 3
  from people m;
$$;

-- A host's public page: guests' show-ups at their events, from the same moment.
create or replace function private.host_profile_rows()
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
    (select count(*)::integer
      from public.check_ins ci
      join public.events e on e.id = ci.event_id
      where private.marks_open(e.starts_at) and ci.event_id in (select private.host_events(p.user_id)))
  from public.profiles p
  left join public.member_contacts c on c.user_id = p.user_id
  where p.is_host and p.name is not null;
$$;

-- ─── 6. Analytics names ─────────────────────────────────────────────────────

alter table public.analytics_events drop constraint analytics_events_name_check;
-- Keep in step with ANALYTICS_EVENTS in src/lib/analytics/events.ts (a test checks).
alter table public.analytics_events add constraint analytics_events_name_check check (name in (
  'page_viewed', 'tab_switched', 'sign_in_link_requested', 'sign_in_google_started', 'signed_in', 'signed_out',
  'adult_confirmed', 'adult_declined', 'profile_completed', 'profile_updated', 'photo_uploaded',
  'event_draft_saved', 'event_published', 'event_updated', 'event_preview_viewed', 'share_link_copied', 'event_page_viewed',
  'pay_started', 'upi_copied', 'request_sent', 'request_approved', 'request_declined',
  'payment_submitted', 'payment_confirmed', 'seat_released', 'socials_saved', 'host_profile_viewed',
  'interest_selected', 'guest_marked_came', 'guest_mark_removed'
));

-- ─── 7. Grants ──────────────────────────────────────────────────────────────

revoke all on function private.marks_open(timestamptz), private.event_marks_open(uuid),
  private.can_mark_came(uuid, uuid), private.stamp_check_in() from public;
grant execute on function private.marks_open(timestamptz), private.event_marks_open(uuid),
  private.can_mark_came(uuid, uuid) to authenticated, service_role;
