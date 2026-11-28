-- huco pilot schema: every table in docs/architecture.md, with row-level security.
-- Not here (P1): payment_alerts, inbox_connections.
--
-- Conventions
-- * Helper functions that read across RLS are SECURITY DEFINER with an empty
--   search_path and fully qualified names, and only ever answer about auth.uid().
-- * Rules that must hold for every writer (waves, is_host, unique amounts) are
--   enforced by constraints or triggers, not only by policies.

-- Helper and trigger functions live in `private`, which the API does not expose,
-- so none of them can be called as an RPC. RLS policies and views still use them.
create schema private;
grant usage on schema private to anon, authenticated, service_role;

-- ─── Types ────────────────────────────────────────────────────────────────

create type public.community_role as enum ('host', 'cohost', 'member');
create type public.event_approval as enum ('host', 'auto');
create type public.event_status as enum ('draft', 'published', 'cancelled');
create type public.request_status as enum ('requested', 'waitlisted', 'approved', 'in', 'declined', 'expired');
create type public.approval_source as enum ('host', 'auto');
create type public.payment_method as enum ('upi', 'razorpay');
create type public.payment_status as enum ('pending', 'paid');
create type public.checkin_method as enum ('qr', 'host');
create type public.outbox_channel as enum ('whatsapp', 'email');
create type public.outbox_status as enum ('queued', 'sent', 'failed');

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ─── People ───────────────────────────────────────────────────────────────

-- No email or phone here: other attendees can read profiles.
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text check (char_length(name) <= 60),
  photo_path text,
  hook text check (char_length(hook) <= 140),
  adult_confirmed_at timestamptz,
  is_host boolean not null default false,
  show_shared_communities boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- Phone for WhatsApp messages. Owner only; the server reads it with the service role.
create table public.member_contacts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  phone text check (phone ~ '^\+?[0-9 ]{8,16}$'),
  whatsapp_opt_in boolean not null default false,
  updated_at timestamptz not null default now()
);

create trigger member_contacts_touch before update on public.member_contacts
  for each row execute function private.touch_updated_at();

-- ─── Communities and events ───────────────────────────────────────────────

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null,
  about text,
  owner_id uuid not null references public.profiles (user_id),
  created_at timestamptz not null default now()
);

create table public.community_members (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  role public.community_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create index community_members_user_idx on public.community_members (user_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  title text not null,
  starts_at timestamptz not null,
  area text,
  capacity integer check (capacity > 0),
  approval public.event_approval not null default 'host',
  price_paise integer not null default 0 check (price_paise >= 0),
  one_liner text,
  cover_path text,
  status public.event_status not null default 'draft',
  created_at timestamptz not null default now()
);

create index events_community_idx on public.events (community_id, starts_at);

create table public.event_private (
  event_id uuid primary key references public.events (id) on delete cascade,
  venue text,
  address text,
  host_upi_id text
);

-- ─── Joining ──────────────────────────────────────────────────────────────

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  status public.request_status not null default 'requested',
  approved_by public.approval_source,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, user_id),
  unique (id, event_id)
);

create index requests_user_idx on public.requests (user_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  event_id uuid not null,
  amount_paise integer not null check (amount_paise > 0),
  method public.payment_method not null default 'upi',
  status public.payment_status not null default 'pending',
  confirmed_by public.approval_source,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  -- event_id must be the request's event, so the unique-amount rule can't be dodged.
  foreign key (request_id, event_id) references public.requests (id, event_id) on delete cascade
);

-- The host tells payments apart by amount: unique among an event's pending payments.
create unique index payments_unique_pending_amount
  on public.payments (event_id, amount_paise) where status = 'pending';

-- ─── At and after the event ───────────────────────────────────────────────

create table public.check_ins (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  method public.checkin_method not null,
  primary key (event_id, user_id)
);

