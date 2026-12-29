-- Sprint 07: richer profiles (docs/people-prd.md, slice 1; decided 23 Dec).
--
-- Birthday, what you do, interests from a fixed list, one prompt answer, and "Show me in
-- People". Additive only. The rule that refuses a request without a birthday and an interest
-- is in the NEXT file (20261224000100), which must reach production after the app that can
-- collect them: see sprints/07-people-profiles/release.md.
--
-- Down steps (run 20261224000100's down steps first):
--   drop function public.save_profile(text, text, text, text, text, text, boolean, text, text, date, text[], uuid, text);
--   drop function public.save_details(date, text, text[]);
--   drop function public.details_state();
--   drop function private.details_done(uuid);
--   drop table public.prompt_answers, public.prompts, public.profile_interests, public.interests, public.member_private;
--   drop function private.guard_interest_count();
--   drop function private.guard_birth_date();
--   drop function private.age_on(date, date);
--   drop function private.india_date(timestamptz);
--   alter table public.profiles drop column profession;
--   delete from public.analytics_events where name = 'interest_selected';
--   alter table public.analytics_events drop constraint analytics_events_name_check;
--   alter table public.analytics_events add constraint analytics_events_name_check check (name in (
--     'page_viewed', 'tab_switched', 'sign_in_link_requested', 'sign_in_google_started', 'signed_in', 'signed_out',
--     'adult_confirmed', 'adult_declined', 'profile_completed', 'profile_updated', 'photo_uploaded',
--     'event_draft_saved', 'event_published', 'event_updated', 'event_preview_viewed', 'share_link_copied', 'event_page_viewed',
--     'pay_started', 'upi_copied', 'request_sent', 'request_approved', 'request_declined',
--     'payment_submitted', 'payment_confirmed', 'seat_released', 'socials_saved', 'host_profile_viewed'
--   ));

-- ─── 1. Age, by the date in India ───────────────────────────────────────────
-- age() counts a 29 Feb birthday from 1 Mar in ordinary years; birth + interval '18 years'
-- would say 28 Feb. src/lib/profile/age.ts follows the same rule (both are tested).

create function private.india_date(at_time timestamptz default now()) returns date
language sql stable set search_path = '' as $$
  select (at_time at time zone 'Asia/Kolkata')::date;
$$;

create function private.age_on(birth date, on_date date) returns integer
language sql immutable set search_path = '' as $$
  select extract(year from age(on_date::timestamp, birth::timestamp))::integer;
$$;

-- ─── 2. What only the member may read ───────────────────────────────────────
-- Not columns on profiles: people in the same event, and hosts, read whole profiles rows.
-- No row means the defaults (shown in People, "Later" not used).

create table public.member_private (
  user_id uuid primary key references public.profiles (user_id) on delete cascade,
  birth_date date,
  discoverable boolean not null default true,
  details_skipped_at timestamptz,
  -- When profile_completed was logged, so it's logged once.
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

create trigger member_private_touch before update on public.member_private
  for each row execute function private.touch_updated_at();

create function private.guard_birth_date() returns trigger
language plpgsql set search_path = '' as $$
declare
  years integer;
begin
  if new.birth_date is null then
    if tg_op = 'UPDATE' and old.birth_date is not null then
      raise exception 'a birthday can be corrected, not removed' using errcode = '23514';
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' and new.birth_date is not distinct from old.birth_date then
    return new;
  end if;
  if new.birth_date > private.india_date() then
    raise exception 'that birthday is in the future' using errcode = '23514';
  end if;
  years := private.age_on(new.birth_date, private.india_date());
  if years < 18 then
    raise exception 'huco is for people 18 and over' using errcode = '23514';
  elsif years >= 100 then
    raise exception 'that birthday is too long ago' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger member_private_guard_birth before insert or update on public.member_private
  for each row execute function private.guard_birth_date();

alter table public.member_private enable row level security;
create policy member_private_select_own on public.member_private for select to authenticated
  using (user_id = (select auth.uid()));
create policy member_private_insert_own on public.member_private for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy member_private_update_own on public.member_private for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ─── 3. What you do ─────────────────────────────────────────────────────────

alter table public.profiles
  add column profession text
    check (profession is null or (char_length(profession) between 1 and 60 and btrim(profession) <> ''));

-- ─── 4. Interests: rows, not code. Members choose, never add ────────────────

create table public.interests (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,40}$'),
  label text not null check (char_length(label) between 1 and 40),
  sort integer not null,
  active boolean not null default true
);

insert into public.interests (slug, label, sort) values
  ('therapy', 'Therapy', 1), ('mindfulness', 'Mindfulness', 2), ('active', 'Active', 3), ('sports', 'Sports', 4),
  ('running', 'Running', 5), ('padel', 'Padel', 6), ('pickleball', 'Pickleball', 7), ('movies', 'Movies', 8),
  ('tv-shows', 'TV shows', 9), ('cooking', 'Cooking', 10), ('baking', 'Baking', 11), ('formula-1', 'Formula 1', 12),
  ('go-karting', 'Go-karting', 13);

create table public.profile_interests (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  interest_id uuid not null references public.interests (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, interest_id)
);
create index profile_interests_interest_idx on public.profile_interests (interest_id);

create function private.guard_interest_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Someone else's row: the insert policy refuses it. Say nothing about how many they have.
  if auth.uid() is not null and auth.uid() <> new.user_id then
    return new;
  end if;
  -- Locks the person's row, so two inserts at once can't both be the eighth.
  perform 1 from public.profiles where user_id = new.user_id for update;
  if (select count(*) from public.profile_interests where user_id = new.user_id) >= 8 then
    raise exception 'pick up to 8 interests' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger profile_interests_guard before insert on public.profile_interests
  for each row execute function private.guard_interest_count();

alter table public.interests enable row level security;
create policy interests_select on public.interests for select to anon, authenticated using (true);

alter table public.profile_interests enable row level security;
-- The same people who can see the profile. Sprint 08 adds People through its own function.
create policy profile_interests_select on public.profile_interests for select to authenticated
  using (private.can_see_profile(user_id));
create policy profile_interests_insert_own on public.profile_interests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.interests i where i.id = interest_id and i.active)
  );
