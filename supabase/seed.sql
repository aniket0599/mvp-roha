-- Local test cast for sprint 00 (RLS and constraint tests, route guards).
-- Every person signs in with an email link to <name>@huco.test (local mail catcher).
--
--   Hana  host (is_host), host of C1; owns published paid E1 (past) and draft E2
--   Omar  host (is_host), host of C2 with published E3 (upcoming)
--   Maya  C1 member; E1 in, paid, checked in; has member_contacts
--   Ravi  C1 member; E1 in, paid, checked in
--   Tara  E1 approved, payment pending, not checked in; E3 requested
--   Sam   signed-in stranger, no requests; has member_contacts
--   Ben   C1 member; E1 in, checked in; has blocked Maya; hides shared communities
--   Cleo  cohost of C1 but is_host false
--   Nia   brand new (sprint 01): no profile, 18+ not confirmed

-- ids: 0…01 Hana, 02 Omar, 03 Maya, 04 Ravi, 05 Tara, 06 Sam, 07 Ben, 08 Cleo
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '',
  now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from (values
  ('00000000-0000-0000-0000-000000000001'::uuid, 'hana@huco.test'),
  ('00000000-0000-0000-0000-000000000002'::uuid, 'omar@huco.test'),
  ('00000000-0000-0000-0000-000000000003'::uuid, 'maya@huco.test'),
  ('00000000-0000-0000-0000-000000000004'::uuid, 'ravi@huco.test'),
  ('00000000-0000-0000-0000-000000000005'::uuid, 'tara@huco.test'),
  ('00000000-0000-0000-0000-000000000006'::uuid, 'sam@huco.test'),
  ('00000000-0000-0000-0000-000000000007'::uuid, 'ben@huco.test'),
  ('00000000-0000-0000-0000-000000000008'::uuid, 'cleo@huco.test')
) as u (id, email);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u where u.email like '%@huco.test';

-- Profiles were created by the auth trigger; fill them in (seed runs as postgres).
update public.profiles p set name = v.name, hook = v.hook, adult_confirmed_at = now(),
  is_host = v.is_host, show_shared_communities = v.show_shared
from (values
  ('00000000-0000-0000-0000-000000000001'::uuid, 'Hana', 'Runs the Sunday supper club', true, true),
  ('00000000-0000-0000-0000-000000000002'::uuid, 'Omar', 'Hosts board-game nights', true, true),
  ('00000000-0000-0000-0000-000000000003'::uuid, 'Maya', 'Has climbed in 11 countries', false, true),
  ('00000000-0000-0000-0000-000000000004'::uuid, 'Ravi', 'Bakes sourdough at 5am', false, true),
  ('00000000-0000-0000-0000-000000000005'::uuid, 'Tara', 'Learning the cello', false, true),
  ('00000000-0000-0000-0000-000000000006'::uuid, 'Sam', 'Collects film cameras', false, true),
  ('00000000-0000-0000-0000-000000000007'::uuid, 'Ben', 'Knows every chai stall in Sector 29', false, false),
  ('00000000-0000-0000-0000-000000000008'::uuid, 'Cleo', 'Co-runs the supper club', false, true)
) as v (id, name, hook, is_host, show_shared)
where p.user_id = v.id;

insert into public.member_contacts (user_id, phone, whatsapp_opt_in) values
  ('00000000-0000-0000-0000-000000000003', '+91 98100 00003', true),
  ('00000000-0000-0000-0000-000000000006', '+91 98100 00006', false);

insert into public.communities (id, slug, name, about, owner_id) values
  ('c0000000-0000-0000-0000-000000000001', 'sunday-supper', 'Sunday Supper', 'Long tables, new people.', '00000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000002', 'board-game-night', 'Board Game Night', 'Bring a game, leave with friends.', '00000000-0000-0000-0000-000000000002');

