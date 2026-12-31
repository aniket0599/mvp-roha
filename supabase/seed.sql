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
--   Ira   host with nothing yet (sprint 02): no community, no events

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

insert into public.event_private (event_id, venue_name, address) values
  ('e0000000-0000-0000-0000-000000000001', 'The Long Table', '14 Galleria Market, DLF Phase IV'),
  ('e0000000-0000-0000-0000-000000000002', 'The Long Table', null),
  ('e0000000-0000-0000-0000-000000000003', 'Omar''s studio', 'B-12 Golf Course Road');

insert into public.event_payment_details (event_id, upi_id) values
  ('e0000000-0000-0000-0000-000000000001', 'hana@okhdfc'),
  ('e0000000-0000-0000-0000-000000000002', 'hana.e2@okhdfc');

insert into public.requests (id, event_id, user_id, status, approved_by, approved_at) values
  ('a0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'in', 'host', now() - interval '10 days'),
  ('a0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004', 'in', 'host', now() - interval '10 days'),
  ('a0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005', 'approved', 'host', now() - interval '4 days'),
  ('a0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000007', 'in', 'host', now() - interval '9 days'),
  ('a0000000-0000-0000-0000-000000000015', 'e0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000005', 'requested', null, null);

insert into public.payments (request_id, event_id, amount_paise, status, confirmed_by, confirmed_at) values
  ('a0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', 80000, 'paid', 'host', now() - interval '9 days'),
  ('a0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', 80000, 'paid', 'host', now() - interval '9 days'),
  ('a0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000001', 80000, 'pending', null, null),
  ('a0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000001', 80000, 'paid', 'host', now() - interval '8 days');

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
  ('a0000000-0000-0000-0000-000000000083', 'e0000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000003', 'in', 'auto', now() - interval '12 days'),
  -- Ben came to the one Maya missed: an event with nobody marked wouldn't break her streak.
  ('a0000000-0000-0000-0000-000000000077', 'e0000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000007', 'in', 'auto', now() - interval '22 days');

insert into public.check_ins (event_id, user_id, checked_in_at, method) values
  ('e0000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003', now() - interval '17 days', 'host'),
  ('e0000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000003', now() - interval '31 days', 'host'),
  ('e0000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000003', now() - interval '30 days', 'host'),
  ('e0000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000003', now() - interval '9 days', 'host'),
  ('e0000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000007', now() - interval '20 days', 'host');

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

-- ─── Sprint 02 additions ──────────────────────────────────────────────────
--   Every event gets its creator, "hosted by" and the new text fields.
--   E9: Hana's upcoming paid event (4 days out, 7:30 pm India time), Sun poster, no cover.
--       Its venue name, address and UPI ID are unique strings used by the leak checks;
--       they appear nowhere else (not even in E9's own text).
--       Maya in (paid ₹800.17); Tara requested (₹800.42, answer); Ravi requested later (₹800.31).
--   Ira: a host with no community and no events yet, like the first real host.
--   E3's cover and photos are uploaded by `npm run seed:storage`.

update public.events e set
  created_by = c.owner_id,
  hosted_by = (select p.name from public.profiles p where p.user_id = c.owner_id),
  description = 'Long tables, strangers, and one shared pot.',
  what_to_expect = 'Three courses, two hours, everyone cooks one thing.',
  who_for = 'Anyone who likes food and new people.'
from public.communities c
where c.id = e.community_id;

update public.events set area = 'Sector 29' where id = 'e0000000-0000-0000-0000-000000000002';
update public.events set
  description = 'Bring a game you love, or learn one of ours.',
  what_to_expect = 'Chai, snacks and four tables of games.',
  who_for = 'First-timers welcome.'
where id = 'e0000000-0000-0000-0000-000000000003';

insert into public.events (
  id, community_id, created_by, title, starts_at, area, capacity, approval, price_paise, status,
  hosted_by, description, what_to_expect, who_for, custom_question, poster_color
) values (
  'e0000000-0000-0000-0000-000000000009', 'c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001',
  'Winter Supper Club',
  (date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '4 days 19 hours 30 minutes') at time zone 'Asia/Kolkata',
  'Sector 29', 15, 'host', 80000, 'published',
  'Hana', 'A long table, a slow dinner, and fifteen people you have not met yet.',
  'Four courses, one shared pot, and a seat next to someone new.', 'People who love food and want to meet new people.',
  'What should we cook together?', 'sun'
);

insert into public.event_private (event_id, venue_name, address) values
  ('e0000000-0000-0000-0000-000000000009', 'Kettle & Quince Café', 'IVYLANE77, 9 Ivy Lane, DLF Phase IV');
insert into public.event_payment_details (event_id, upi_id) values
  ('e0000000-0000-0000-0000-000000000009', 'hana.e9@okaxis');

insert into public.requests (id, event_id, user_id, status, approved_by, approved_at, answer, created_at) values
  ('a0000000-0000-0000-0000-000000000093', 'e0000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000003', 'in', 'host', now() - interval '1 day', 'Something with mushrooms', now() - interval '2 days'),
  ('a0000000-0000-0000-0000-000000000095', 'e0000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000005', 'requested', null, null, 'A big pot of rajma', now() - interval '5 hours'),
  ('a0000000-0000-0000-0000-000000000094', 'e0000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000004', 'requested', null, null, null, now() - interval '2 hours');

insert into public.payments (request_id, event_id, amount_paise, status, confirmed_by, confirmed_at, upi_reference) values
  ('a0000000-0000-0000-0000-000000000093', 'e0000000-0000-0000-0000-000000000009', 80000, 'paid', 'host', now() - interval '1 day', '433118265907'),
  ('a0000000-0000-0000-0000-000000000095', 'e0000000-0000-0000-0000-000000000009', 80000, 'pending', null, null, '433120771642'),
  ('a0000000-0000-0000-0000-000000000094', 'e0000000-0000-0000-0000-000000000009', 80000, 'pending', null, null, '433121098354');

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values (
  '00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000010', 'authenticated', 'authenticated',
  'ira@huco.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
);
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000010',
  '{"sub":"00000000-0000-0000-0000-000000000010","email":"ira@huco.test","email_verified":true}', 'email', now(), now(), now());
update public.profiles set name = 'Ira', hook = 'Hosts the best café nights in town', adult_confirmed_at = now(), is_host = true
where user_id = '00000000-0000-0000-0000-000000000010';

-- ─── Sprint 03 additions ──────────────────────────────────────────────────
--   Flat price (2 Dec): every payment above is 80000. Ravi's E9 payment gets a screenshot
--   from `npm run seed:storage`; Tara's has a reference only.
--   E3 (Omar's free event) needs approval. E10: Hana's free event, approval off,
--   capacity 3, Ben in. E11: Omar's free event, capacity 2, full (Ravi and Ben in).
--   The outbox is emptied at the end: seeding sends no emails.

update public.events set approval = 'host' where id = 'e0000000-0000-0000-0000-000000000003';
update public.payments set upi_reference = null where request_id = 'a0000000-0000-0000-0000-000000000094';

insert into public.events (
  id, community_id, created_by, title, starts_at, area, capacity, approval, price_paise, status,
  hosted_by, description, what_to_expect, who_for, poster_color
) values
  ('e0000000-0000-0000-0000-000000000010', 'c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001',
   'Sunday Walk', (date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '5 days 7 hours') at time zone 'Asia/Kolkata',
   'Leisure Valley', 3, 'auto', 0, 'published', 'Hana', 'An easy walk and chai after.', 'Five kilometres, slow pace.', 'Anyone.', 'mint'),
  ('e0000000-0000-0000-0000-000000000011', 'c0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002',
   'Chess in the Park', (date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '7 days 17 hours') at time zone 'Asia/Kolkata',
   'Sector 15', 2, 'host', 0, 'published', 'Omar', 'Two boards, blitz rules.', 'Quick games.', 'Chess players.', 'lilac');

insert into public.event_private (event_id, venue_name, address) values
  ('e0000000-0000-0000-0000-000000000010', 'Leisure Valley gate 2', 'Leisure Valley Park, Sector 29'),
  ('e0000000-0000-0000-0000-000000000011', 'Chess corner', 'Tau Devi Lal Park, Sector 15');

insert into public.requests (id, event_id, user_id, status, approved_by, approved_at) values
  ('a0000000-0000-0000-0000-000000000107', 'e0000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000007', 'in', 'auto', now() - interval '1 day'),
  ('a0000000-0000-0000-0000-000000000114', 'e0000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000004', 'in', 'host', now() - interval '1 day'),
  ('a0000000-0000-0000-0000-000000000117', 'e0000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000007', 'in', 'host', now() - interval '1 day');

-- ─── Sprint 05 additions (approve first, then pay) ─────────────────────────
--   Tara E1: approved_unpaid (her old pending E1 payment stays). Tara E9: requested, no
--   payment. Ravi E9: payment_submitted (screenshot from seed:storage).
--   Social links: Ravi and Tara. Hana shows her Instagram on her host profile; Omar has one
--   but keeps it hidden. Hana has a bio; Maya has a weekends line.

update public.requests set status = 'approved_unpaid' where id = 'a0000000-0000-0000-0000-000000000005';
delete from public.payments where request_id = 'a0000000-0000-0000-0000-000000000095';
update public.requests set status = 'payment_submitted', approved_by = 'host', approved_at = now() - interval '1 hour'
where id = 'a0000000-0000-0000-0000-000000000094';

insert into public.member_contacts (user_id, instagram, linkedin) values
  ('00000000-0000-0000-0000-000000000004', null, 'https://www.linkedin.com/in/ravi-test'),
  ('00000000-0000-0000-0000-000000000005', 'tara.reads', 'https://www.linkedin.com/in/tara-k'),
  ('00000000-0000-0000-0000-000000000001', 'hana.hosts', null),
  ('00000000-0000-0000-0000-000000000002', 'omar.plays', null);

update public.profiles set bio = 'Supper clubs in Sector 29: long tables, new people.', show_instagram = true
where user_id = '00000000-0000-0000-0000-000000000001';
update public.profiles set weekends = 'At a Sector 29 bookshop' where user_id = '00000000-0000-0000-0000-000000000003';

delete from public.notification_outbox;

-- ─── Sprint 07 additions (richer profiles) ─────────────────────────────────
--   Everyone above except Nia has a birthday and interests, so the new gate stays out of the
--   older tests. Olive and Otis are members from before sprint 07: a name and a pitch, no
--   birthday, no interests, "Later" not used.
--   Maya's card is full; Ravi has 2 interests (one short of complete); Sam has no what-you-do.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '',
  now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from (values
  ('00000000-0000-0000-0000-000000000011'::uuid, 'olive@huco.test'),
  ('00000000-0000-0000-0000-000000000012'::uuid, 'otis@huco.test')
) as u (id, email);
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now()
from auth.users u where u.email in ('olive@huco.test', 'otis@huco.test');
update public.profiles set name = 'Olive', hook = 'Presses her own flowers', adult_confirmed_at = now()
where user_id = '00000000-0000-0000-0000-000000000011';
update public.profiles set name = 'Otis', hook = 'Repairs old radios', adult_confirmed_at = now()
where user_id = '00000000-0000-0000-0000-000000000012';

insert into public.member_private (user_id, birth_date, completed_at)
select v.id, v.birth, now() from (values
  ('00000000-0000-0000-0000-000000000001'::uuid, date '1991-07-02'), ('00000000-0000-0000-0000-000000000002', '1989-11-23'),
  ('00000000-0000-0000-0000-000000000003', '1998-03-14'), ('00000000-0000-0000-0000-000000000004', '1995-09-30'),
  ('00000000-0000-0000-0000-000000000005', '2000-02-29'), ('00000000-0000-0000-0000-000000000006', '1997-05-08'),
  ('00000000-0000-0000-0000-000000000007', '1993-12-19'), ('00000000-0000-0000-0000-000000000008', '1996-06-11'),
  ('00000000-0000-0000-0000-000000000010', '1992-08-25')
) as v (id, birth);

insert into public.profile_interests (user_id, interest_id)
select v.id, i.id from (values
  ('00000000-0000-0000-0000-000000000001'::uuid, 'cooking'), ('00000000-0000-0000-0000-000000000001', 'baking'),
  ('00000000-0000-0000-0000-000000000001', 'movies'), ('00000000-0000-0000-0000-000000000002', 'tv-shows'),
  ('00000000-0000-0000-0000-000000000002', 'formula-1'), ('00000000-0000-0000-0000-000000000002', 'go-karting'),
  ('00000000-0000-0000-0000-000000000003', 'active'), ('00000000-0000-0000-0000-000000000003', 'baking'),
  ('00000000-0000-0000-0000-000000000003', 'movies'), ('00000000-0000-0000-0000-000000000003', 'running'),
  ('00000000-0000-0000-0000-000000000004', 'baking'), ('00000000-0000-0000-0000-000000000004', 'running'),
  ('00000000-0000-0000-0000-000000000005', 'mindfulness'), ('00000000-0000-0000-0000-000000000005', 'movies'),
  ('00000000-0000-0000-0000-000000000005', 'therapy'), ('00000000-0000-0000-0000-000000000006', 'movies'),
  ('00000000-0000-0000-0000-000000000006', 'padel'), ('00000000-0000-0000-0000-000000000006', 'sports'),
  ('00000000-0000-0000-0000-000000000007', 'pickleball'), ('00000000-0000-0000-0000-000000000008', 'cooking'),
  ('00000000-0000-0000-0000-000000000008', 'mindfulness'), ('00000000-0000-0000-0000-000000000010', 'cooking')
) as v (id, slug) join public.interests i on i.slug = v.slug;

update public.profiles p set profession = v.job from (values
  ('00000000-0000-0000-0000-000000000001'::uuid, 'Chef'), ('00000000-0000-0000-0000-000000000003', 'Product designer'),
  ('00000000-0000-0000-0000-000000000004', 'Baker'), ('00000000-0000-0000-0000-000000000005', 'Editor')
) as v (id, job) where p.user_id = v.id;
update public.profiles set bio = 'Moved to Gurgaon for work, stayed for the climbing gym.'
where user_id = '00000000-0000-0000-0000-000000000003';
insert into public.prompt_answers (user_id, prompt_id, answer)
select '00000000-0000-0000-0000-000000000003', id, 'the roof of our building in Pune'
from public.prompts where sort = 1;

delete from public.notification_outbox;