create policy profile_interests_delete_own on public.profile_interests for delete to authenticated
  using (user_id = (select auth.uid()));

-- ─── 5. Prompts: one optional answer per member ─────────────────────────────

create table public.prompts (
  id uuid primary key default gen_random_uuid(),
  text text not null unique check (char_length(text) between 1 and 80),
  max_len integer not null default 120 check (max_len between 1 and 120),
  sort integer not null,
  active boolean not null default true
);

insert into public.prompts (text, sort) values
  ('My third place growing up was…', 1), ('Ask me about…', 2);

create table public.prompt_answers (
  user_id uuid primary key references public.profiles (user_id) on delete cascade,
  prompt_id uuid not null references public.prompts (id) on delete cascade,
  answer text not null check (char_length(answer) between 1 and 120 and btrim(answer) <> ''),
  updated_at timestamptz not null default now()
);

create trigger prompt_answers_touch before update on public.prompt_answers
  for each row execute function private.touch_updated_at();

alter table public.prompts enable row level security;
create policy prompts_select on public.prompts for select to anon, authenticated using (true);

alter table public.prompt_answers enable row level security;
create policy prompt_answers_select on public.prompt_answers for select to authenticated
  using (private.can_see_profile(user_id));
create policy prompt_answers_insert_own on public.prompt_answers for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.prompts p where p.id = prompt_id and p.active and char_length(answer) <= p.max_len)
  );
create policy prompt_answers_update_own on public.prompt_answers for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.prompts p where p.id = prompt_id and p.active and char_length(answer) <= p.max_len)
  );
create policy prompt_answers_delete_own on public.prompt_answers for delete to authenticated
  using (user_id = (select auth.uid()));

-- ─── 6. Analytics name ──────────────────────────────────────────────────────

alter table public.analytics_events drop constraint analytics_events_name_check;
-- Keep in step with ANALYTICS_EVENTS in src/lib/analytics/events.ts (a test checks).
alter table public.analytics_events add constraint analytics_events_name_check check (name in (
  'page_viewed', 'tab_switched', 'sign_in_link_requested', 'sign_in_google_started', 'signed_in', 'signed_out',
  'adult_confirmed', 'adult_declined', 'profile_completed', 'profile_updated', 'photo_uploaded',
  'event_draft_saved', 'event_published', 'event_updated', 'event_preview_viewed', 'share_link_copied', 'event_page_viewed',
  'pay_started', 'upi_copied', 'request_sent', 'request_approved', 'request_declined',
  'payment_submitted', 'payment_confirmed', 'seat_released', 'socials_saved', 'host_profile_viewed',
  'interest_selected'
));

-- ─── 7. Saving, all or nothing ──────────────────────────────────────────────
-- Both run as the caller, so every policy, check and trigger above applies.

create function private.details_done(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.member_private where user_id = p_user and birth_date is not null)
     and exists (select 1 from public.profile_interests where user_id = p_user);
$$;

-- For the caller only: 'done', 'skipped' ("Later" used) or 'needed'.
create function public.details_state() returns text
language sql stable security invoker set search_path = '' as $$
  select case
    when private.details_done(auth.uid()) then 'done'
    when exists (select 1 from public.member_private where user_id = auth.uid() and details_skipped_at is not null) then 'skipped'
    else 'needed'
  end;
$$;

