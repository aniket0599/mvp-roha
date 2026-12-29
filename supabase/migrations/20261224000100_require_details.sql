-- Sprint 07: a new request needs a birthday and at least one interest.
--
-- RELEASE ORDER: push this only after the app that collects them is live. Before that, every
-- member without a birthday would be refused with nowhere to add one. See
-- sprints/07-people-profiles/release.md. Only new requests are checked, so nobody who has
-- already asked, been approved or is in gets stuck.
--
-- It also closes a leak: a request in someone else's name got a different error depending on
-- that person. Undoing this file must keep that check ("requests are for yourself"), so add it
-- back at the top of the function below, and leave the revoke on waves in place.
--
-- Down step (the function as it was in 20261204000000):
--   create or replace function private.guard_new_request() returns trigger
--   language plpgsql set search_path = '' as $$
--   declare
--     e record;
--   begin
--     if current_user not in ('authenticated', 'anon') then
--       return new;
--     end if;
--     select * into e from private.event_for_request(new.event_id);
--     if e.status is distinct from 'published' then
--       raise exception 'this event isn''t open' using errcode = '23514';
--     end if;
--     if e.starts_at is null or e.starts_at <= now() then
--       raise exception 'this event has happened' using errcode = '23514';
--     end if;
--     if private.can_write_event(new.event_id) or private.is_event_host(new.event_id) then
--       raise exception 'hosts don''t request their own events' using errcode = '42501';
--     end if;
--     if private.has_request(new.event_id, new.user_id) then
--       -- Checked before capacity: a retry by someone who already holds the last spot is a
--       -- duplicate (the app treats it as sent), not "all spots are taken" (QA round 1, B4).
--       raise exception 'already requested' using errcode = '23505';
--     end if;
--     if not private.first_run_done(new.user_id) then
--       raise exception 'finish your profile first' using errcode = '42501';
--     end if;
--     if e.capacity is not null and private.event_waiting_or_in(new.event_id) >= e.capacity then
--       raise exception 'all spots are taken' using errcode = '23514';
--     end if;
--     return new;
--   end;
--   $$;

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

-- Waves are parked: nobody writes them. Their errors told any member who had been marked at an
-- event, and named a block. Undoing this file keeps this revoke and the identity check above.
revoke insert, update, delete, truncate on public.waves from anon, authenticated;