create index check_ins_user_idx on public.check_ins (user_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles (user_id) on delete cascade,
  blocked_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index blocks_blocked_idx on public.blocks (blocked_id);

create table public.waves (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  from_id uuid not null references public.profiles (user_id) on delete cascade,
  to_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (event_id, from_id, to_id),
  check (from_id <> to_id)
);

-- One row per pair, user_a < user_b. Created only by the wave trigger.
create table public.connections (
  user_a uuid not null references public.profiles (user_id) on delete cascade,
  user_b uuid not null references public.profiles (user_id) on delete cascade,
  first_event_id uuid not null references public.events (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);

create index connections_b_idx on public.connections (user_b);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  from_id uuid not null references public.profiles (user_id) on delete cascade,
  to_id uuid not null references public.profiles (user_id) on delete cascade,
  body text not null check (char_length(body) <= 1000),
  question text check (char_length(question) <= 200),
  created_at timestamptz not null default now()
);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null unique references public.messages (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  answer text not null check (char_length(answer) <= 1000),
  created_at timestamptz not null default now()
);

-- ─── Server only ──────────────────────────────────────────────────────────

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  channel public.outbox_channel not null,
  template text not null,
  payload jsonb not null default '{}',
  status public.outbox_status not null default 'queued',
  attempts integer not null default 0,
  send_after timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (user_id) on delete cascade,
  reported_id uuid not null references public.profiles (user_id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  reason text not null check (char_length(reason) <= 1000),
  created_at timestamptz not null default now()
);

create table public.analytics_events (
  id bigint generated always as identity primary key,
  -- Keep in step with ANALYTICS_EVENTS in src/lib/analytics/events.ts (a test checks).
  name text not null check (name in (
    'page_viewed', 'tab_switched', 'sign_in_link_requested', 'sign_in_google_started', 'signed_in', 'signed_out'
  )),
  user_id uuid references auth.users (id) on delete set null,
  props jsonb not null default '{}' check (pg_column_size(props) <= 2048),
  created_at timestamptz not null default now()
);

create index analytics_events_user_idx on public.analytics_events (user_id, created_at);

-- ─── Helpers (answer only about auth.uid()) ───────────────────────────────

create function private.is_blocked_pair(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

-- Hosts and cohosts of the event's community manage its data.
create function private.is_event_host(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.events e
    join public.community_members m on m.community_id = e.community_id
    where e.id = p_event and m.user_id = auth.uid() and m.role in ('host', 'cohost')
  );
$$;

create function private.is_in_event(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.requests
    where event_id = p_event and user_id = auth.uid() and status = 'in'
  );
$$;

create function private.is_community_member(p_community uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.community_members
    where community_id = p_community and user_id = auth.uid()
  );
$$;

-- Who may see a person's profile: themselves; people who are in the same event
-- (approved alone is not enough: the guest list opens once you're in); hosts of an
-- event the person requested. Never a blocked pair.
create function private.can_see_profile(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    p_user = auth.uid()
    or (
      not private.is_blocked_pair(auth.uid(), p_user)
      and (
        exists (
          select 1
          from public.requests mine
          join public.requests theirs on theirs.event_id = mine.event_id
          where mine.user_id = auth.uid() and theirs.user_id = p_user
            and mine.status = 'in' and theirs.status = 'in'
        )
        or exists (
          select 1
          from public.requests r
          join public.events e on e.id = r.event_id
          join public.community_members m on m.community_id = e.community_id
          where r.user_id = p_user and m.user_id = auth.uid() and m.role in ('host', 'cohost')
        )
      )
    )
  );
$$;

-- ─── Integrity triggers ───────────────────────────────────────────────────

-- is_host is set only by the service role or the dashboard (postgres).
create function private.guard_is_host() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' and new.is_host then
      raise exception 'is_host can only be set by huco' using errcode = '42501';
    elsif tg_op = 'UPDATE' and new.is_host is distinct from old.is_host then
      raise exception 'is_host can only be set by huco' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_is_host before insert or update on public.profiles
  for each row execute function private.guard_is_host();

-- An empty profile for every new auth user, on first sign-in.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Waves only between two people checked in to that event, never across a block.
create function private.check_wave() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.check_ins where event_id = new.event_id and user_id = new.from_id)
     or not exists (select 1 from public.check_ins where event_id = new.event_id and user_id = new.to_id) then
    raise exception 'both people must be checked in to wave' using errcode = '23514';
  end if;
  if private.is_blocked_pair(new.from_id, new.to_id) then
    raise exception 'cannot wave across a block' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger waves_check before insert or update on public.waves
  for each row execute function private.check_wave();

-- A connection when the wave is returned at the same event; once per pair.
create function private.connect_on_mutual_wave() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.waves
    where event_id = new.event_id and from_id = new.to_id and to_id = new.from_id
  ) then
    insert into public.connections (user_a, user_b, first_event_id)
    values (least(new.from_id, new.to_id), greatest(new.from_id, new.to_id), new.event_id)
    on conflict (user_a, user_b) do nothing;
  end if;
  return new;
end;
$$;

create trigger waves_connect after insert on public.waves
  for each row execute function private.connect_on_mutual_wave();

-- ─── Row-level security ───────────────────────────────────────────────────

alter table public.profiles enable row level security;
alter table public.member_contacts enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.events enable row level security;
alter table public.event_private enable row level security;
alter table public.requests enable row level security;
alter table public.payments enable row level security;
alter table public.check_ins enable row level security;
alter table public.blocks enable row level security;
alter table public.waves enable row level security;
alter table public.connections enable row level security;
alter table public.messages enable row level security;
alter table public.feedback enable row level security;
alter table public.notification_outbox enable row level security;
alter table public.reports enable row level security;
alter table public.analytics_events enable row level security;

-- profiles: rows are created by the auth trigger; people edit their own.
create policy profiles_select on public.profiles for select to authenticated
  using (private.can_see_profile(user_id));
create policy profiles_update_own on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- member_contacts: owner only.
create policy member_contacts_select_own on public.member_contacts for select to authenticated
  using (user_id = (select auth.uid()));
create policy member_contacts_insert_own on public.member_contacts for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy member_contacts_update_own on public.member_contacts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- communities: public.
create policy communities_select on public.communities for select to anon, authenticated
  using (true);

-- community_members: visible to members of that community.
create policy community_members_select on public.community_members for select to authenticated
  using (private.is_community_member(community_id) and not private.is_blocked_pair((select auth.uid()), user_id));

-- events: published ones are public; hosts also see their drafts.
create policy events_select on public.events for select to anon, authenticated
  using (status = 'published' or private.is_event_host(id));

-- event_private: venue, address, UPI. People who are in, and hosts.
create policy event_private_select on public.event_private for select to authenticated
  using (private.is_in_event(event_id) or private.is_event_host(event_id));

-- requests: the member and the event's hosts. Members create their own, as 'requested' only.
create policy requests_select on public.requests for select to authenticated
  using (user_id = (select auth.uid()) or private.is_event_host(event_id));
create policy requests_insert_own on public.requests for insert to authenticated
  with check (
    user_id = (select auth.uid()) and status = 'requested'
    and approved_by is null and approved_at is null
    and exists (select 1 from public.events e where e.id = event_id and e.status = 'published')
  );
create policy requests_update_host on public.requests for update to authenticated
  using (private.is_event_host(event_id)) with check (private.is_event_host(event_id));

-- payments: the member and hosts read; only hosts update (the "Paid" tap).
create policy payments_select on public.payments for select to authenticated
  using (
    private.is_event_host(event_id)
    or exists (select 1 from public.requests r where r.id = request_id and r.user_id = (select auth.uid()))
  );
create policy payments_update_host on public.payments for update to authenticated
  using (private.is_event_host(event_id)) with check (private.is_event_host(event_id));

-- check_ins: self, hosts, and people in the same event (never across a block). Hosts record them.
create policy check_ins_select on public.check_ins for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_event_host(event_id)
    or (private.is_in_event(event_id) and not private.is_blocked_pair((select auth.uid()), user_id))
  );
