-- A7: who can read what. Cast ids: 01 Hana, 02 Omar, 03 Maya, 04 Ravi, 05 Tara, 06 Sam, 07 Ben, 08 Cleo.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ── anon ──
set local role anon;
select is((select count(*) from public.profiles)::int, 0, 'anon: no profiles');
select is((select count(*) from public.community_members)::int, 0, 'anon: no community_members');
select is((select count(*) from public.event_private)::int, 0, 'anon: no event_private');
select is((select count(*) from public.requests)::int, 0, 'anon: no requests');
select is((select count(*) from public.payments)::int, 0, 'anon: no payments');
select is((select count(*) from public.check_ins)::int, 0, 'anon: no check_ins');
select is((select count(*) from public.waves)::int, 0, 'anon: no waves');
select is((select count(*) from public.connections)::int, 0, 'anon: no connections');
select is((select count(*) from public.messages)::int, 0, 'anon: no messages');
select is((select count(*) from public.feedback)::int, 0, 'anon: no feedback');
select is((select count(*) from public.member_standing)::int, 0, 'anon: no standing');
select is((select count(*) from public.event_guests)::int, 0, 'anon: no guests');
select throws_ok('select count(*) from public.notification_outbox', '42501', null, 'anon: outbox denied');
select throws_ok('select count(*) from public.blocks', '42501', null, 'anon: blocks denied');
select throws_ok('select count(*) from public.reports', '42501', null, 'anon: reports denied');
select throws_ok('select count(*) from public.analytics_events', '42501', null, 'anon: analytics denied');
select throws_ok('select count(*) from public.member_contacts', '42501', null, 'anon: member_contacts denied');
select set_eq('select id::text from public.events', array['e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000006', 'e0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000008', 'e0000000-0000-0000-0000-000000000009', 'e0000000-0000-0000-0000-000000000010', 'e0000000-0000-0000-0000-000000000011'], 'anon: every published event, not draft E2');
select is((select count(*) from public.communities)::int, 2, 'anon: communities are public');
reset role;

-- ── Sam (stranger) ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select set_eq('select user_id::text from public.profiles', array['00000000-0000-0000-0000-000000000006'], 'Sam: only his own profile');
select is((select count(*) from public.requests)::int, 0, 'Sam: no requests');
select is((select count(*) from public.payments)::int, 0, 'Sam: no payments');
select is((select count(*) from public.check_ins)::int, 0, 'Sam: no check_ins');
select is((select count(*) from public.waves)::int, 0, 'Sam: no waves');
select is((select count(*) from public.connections)::int, 0, 'Sam: no connections');
select is((select count(*) from public.event_private)::int, 0, 'Sam: no event_private');
select is((select count(*) from public.event_guests)::int, 0, 'Sam: no guest lists');
select set_eq('select user_id::text from public.member_contacts', array['00000000-0000-0000-0000-000000000006'], 'Sam: only his own contact row');
select throws_ok('select count(*) from public.notification_outbox', '42501', null, 'Sam: outbox denied');
select throws_ok('select count(*) from public.blocks', '42501', null, 'Sam: blocks denied');
select throws_ok('select count(*) from public.reports', '42501', null, 'Sam: reports denied');
select throws_ok('select count(*) from public.analytics_events', '42501', null, 'Sam: analytics denied');
reset role;

-- ── Tara (approved, unpaid) ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated"}', true);
set local role authenticated;
select set_eq('select id::text from public.requests', array['a0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000015', 'a0000000-0000-0000-0000-000000000095'], 'Tara: only her own requests');
select set_eq('select request_id::text from public.payments', array['a0000000-0000-0000-0000-000000000005'], 'Tara: only her own payments');
select is((select count(*) from public.event_private where event_id = 'e0000000-0000-0000-0000-000000000001')::int, 0, 'Tara: no E1 venue/UPI before she is in');
select is((select count(*) from public.event_guests)::int, 0, 'Tara: no guest list before she is in');
select set_eq('select user_id::text from public.member_contacts', array['00000000-0000-0000-0000-000000000005'], 'Tara: only her own contact row');
select set_eq('select user_id::text from public.profiles', array['00000000-0000-0000-0000-000000000005'], 'Tara: no other attendee profiles before she is in (B3)');
select is((select count(*) from public.member_standing where user_id <> '00000000-0000-0000-0000-000000000005')::int, 0, 'Tara: no other attendee standing before she is in (B3)');
reset role;

-- ── Maya (in) ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.event_private where event_id = 'e0000000-0000-0000-0000-000000000001')::int, 1, 'Maya: reads E1 event_private');
select is((select count(*) from public.event_private where event_id = 'e0000000-0000-0000-0000-000000000003')::int, 0, 'Maya: not E3 event_private');
select set_eq($$select user_id::text from public.event_guests where event_id = 'e0000000-0000-0000-0000-000000000001'$$,
  array['00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004'], 'Maya: E1 guests are her and Ravi, not Ben (block)');
