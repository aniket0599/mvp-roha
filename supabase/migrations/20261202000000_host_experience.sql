-- Sprint 02: the host experience.
-- Events gain the fields of the create form and a share code; the venue name joins the
-- address in event_private (only people who are in, and hosts, read it); the UPI ID moves
-- to event_payment_details (signed-in people read it for published events); publish and
-- lock rules are triggers; event photos get a public bucket written only by the host.

-- ─── Share codes ──────────────────────────────────────────────────────────

-- 8 characters from an alphabet without look-alikes (no 0/o, 1/l/i). Random, unique.
create function private.new_event_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  candidate text;
begin
  loop
    candidate := '';
    for i in 1..8 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.events where code = candidate);
  end loop;
  return candidate;
end;
$$;

-- ─── Events ───────────────────────────────────────────────────────────────

alter table public.events
  add column code text,
  add column created_by uuid references public.profiles (user_id),
  add column hosted_by text,
  add column description text,
  add column what_to_expect text,
  add column who_for text,
  add column custom_question text,
  add column poster_color text not null default 'lilac',
  add column photo_paths text[] not null default '{}';

update public.events e set
  code = private.new_event_code(),
  created_by = (select c.owner_id from public.communities c where c.id = e.community_id);

alter table public.events
  alter column code set not null,
  alter column code set default private.new_event_code(),
  add constraint events_code_key unique (code),
  add constraint events_code_check check (code ~ '^[a-hjkmnp-z2-9]{8}$');

-- A draft can be just a title: the date is required only to publish.
alter table public.events alter column starts_at drop not null;

alter table public.events drop constraint events_capacity_check;
alter table public.events drop constraint events_price_paise_check;

alter table public.events
  add constraint events_title_check check (char_length(title) between 1 and 60 and btrim(title) <> ''),
  add constraint events_capacity_check check (capacity between 2 and 200),
  add constraint events_price_paise_check check (price_paise between 0 and 1000000 and price_paise % 100 = 0),
  add constraint events_area_check check (area is null or (char_length(area) between 1 and 40 and btrim(area) <> '')),
  add constraint events_hosted_by_check check (hosted_by is null or (char_length(hosted_by) between 1 and 40 and btrim(hosted_by) <> '')),
  add constraint events_description_check check (char_length(description) <= 1000),
  add constraint events_what_to_expect_check check (char_length(what_to_expect) <= 500),
  add constraint events_who_for_check check (char_length(who_for) <= 200),
  add constraint events_custom_question_check check (char_length(custom_question) <= 140),
  add constraint events_poster_color_check check (poster_color in ('lilac', 'mint', 'sun')),
  add constraint events_photo_paths_check check (cardinality(photo_paths) <= 6),
  add constraint events_cover_path_check check (cover_path is null or cover_path ~ ('^' || id::text || '/[A-Za-z0-9._-]+$'));

-- ─── Private details: venue name and address; UPI ID ─────────────────────

alter table public.event_private rename column venue to venue_name;
alter table public.event_private
  add constraint event_private_venue_name_check check (venue_name is null or (char_length(venue_name) between 1 and 80 and btrim(venue_name) <> '')),
  add constraint event_private_address_check check (address is null or (char_length(address) between 1 and 300 and btrim(address) <> ''));

create table public.event_payment_details (
  event_id uuid primary key references public.events (id) on delete cascade,
  upi_id text not null check (char_length(upi_id) <= 320 and upi_id ~ '^[A-Za-z0-9._-]{2,}@[A-Za-z][A-Za-z0-9]{1,63}$')
);

insert into public.event_payment_details (event_id, upi_id)
  select event_id, host_upi_id from public.event_private where host_upi_id is not null;
alter table public.event_private drop column host_upi_id;

-- ─── Requests and payments (written in sprint 03) ─────────────────────────

alter table public.requests add column answer text check (char_length(answer) <= 300);
alter table public.payments add column upi_reference text check (upi_reference ~ '^[0-9]{12}$');