create policy check_ins_insert_host on public.check_ins for insert to authenticated
  with check (
    private.is_event_host(event_id)
    and exists (select 1 from public.requests r where r.event_id = check_ins.event_id and r.user_id = check_ins.user_id and r.status = 'in')
  );

-- waves: sender only.
create policy waves_select_own on public.waves for select to authenticated
  using (from_id = (select auth.uid()));
create policy waves_insert_own on public.waves for insert to authenticated
  with check (from_id = (select auth.uid()));

-- connections: the two people. No insert policy: only the wave trigger writes.
create policy connections_select on public.connections for select to authenticated
  using ((select auth.uid()) in (user_a, user_b));

-- messages and feedback: the member and the event's hosts.
create policy messages_select on public.messages for select to authenticated
  using (to_id = (select auth.uid()) or private.is_event_host(event_id));
create policy messages_insert_host on public.messages for insert to authenticated
  with check (
    from_id = (select auth.uid()) and private.is_event_host(event_id)
    and exists (select 1 from public.requests r where r.event_id = messages.event_id and r.user_id = messages.to_id and r.status = 'in')
  );
create policy feedback_select on public.feedback for select to authenticated
  using (user_id = (select auth.uid()) or private.is_event_host(event_id));
create policy feedback_insert_own on public.feedback for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.messages m
      where m.id = message_id and m.to_id = (select auth.uid()) and m.event_id = feedback.event_id
    )
  );

-- analytics_events: signed-in people may add their own rows; nobody reads through the app.
create policy analytics_events_insert_own on public.analytics_events for insert to authenticated
  with check (user_id = (select auth.uid()));

-- notification_outbox, blocks, reports: no policies (server only).

-- Defence in depth on the server-only tables.
revoke all on public.notification_outbox, public.blocks, public.reports from anon, authenticated;
revoke all on public.analytics_events from anon, authenticated;
grant insert on public.analytics_events to authenticated;
revoke all on public.member_contacts from anon;

-- ─── Views ────────────────────────────────────────────────────────────────

-- Standing per member per community, derived from check_ins (never stored).
-- show_ups: events checked into. streak: consecutive past events of the community
-- attended, counting back from the latest. is_regular: 3+ show-ups in 8 weeks.
-- Computed with full data, but only for people the viewer can see.
create function private.standing_rows()
returns table (user_id uuid, community_id uuid, show_ups integer, streak integer, is_regular boolean)
language sql stable security definer set search_path = '' as $$
  with past as (
    select e.id, e.community_id, e.starts_at,
           row_number() over (partition by e.community_id order by e.starts_at desc) as rn
    from public.events e
    where e.status = 'published' and e.starts_at <= now()
  ),
  attended as (
    select c.user_id, p.community_id, p.rn, p.starts_at
    from public.check_ins c join past p on p.id = c.event_id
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
  from public.community_members m
  where private.can_see_profile(m.user_id);
$$;

create view public.member_standing with (security_invoker = true) as
  select * from private.standing_rows();

-- Guest list: people who are in an event, for viewers who are in it or host it.
-- shared_communities: communities both people belong to, unless the guest opted out.
create function private.event_guest_rows()
returns table (event_id uuid, user_id uuid, name text, photo_path text, hook text, shared_communities text[])
language sql stable security definer set search_path = '' as $$
  select
    r.event_id,
    p.user_id,
    p.name,
    p.photo_path,
    p.hook,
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

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated, service_role;
grant select on public.member_standing, public.event_guests to authenticated, anon;
