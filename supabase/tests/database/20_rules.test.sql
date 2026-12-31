-- A8: write rules and constraints. Each must fail loudly.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ── Maya ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into public.requests (event_id, user_id) values ('e0000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000003')$$,
  '23505', null, 'second request by Maya for E9 is rejected');
select throws_ok($$insert into public.requests (event_id, user_id) values ('e0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000006')$$,
  '42501', null, 'Maya cannot request for Sam');
select lives_ok($$insert into public.requests (event_id, user_id) values ('e0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003')$$,
  'Maya can request E3 for herself');
select throws_ok($$insert into public.requests (event_id, user_id) values ('e0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003')$$,
  null, 'Maya cannot request a draft event (B6)');
select throws_ok($$insert into public.requests (event_id, user_id, status) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'in')$$,
  null, 'Maya cannot insert a request already "in"');
select throws_ok($$insert into public.payments (request_id, event_id, amount_paise, status) values ('a0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', 1, 'paid')$$,
  null, 'Maya cannot insert a paid payment');
select throws_ok($$insert into public.check_ins (event_id, user_id, method) values ('e0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003', 'qr')$$,
  '42501', null, 'Maya cannot check herself in');
select throws_ok($$insert into public.connections (user_a, user_b, first_event_id) values ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'Maya cannot write connections');
-- Waves are parked (sprint 08): one refusal for everything, so no answer says who came or who blocked whom.
select throws_ok($$insert into public.waves (event_id, from_id, to_id) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003')$$, '42501', 'permission denied for table waves', 'Maya cannot wave as Ravi');
select throws_ok($$insert into public.waves (event_id, from_id, to_id) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000007')$$, '42501', 'permission denied for table waves', 'Maya cannot wave at Ben: nothing about the block');
select throws_ok($$insert into public.waves (event_id, from_id, to_id) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004')$$, '42501', 'permission denied for table waves', 'Maya cannot wave at Ravi, who came');
select throws_ok($$insert into public.waves (event_id, from_id, to_id) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000005')$$, '42501', 'permission denied for table waves', 'Maya cannot wave at Tara, who was not marked');
reset role;
select throws_ok($$insert into public.waves (event_id, from_id, to_id) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000007')$$, '23514', null, 'the parked rule still refuses a block');
select lives_ok($$insert into public.waves (event_id, from_id, to_id) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004')$$, 'a wave from Maya to Ravi, written by the database owner');
set local role authenticated;
select is((select count(*) from public.waves)::int, 1, 'Maya reads her own wave');
select is((select count(*) from public.connections)::int, 0, 'no connection yet (one-way)');
-- Updates that RLS hides affect zero rows; check they changed nothing.
update public.profiles set name = 'Hacked' where user_id = '00000000-0000-0000-0000-000000000004';
reset role;
select is((select name from public.profiles where user_id = '00000000-0000-0000-0000-000000000004'), 'Ravi', 'Maya cannot update Ravi''s profile');

-- ── Tara ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated"}', true);
set local role authenticated;
update public.requests set status = 'in' where id = 'a0000000-0000-0000-0000-000000000005';
update public.payments set status = 'paid' where request_id = 'a0000000-0000-0000-0000-000000000005';
reset role;
select is((select status::text from public.requests where id = 'a0000000-0000-0000-0000-000000000005'), 'approved_unpaid', 'Tara cannot set her own request to in');
select is((select status::text from public.payments where request_id = 'a0000000-0000-0000-0000-000000000005'), 'pending', 'Tara cannot mark herself paid');

-- ── Ravi waves back (as the database owner): one connection ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.waves)::int, 0, 'Ravi cannot read Maya''s wave to him');
reset role;
select lives_ok($$insert into public.waves (event_id, from_id, to_id) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003')$$, 'Ravi waves back');
select throws_ok($$insert into public.waves (event_id, from_id, to_id) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003')$$, '23505', null, 'a repeat wave is rejected');
set local role authenticated;
select results_eq($$select user_a::text, user_b::text, first_event_id::text from public.connections$$,
  $$values ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001')$$,
  'exactly one connection, first_event_id E1');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.connections)::int, 1, 'Maya reads the connection');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.connections)::int, 0, 'Sam does not');
reset role;

-- ── Payments: flat price; a reference can't be used twice on one event (sprint 03) ──
insert into public.requests (id, event_id, user_id, status) values
  ('b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000006', 'approved_unpaid'),
  ('b0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000006', 'requested');
select throws_ok($$insert into public.payments (request_id, event_id, amount_paise, upi_reference) values ('b0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000009', 80000, '433118265907')$$,
  '23505', null, 'Maya''s E9 reference can''t be used again on E9');
select lives_ok($$insert into public.payments (request_id, event_id, amount_paise, upi_reference) values ('b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 80000, '433118265907')$$,
  'the same reference on another event is allowed');
select throws_ok($$insert into public.payments (request_id, event_id, amount_paise, upi_reference) values ('b0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000003', 80000, '111111111111')$$,
  '23503', null, 'a payment''s event must be its request''s event');
select throws_ok($$insert into public.requests (event_id, user_id, status) values ('e0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004', 'maybe')$$,
  '22P02', null, 'request status accepts only listed values');
select throws_ok($$update public.payments set status = 'cancelled' where request_id = 'a0000000-0000-0000-0000-000000000005'$$,
  '22P02', null, 'payment status accepts only listed values');

-- ── Hosts decide (sprint 03): Omar cannot touch E9; Hana approves Tara, the payment follows ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
update public.requests set status = 'in' where id = 'a0000000-0000-0000-0000-000000000095';
update public.payments set status = 'paid' where request_id = 'a0000000-0000-0000-0000-000000000095';
reset role;
select is((select status::text from public.requests where id = 'a0000000-0000-0000-0000-000000000095'), 'requested', 'Omar cannot approve an E9 request');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
update public.payments set status = 'paid' where request_id = 'a0000000-0000-0000-0000-000000000094';
select is((select status::text from public.payments where request_id = 'a0000000-0000-0000-0000-000000000094'), 'pending', 'Hana cannot mark a payment paid directly');
update public.requests set status = 'in' where id = 'a0000000-0000-0000-0000-000000000094';
reset role;
select results_eq($$select r.status::text, p.status::text, r.approved_by::text from public.requests r join public.payments p on p.request_id = r.id where r.id = 'a0000000-0000-0000-0000-000000000094'$$,
  $$values ('in', 'paid', 'host')$$, 'Hana confirms Ravi''s payment: in, paid, by host');

-- ── Hosts check in and message only people who are in (B6) ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into public.check_ins (event_id, user_id, method) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000006', 'host')$$,
  '42501', null, 'Hana cannot check in Sam (no request)');
select throws_ok($$insert into public.check_ins (event_id, user_id, method) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005', 'host')$$,
  '42501', null, 'Hana cannot check in Tara while she is only approved');
reset role;
update public.requests set status = 'in' where id = 'a0000000-0000-0000-0000-000000000005';
set local role authenticated;
select lives_ok($$insert into public.check_ins (event_id, user_id, method) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005', 'host')$$,
  'Hana checks in Tara once she is in');
select throws_ok($$insert into public.messages (event_id, from_id, to_id, body) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000006', 'Thanks!')$$,
  '42501', null, 'Hana cannot message Sam (not at her event)');
select lives_ok($$insert into public.messages (event_id, from_id, to_id, body) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004', 'Thanks for coming!')$$,
  'Hana thanks Ravi');
reset role;

-- ── is_host: only the service role (or dashboard) ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$update public.profiles set is_host = true where user_id = '00000000-0000-0000-0000-000000000006'$$,
  '42501', null, 'Sam cannot make himself a host');
select lives_ok($$update public.profiles set show_shared_communities = false, hook = 'Shoots on Portra' where user_id = '00000000-0000-0000-0000-000000000006'$$,
  'Sam can still edit his other fields');
select throws_ok($$insert into public.profiles (user_id, is_host) values ('00000000-0000-0000-0000-000000000006', true) on conflict (user_id) do update set is_host = true$$,
  null, 'Sam cannot upsert is_host');
reset role;
select is((select is_host from public.profiles where user_id = '00000000-0000-0000-0000-000000000006'), false, 'Sam is still not a host');
select is((select show_shared_communities from public.profiles where user_id = '00000000-0000-0000-0000-000000000006'), false, 'Sam''s own edit stuck');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$update public.profiles set is_host = false where user_id = '00000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'Hana cannot change her own is_host');
reset role;
set local role service_role;
select lives_ok($$update public.profiles set is_host = true where user_id = '00000000-0000-0000-0000-000000000006'$$, 'the service role can make Sam a host');
reset role;
select is((select is_host from public.profiles where user_id = '00000000-0000-0000-0000-000000000006'), true, 'Sam is a host now');

-- First sign-in trigger: empty profile with is_host false, exactly once.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000f1', 'authenticated', 'authenticated', 'new@huco.test', '', '{}', '{"is_host":true}', now(), now());
select results_eq($$select is_host, name from public.profiles where user_id = '00000000-0000-0000-0000-0000000000f1'$$,
  $$values (false, null::text)$$, 'new auth user gets one empty, non-host profile');

-- ── member_contacts ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$insert into public.member_contacts (user_id, phone) values ('00000000-0000-0000-0000-000000000004', '+91 98100 00004') on conflict (user_id) do update set phone = excluded.phone$$, 'Ravi adds his own phone');
select lives_ok($$update public.member_contacts set whatsapp_opt_in = true where user_id = '00000000-0000-0000-0000-000000000004'$$, 'Ravi updates it');
select is((select whatsapp_opt_in from public.member_contacts where user_id = '00000000-0000-0000-0000-000000000004'), true, 'Ravi reads it back');
select throws_ok($$insert into public.member_contacts (user_id, phone) values ('00000000-0000-0000-0000-000000000005', '+91 98100 00005')$$, '42501', null, 'Ravi cannot add Tara''s phone');
update public.member_contacts set phone = '+91 90000 00000' where user_id = '00000000-0000-0000-0000-000000000003';
reset role;
select is((select phone from public.member_contacts where user_id = '00000000-0000-0000-0000-000000000003'), '+91 98100 00003', 'Ravi cannot change Maya''s phone');