select is((select count(*) from public.profiles where user_id = '00000000-0000-0000-0000-000000000007')::int, 0, 'Maya: cannot see Ben''s profile');
select is((select count(*) from public.check_ins where user_id = '00000000-0000-0000-0000-000000000007')::int, 0, 'Maya: cannot see Ben''s check-in');
select is((select count(*) from public.community_members where user_id = '00000000-0000-0000-0000-000000000007')::int, 0, 'Maya: cannot see Ben in C1');
select is((select count(*) from public.member_standing where user_id = '00000000-0000-0000-0000-000000000007')::int, 0, 'Maya: cannot see Ben''s standing');
select is((select count(*) from public.profiles where user_id = '00000000-0000-0000-0000-000000000004')::int, 1, 'Maya: sees Ravi (same event)');
select set_eq('select request_id::text from public.payments', array['a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000093'], 'Maya: only her own payments');
reset role;

-- ── Ben (blocked Maya) ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000007","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.profiles where user_id = '00000000-0000-0000-0000-000000000003')::int, 0, 'Ben: cannot see Maya''s profile');
select is((select count(*) from public.event_guests where user_id = '00000000-0000-0000-0000-000000000003')::int, 0, 'Ben: Maya not in his guest list');
select is((select count(*) from public.check_ins where user_id = '00000000-0000-0000-0000-000000000003')::int, 0, 'Ben: cannot see Maya''s check-in');
reset role;

-- ── Ravi: shared-community tags ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select is((select shared_communities from public.event_guests where event_id = 'e0000000-0000-0000-0000-000000000001' and user_id = '00000000-0000-0000-0000-000000000003'),
  array['Sunday Supper'], 'Ravi: Maya shows the C1 tag');
select is((select shared_communities from public.event_guests where event_id = 'e0000000-0000-0000-0000-000000000001' and user_id = '00000000-0000-0000-0000-000000000007'),
  '{}'::text[], 'Ravi: Ben is listed with no tags (opted out)');
reset role;

-- ── Hana (host of C1) ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select set_eq('select id::text from public.requests',
  array['a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000043', 'a0000000-0000-0000-0000-000000000053', 'a0000000-0000-0000-0000-000000000093', 'a0000000-0000-0000-0000-000000000094', 'a0000000-0000-0000-0000-000000000095', 'a0000000-0000-0000-0000-000000000107'],
  'Hana: every C1 request, none of C2');
select is((select count(*) from public.payments)::int, 6, 'Hana: all E1 and E9 payments');
select is((select count(*) from public.payments where event_id = 'e0000000-0000-0000-0000-000000000003')::int, 0, 'Hana: no E3 payments');
select set_eq('select event_id::text from public.event_private', array['e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000009', 'e0000000-0000-0000-0000-000000000010'], 'Hana: her own events'' private details only');
select ok((select count(*) from public.profiles where user_id in ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000007')) = 4, 'Hana: reads her requesters'' profiles');
select is((select count(*) from public.events where id = 'e0000000-0000-0000-0000-000000000002')::int, 1, 'Hana: sees her draft E2');
-- Sprint 05 (5 Dec): a host reads the social links of people who requested her events, and no one else's.
select set_eq('select user_id::text from public.requester_links where user_id <> auth.uid()',
  array['00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000005'],
  'Hana: reads links only of people who requested her events (Ravi, Tara; Maya and Ben have none)');
select is((select count(*) from public.member_contacts where user_id <> auth.uid())::int, 0, 'Hana: the contacts table itself stays owner-only');
reset role;

-- ── Omar (host of C2) ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select set_eq('select id::text from public.requests', array['a0000000-0000-0000-0000-000000000015', 'a0000000-0000-0000-0000-000000000063', 'a0000000-0000-0000-0000-000000000077', 'a0000000-0000-0000-0000-000000000083', 'a0000000-0000-0000-0000-000000000114', 'a0000000-0000-0000-0000-000000000117'], 'Omar: only C2 requests');
select is((select count(*) from public.payments where event_id = 'e0000000-0000-0000-0000-000000000001')::int, 0, 'Omar: no E1 payments');
select set_eq('select event_id::text from public.event_private', array['e0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000011'], 'Omar: only his events'' private details');
select is((select count(*) from public.events where id = 'e0000000-0000-0000-0000-000000000002')::int, 0, 'Omar: not Hana''s draft');
reset role;

-- No view or function exposes auth.users email.
select is(
  (select count(*) from information_schema.view_column_usage where view_schema = 'public' and table_schema = 'auth')::int,
  0, 'no public view reads auth tables');

select * from finish();
rollback;