-- ─── Who may write an event ───────────────────────────────────────────────

-- A host (profiles.is_host) with the role `host` in the event's community. Cohosts are
-- paused for the 12 Dec pilot: they read as before, but don't write.
create function private.can_write_event(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.events e
    join public.community_members m on m.community_id = e.community_id
    join public.profiles p on p.user_id = m.user_id
    where e.id = p_event and m.user_id = auth.uid() and m.role = 'host' and p.is_host
  );
$$;

create function private.can_host_in(p_community uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.community_members m
    join public.profiles p on p.user_id = m.user_id
    where m.community_id = p_community and m.user_id = auth.uid() and m.role = 'host' and p.is_host
  );
$$;

create function private.is_host_profile() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where user_id = auth.uid() and is_host);
$$;

create function private.is_event_creator(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events where id = p_event and created_by = auth.uid());
$$;

create function private.event_has_requests(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.requests where event_id = p_event);
$$;

create function private.event_has_venue(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.event_private
    where event_id = p_event and venue_name is not null and address is not null
  );
$$;

create function private.event_has_upi(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.event_payment_details where event_id = p_event);
$$;

-- ─── Publish and lock rules (for people using the app; the dashboard is exempt) ──

create function private.event_going_count(p_event uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.requests where event_id = p_event and status = 'in';
$$;

-- Runs as the caller (not security definer), so current_user tells the app apart from
-- the dashboard; cross-table reads go through the definer helpers above.
create function private.guard_event() returns trigger
language plpgsql set search_path = '' as $$
declare
  going integer;
begin
  if tg_op = 'UPDATE' then
    if new.code is distinct from old.code or new.community_id is distinct from old.community_id
       or (old.created_by is not null and new.created_by is distinct from old.created_by) then
      raise exception 'code, community and creator never change' using errcode = '42501';
    end if;
  end if;

  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' and new.created_by is distinct from auth.uid() then
    raise exception 'created_by must be you' using errcode = '42501';
  end if;

  -- No past dates when creating, moving or publishing.
  if (tg_op = 'INSERT' or new.starts_at is distinct from old.starts_at
      or (new.status = 'published' and old.status is distinct from 'published'))
     and new.starts_at <= now() then
    raise exception 'the event must be in the future' using errcode = '23514';
  end if;

  if tg_op = 'UPDATE' then
    -- Price: only the creator, and never once anyone has requested.
    if new.price_paise is distinct from old.price_paise then
      if old.created_by is distinct from auth.uid() then
        raise exception 'only the event''s creator changes its price' using errcode = '42501';
      end if;
      if private.event_has_requests(new.id) then
        raise exception 'the price is locked once people have requested' using errcode = '23514';
      end if;
    end if;
    going := private.event_going_count(new.id);
    if new.capacity < going then
      raise exception 'capacity can''t be below the % people who are in', going using errcode = '23514';
    end if;
  end if;

  if new.status = 'published' then
    if new.starts_at is null or new.area is null or new.hosted_by is null or new.capacity is null then
      raise exception 'date, area, hosted by and capacity are required to publish' using errcode = '23514';
    end if;
    if not private.event_has_venue(new.id) then
      raise exception 'venue name and address are required to publish' using errcode = '23514';
    end if;
    if new.price_paise > 0 and not private.event_has_upi(new.id) then
      raise exception 'a UPI ID is required for a paid event' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger events_guard before insert or update on public.events
  for each row execute function private.guard_event();

-- The UPI ID: only the creator changes it, and never once anyone has requested.
create function private.guard_payment_details() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.event_id is distinct from old.event_id then
    raise exception 'event never changes' using errcode = '42501';
  end if;
  if not private.is_event_creator(new.event_id) then
    raise exception 'only the event''s creator sets its UPI ID' using errcode = '42501';
  end if;
  if (tg_op = 'INSERT' or new.upi_id is distinct from old.upi_id) and private.event_has_requests(new.event_id) then
    raise exception 'the UPI ID is locked once people have requested' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger event_payment_details_guard before insert or update on public.event_payment_details
  for each row execute function private.guard_payment_details();

-- Photos must live in the event's own folder.
create function private.check_event_photos() returns trigger
language plpgsql set search_path = '' as $$
declare
  p text;
begin
  foreach p in array new.photo_paths loop
    if p !~ ('^' || new.id::text || '/[A-Za-z0-9._-]+$') then
      raise exception 'event photos live in the event''s folder' using errcode = '23514';
    end if;
  end loop;
  return new;
end;
$$;

create trigger events_photos_check before insert or update of photo_paths on public.events
  for each row execute function private.check_event_photos();

-- ─── Policies ─────────────────────────────────────────────────────────────

-- A host's first event creates their community behind the scenes.
create policy communities_insert_host on public.communities for insert to authenticated
  with check (owner_id = (select auth.uid()) and private.is_host_profile());
create policy community_members_insert_founding_host on public.community_members for insert to authenticated
  with check (
    user_id = (select auth.uid()) and role = 'host' and private.is_host_profile()
    and exists (select 1 from public.communities c where c.id = community_id and c.owner_id = (select auth.uid()))
  );

create policy events_insert_host on public.events for insert to authenticated
  with check (created_by = (select auth.uid()) and private.can_host_in(community_id));
create policy events_update_host on public.events for update to authenticated
  using (private.can_write_event(id)) with check (private.can_write_event(id));

create policy event_private_insert_host on public.event_private for insert to authenticated
  with check (private.can_write_event(event_id));
create policy event_private_update_host on public.event_private for update to authenticated
  using (private.can_write_event(event_id)) with check (private.can_write_event(event_id));

alter table public.event_payment_details enable row level security;
revoke all on public.event_payment_details from anon;
create policy event_payment_details_select on public.event_payment_details for select to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.status = 'published')
    or private.is_event_host(event_id)
  );