-- "About you": birthday, what you do, interests (by slug). Also logs profile_completed
-- (once) and interest_selected (once per newly added interest), ids only.
create function public.save_details(p_birth_date date, p_profession text, p_interests text[]) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  wanted uuid[];
begin
  if p_birth_date is null then
    raise exception 'add your birthday' using errcode = '23514';
  end if;
  if coalesce(cardinality(p_interests), 0) = 0 then
    raise exception 'pick at least one interest' using errcode = '23514';
  end if;
  -- One save at a time per person: a double tap runs second and changes nothing.
  perform 1 from public.profiles where user_id = me for update;
  if not found then
    raise exception 'sign in again' using errcode = '42501';
  end if;

  select array_agg(i.id) into wanted from public.interests i where i.active and i.slug = any(p_interests);
  if coalesce(cardinality(wanted), 0) = 0 or cardinality(wanted) <> (select count(distinct s) from unnest(p_interests) s) then
    raise exception 'unknown interest' using errcode = '23514';
  end if;

  update public.profiles set profession = nullif(btrim(coalesce(p_profession, '')), '') where user_id = me;
  insert into public.member_private (user_id, birth_date) values (me, p_birth_date)
    on conflict (user_id) do update set birth_date = excluded.birth_date;

  delete from public.profile_interests where user_id = me and interest_id <> all(wanted);
  with added as (
    insert into public.profile_interests (user_id, interest_id)
    select me, w from unnest(wanted) w
    where not exists (select 1 from public.profile_interests pi where pi.user_id = me and pi.interest_id = w)
    returning interest_id
  )
  insert into public.analytics_events (name, user_id, props)
    select 'interest_selected', me, jsonb_build_object('interest', interest_id) from added;

  if exists (select 1 from public.profiles where user_id = me and name is not null and hook is not null) then
    update public.member_private set completed_at = now() where user_id = me and completed_at is null;
    if found then
      insert into public.analytics_events (name, user_id) values ('profile_completed', me);
    end if;
  end if;
end;
$$;

-- The whole profile in one go. show_instagram counts only for hosts.
create function public.save_profile(
  p_name text, p_hook text, p_weekends text, p_bio text, p_profession text, p_photo_path text, p_show_instagram boolean,
  p_instagram text, p_linkedin text, p_birth_date date, p_interests text[], p_prompt uuid, p_answer text
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  answer_text text := nullif(btrim(coalesce(p_answer, '')), '');
begin
  update public.profiles set
    name = p_name, hook = p_hook, weekends = p_weekends, bio = p_bio, photo_path = p_photo_path,
    show_instagram = case when is_host then coalesce(p_show_instagram, false) else show_instagram end
  where user_id = me;
  if not found then
    raise exception 'sign in again' using errcode = '42501';
  end if;

  if p_instagram is not null or p_linkedin is not null
     or exists (select 1 from public.member_contacts where user_id = me and (instagram is not null or linkedin is not null)) then
    insert into public.member_contacts (user_id, instagram, linkedin) values (me, p_instagram, p_linkedin)
      on conflict (user_id) do update set instagram = excluded.instagram, linkedin = excluded.linkedin;
  end if;

  if p_prompt is null or answer_text is null then
    delete from public.prompt_answers where user_id = me;
  else
    insert into public.prompt_answers (user_id, prompt_id, answer) values (me, p_prompt, answer_text)
      on conflict (user_id) do update set prompt_id = excluded.prompt_id, answer = excluded.answer;
  end if;

  perform public.save_details(p_birth_date, p_profession, p_interests);
end;
$$;

-- ─── 8. Privileges, explicitly (hosted Supabase grants none by default) ─────

revoke all on public.member_private, public.interests, public.profile_interests, public.prompts, public.prompt_answers
  from anon, authenticated;
grant select, insert, update on public.member_private to authenticated;
grant select on public.interests, public.prompts to anon, authenticated;
grant select, insert, delete on public.profile_interests to authenticated;
grant select, insert, update, delete on public.prompt_answers to authenticated;
grant select, insert, update, delete on
  public.member_private, public.interests, public.profile_interests, public.prompts, public.prompt_answers to service_role;

revoke all on function private.india_date(timestamptz), private.age_on(date, date), private.guard_birth_date(),
  private.guard_interest_count(), private.details_done(uuid) from public;
grant execute on function private.india_date(timestamptz), private.age_on(date, date), private.guard_birth_date(),
  private.guard_interest_count(), private.details_done(uuid) to anon, authenticated, service_role;

revoke all on function public.details_state(), public.save_details(date, text, text[]),
  public.save_profile(text, text, text, text, text, text, boolean, text, text, date, text[], uuid, text) from public, anon;
grant execute on function public.details_state(), public.save_details(date, text, text[]),
  public.save_profile(text, text, text, text, text, text, boolean, text, text, date, text[], uuid, text) to authenticated;