insert into public.community_members (community_id, user_id, role) values
  ('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'host'),
  ('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000008', 'cohost'),
  ('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'member'),
  ('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004', 'member'),
  ('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000007', 'member'),
  ('c0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'host');

insert into public.events (id, community_id, title, starts_at, area, capacity, approval, price_paise, one_liner, status) values
  ('e0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Supper No. 4', now() - interval '3 days', 'Sector 29', 20, 'host', 80000, 'Twelve strangers, one table.', 'published'),
  ('e0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Supper No. 5', now() + interval '11 days', 'Sector 29', 20, 'host', 80000, 'Draft.', 'draft'),
  ('e0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000002', 'Catan & Chai', now() + interval '6 days', 'Golf Course Road', 16, 'auto', 0, 'Bring a game.', 'published');

insert into public.event_private (event_id, venue, address, host_upi_id) values
  ('e0000000-0000-0000-0000-000000000001', 'The Long Table', '14 Galleria Market, DLF Phase IV', 'hana@okhdfc'),
  ('e0000000-0000-0000-0000-000000000003', 'Omar''s studio', 'B-12 Golf Course Road', 'omar@okicici');

insert into public.requests (id, event_id, user_id, status, approved_by, approved_at) values
  ('a0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'in', 'host', now() - interval '10 days'),
  ('a0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004', 'in', 'host', now() - interval '10 days'),
  ('a0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005', 'approved', 'host', now() - interval '4 days'),
  ('a0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000007', 'in', 'host', now() - interval '9 days'),
  ('a0000000-0000-0000-0000-000000000015', 'e0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000005', 'requested', null, null);

insert into public.payments (request_id, event_id, amount_paise, status, confirmed_by, confirmed_at) values
  ('a0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', 80017, 'paid', 'host', now() - interval '9 days'),
  ('a0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', 80031, 'paid', 'host', now() - interval '9 days'),
  ('a0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000001', 80023, 'pending', null, null),
  ('a0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000001', 80041, 'paid', 'host', now() - interval '8 days');

insert into public.check_ins (event_id, user_id, checked_in_at, method) values
  ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', now() - interval '3 days', 'qr'),
  ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004', now() - interval '3 days', 'qr'),
  ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000007', now() - interval '3 days', 'host');

insert into public.blocks (blocker_id, blocked_id) values
  ('00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000003');

-- ─── Sprint 01 additions ──────────────────────────────────────────────────
--   Maya's standing: C1 3 show-ups in 8 weeks (streak 3, Regular);
--   C2 attended, missed, attended (2 show-ups, streak 1). Her photo is uploaded by
--   `npm run seed:storage` after `db reset` (seed.sql can't upload files).
--   Nia: brand new, no profile, not yet confirmed 18+.

insert into public.events (id, community_id, title, starts_at, area, capacity, approval, price_paise, one_liner, status) values
  ('e0000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000001', 'Supper No. 3', now() - interval '17 days', 'Sector 29', 20, 'host', 0, 'Soup night.', 'published'),
  ('e0000000-0000-0000-0000-000000000005', 'c0000000-0000-0000-0000-000000000001', 'Supper No. 2', now() - interval '31 days', 'Sector 29', 20, 'host', 0, 'Pasta from scratch.', 'published'),
  ('e0000000-0000-0000-0000-000000000006', 'c0000000-0000-0000-0000-000000000002', 'Catan & Chai No. 1', now() - interval '30 days', 'Golf Course Road', 16, 'auto', 0, 'First game night.', 'published'),
  ('e0000000-0000-0000-0000-000000000007', 'c0000000-0000-0000-0000-000000000002', 'Catan & Chai No. 2', now() - interval '20 days', 'Golf Course Road', 16, 'auto', 0, 'Second game night.', 'published'),
  ('e0000000-0000-0000-0000-000000000008', 'c0000000-0000-0000-0000-000000000002', 'Catan & Chai No. 3', now() - interval '9 days', 'Golf Course Road', 16, 'auto', 0, 'Third game night.', 'published');

insert into public.community_members (community_id, user_id, role) values
  ('c0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003', 'member');

insert into public.requests (id, event_id, user_id, status, approved_by, approved_at) values
  ('a0000000-0000-0000-0000-000000000043', 'e0000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003', 'in', 'host', now() - interval '20 days'),
  ('a0000000-0000-0000-0000-000000000053', 'e0000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000003', 'in', 'host', now() - interval '34 days'),
  ('a0000000-0000-0000-0000-000000000063', 'e0000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000003', 'in', 'auto', now() - interval '33 days'),
  ('a0000000-0000-0000-0000-000000000083', 'e0000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000003', 'in', 'auto', now() - interval '12 days');

insert into public.check_ins (event_id, user_id, checked_in_at, method) values
  ('e0000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003', now() - interval '17 days', 'host'),
  ('e0000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000003', now() - interval '31 days', 'host'),
  ('e0000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000003', now() - interval '30 days', 'host'),
  ('e0000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000003', now() - interval '9 days', 'host');

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values (
  '00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000009', 'authenticated', 'authenticated',
  'nia@huco.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000009',
  '{"sub":"00000000-0000-0000-0000-000000000009","email":"nia@huco.test","email_verified":true}', 'email', now(), now(), now());