create policy event_payment_details_insert_host on public.event_payment_details for insert to authenticated
  with check (private.can_write_event(event_id));
create policy event_payment_details_update_host on public.event_payment_details for update to authenticated
  using (private.can_write_event(event_id)) with check (private.can_write_event(event_id));

-- ─── Event photos bucket ──────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-photos', 'event-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function private.event_photo_event(object_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case
    when object_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]+$'
    then split_part(object_name, '/', 1)::uuid
  end;
$$;

-- Public bucket: files are served by URL without a policy. These policies govern the
-- API: only the event's host lists, uploads, replaces and deletes.
create policy event_photos_select_host on storage.objects for select to authenticated
  using (bucket_id = 'event-photos' and private.can_write_event(private.event_photo_event(name)));
create policy event_photos_insert_host on storage.objects for insert to authenticated
  with check (bucket_id = 'event-photos' and private.can_write_event(private.event_photo_event(name)));
create policy event_photos_update_host on storage.objects for update to authenticated
  using (bucket_id = 'event-photos' and private.can_write_event(private.event_photo_event(name)))
  with check (bucket_id = 'event-photos' and private.can_write_event(private.event_photo_event(name)));
create policy event_photos_delete_host on storage.objects for delete to authenticated
  using (bucket_id = 'event-photos' and private.can_write_event(private.event_photo_event(name)));

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated, service_role;

-- ─── Analytics names ──────────────────────────────────────────────────────

alter table public.analytics_events drop constraint analytics_events_name_check;
-- Keep in step with ANALYTICS_EVENTS in src/lib/analytics/events.ts (a test checks).
alter table public.analytics_events add constraint analytics_events_name_check check (name in (
  'page_viewed', 'tab_switched', 'sign_in_link_requested', 'sign_in_google_started', 'signed_in', 'signed_out',
  'adult_confirmed', 'adult_declined', 'profile_completed', 'profile_updated', 'photo_uploaded',
  'event_draft_saved', 'event_published', 'event_updated', 'event_preview_viewed', 'share_link_copied', 'event_page_viewed'
));