-- ── analytics_events ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$insert into public.analytics_events (name, user_id) values ('page_viewed', '00000000-0000-0000-0000-000000000004')$$, 'Ravi logs his own event');
select throws_ok($$insert into public.analytics_events (name, user_id) values ('page_viewed', '00000000-0000-0000-0000-000000000003')$$, '42501', null, 'Ravi cannot log as Maya');
select throws_ok($$insert into public.analytics_events (name, user_id) values ('page_viewed', null)$$, '42501', null, 'Ravi cannot log a null-user event');
select throws_ok($$insert into public.analytics_events (name, user_id) values ('anything_goes', '00000000-0000-0000-0000-000000000004')$$, '23514', null, 'Ravi cannot log an unknown event name (B6)');
select throws_ok($$select count(*) from public.analytics_events$$, '42501', null, 'Ravi cannot read analytics');
select throws_ok($$update public.analytics_events set name = 'x'$$, '42501', null, 'Ravi cannot update analytics');
select throws_ok($$delete from public.analytics_events$$, '42501', null, 'Ravi cannot delete analytics');
reset role;
set local role anon;
select throws_ok($$insert into public.analytics_events (name, user_id) values ('page_viewed', null)$$, '42501', null, 'anon cannot insert analytics directly');
reset role;

-- ── member_standing is derived from check_ins ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select results_eq($$select show_ups, streak from public.member_standing where user_id = '00000000-0000-0000-0000-000000000003' and community_id = 'c0000000-0000-0000-0000-000000000001'$$,
  $$values (3, 3)$$, 'Maya: 3 show-ups, streak 3 in C1');
reset role;
delete from public.check_ins where user_id = '00000000-0000-0000-0000-000000000003' and event_id = 'e0000000-0000-0000-0000-000000000001';
set local role authenticated;
select results_eq($$select show_ups, streak from public.member_standing where user_id = '00000000-0000-0000-0000-000000000003' and community_id = 'c0000000-0000-0000-0000-000000000001'$$,
  $$values (2, 0)$$, 'Maya: 2 show-ups, streak 0 after her latest C1 check-in is removed');
select throws_ok($$update public.member_standing set show_ups = 5$$, null, null, 'standing is not writable');
reset role;
select hasnt_column('public', 'profiles', 'show_ups', 'no stored standing on profiles');

select * from finish();
rollback;
