-- Sprint 02: event writes, publish and lock rules, venue/address/UPI privacy, photos.
-- Cast: 01 Hana (host C1), 02 Omar (host C2), 03 Maya (in E9), 04 Ravi (requested E9, in E1),
-- 05 Tara (requested E9, approved E1), 06 Sam, 07 Ben, 08 Cleo (cohost C1), 09 Nia, 10 Ira (host, nothing yet).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Helper ids
\set e9 '''e0000000-0000-0000-0000-000000000009'''
\set e2 '''e0000000-0000-0000-0000-000000000002'''

-- ── Shape ──
select ok((select code ~ '^[a-hjkmnp-z2-9]{8}$' from public.events where id = :e9), 'E9 has an 8-character share code');
select is((select count(distinct code) from public.events)::int, (select count(*) from public.events)::int, 'codes are unique');
select hasnt_column('public', 'event_private', 'host_upi_id', 'the UPI ID left event_private');
select hasnt_column('public', 'events', 'venue_name', 'venue name is not on the public events table');
select results_eq($$select public, file_size_limit from storage.buckets where id = 'event-photos'$$,
  $$values (true, 5242880::bigint)$$, 'event-photos is public by URL, 5 MB');
select is((select count(*) from pg_publication_tables where tablename in ('event_private', 'event_payment_details'))::int, 0,
  'neither private table is in a realtime publication');

-- ── Venue name and address: in and hosts only (criterion 13, database part) ──
create temp table matrix (uid uuid, who text, sees boolean);
insert into matrix values
  ('00000000-0000-0000-0000-000000000001', 'Hana (host)', true),
  ('00000000-0000-0000-0000-000000000008', 'Cleo (cohost, read rule from sprint 00)', true),
  ('00000000-0000-0000-0000-000000000003', 'Maya (in)', true),
  ('00000000-0000-0000-0000-000000000009', 'Nia', false),
  ('00000000-0000-0000-0000-000000000006', 'Sam', false),
  ('00000000-0000-0000-0000-000000000005', 'Tara (requested)', false),
  ('00000000-0000-0000-0000-000000000004', 'Ravi (requested)', false),
  ('00000000-0000-0000-0000-000000000007', 'Ben', false),
  ('00000000-0000-0000-0000-000000000002', 'Omar (other host)', false),
  ('00000000-0000-0000-0000-000000000010', 'Ira (other host)', false);

do $$
declare
  m record;
  n int;
begin
  for m in select * from matrix loop
    perform set_config('request.jwt.claims', json_build_object('sub', m.uid, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from public.event_private where event_id = 'e0000000-0000-0000-0000-000000000009';
    reset role;
    perform set_config('test.' || replace(split_part(m.who, ' ', 1), ' ', ''), n::text, true);
  end loop;
end $$;

select is(current_setting('test.Hana')::int, 1, 'Hana reads E9 venue name and address');
select is(current_setting('test.Cleo')::int, 1, 'Cleo (cohost) reads them (sprint 00 read rule)');
select is(current_setting('test.Maya')::int, 1, 'Maya (in) reads them');
select is(current_setting('test.Nia')::int, 0, 'Nia does not');
select is(current_setting('test.Sam')::int, 0, 'Sam does not');
select is(current_setting('test.Tara')::int, 0, 'Tara (requested, not in) does not');
select is(current_setting('test.Ravi')::int, 0, 'Ravi (requested, not in) does not');
select is(current_setting('test.Ben')::int, 0, 'Ben does not');
select is(current_setting('test.Omar')::int, 0, 'Omar (other host) does not');
select is(current_setting('test.Ira')::int, 0, 'Ira (other host) does not');

set local role anon;
select is((select count(*) from public.event_private)::int, 0, 'anon: no venue names or addresses');
select throws_ok('select count(*) from public.event_payment_details', '42501', null, 'anon: UPI IDs denied');
reset role;

-- Per event: Ravi is in E1, so he reads E1's address but not E9's.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select set_eq('select event_id::text from public.event_private', array['e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000011'], 'Ravi: the events he is in (E1, E11), never E9');
reset role;

-- A state change applies at once.
update public.requests set status = 'declined' where id = 'a0000000-0000-0000-0000-000000000093';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.event_private where event_id = :e9)::int, 0, 'Maya declined: no address');
reset role;
update public.requests set status = 'in' where id = 'a0000000-0000-0000-0000-000000000093';

-- ── UPI ID: since sprint 05 only the writing host and guests approved to pay ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.event_payment_details where event_id = :e9)::int, 0, 'Sam (no request) cannot read E9''s UPI ID');
select is((select count(*) from public.event_payment_details where event_id = :e2)::int, 0, 'Sam cannot read draft E2''s UPI ID');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000008","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.event_payment_details where event_id = :e2)::int, 0, 'Cleo (cohost, paused) cannot read draft E2''s UPI ID');
reset role;
select is((select count(*) from public.event_payment_details where event_id = 'e0000000-0000-0000-0000-000000000003')::int, 0, 'free E3 has no UPI ID');

-- ── Requests: answer and reference stay with the requester and hosts (criterion 16) ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.requests where id = 'a0000000-0000-0000-0000-000000000095')::int, 0, 'Ravi cannot read Tara''s answer');
select is((select count(*) from public.payments where request_id = 'a0000000-0000-0000-0000-000000000095')::int, 0, 'Ravi cannot read Tara''s reference');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.requests where event_id = :e9)::int, 0, 'Omar cannot read E9''s requests');
reset role;

-- ── Who writes (criterion 8) ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000008","role":"authenticated"}', true);
set local role authenticated;
update public.events set title = 'Cleo was here' where id = :e9;
select throws_ok($$insert into public.events (community_id, created_by, title, starts_at) values ('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000008', 'Cleo''s event', now() + interval '3 days')$$,
  '42501', null, 'Cleo (cohost, not host) cannot create an event');
update public.event_private set address = 'nope' where event_id = :e9;
reset role;
select isnt((select title from public.events where id = :e9), 'Cleo was here', 'Cleo cannot edit E9');
select isnt((select address from public.event_private where event_id = :e9), 'nope', 'Cleo cannot edit E9''s address');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into public.events (community_id, created_by, title, starts_at) values ('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000006', 'Sam''s event', now() + interval '3 days')$$,
  '42501', null, 'Sam cannot create an event');
select throws_ok($$insert into public.event_payment_details (event_id, upi_id) values ('e0000000-0000-0000-0000-000000000003', 'sam@okaxis')$$,
  '42501', null, 'Sam cannot add a UPI ID');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
update public.events set title = 'Omar was here' where id = :e9;
select is((select count(*) from public.events where id = :e2)::int, 0, 'Omar cannot see Hana''s draft');
reset role;
select isnt((select title from public.events where id = :e9), 'Omar was here', 'Omar cannot edit E9');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into public.events (community_id, created_by, title, starts_at) values ('c0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'In Omar''s', now() + interval '3 days')$$,
  '42501', null, 'Hana cannot create an event in C2');

-- ── Validation and publish rules (criterion 3) ──
select throws_ok($$update public.events set starts_at = now() - interval '1 hour' where id = 'e0000000-0000-0000-0000-000000000009'$$, '23514', null, 'E9 cannot move into the past');
select throws_ok($$update public.events set title = repeat('a', 61) where id = 'e0000000-0000-0000-0000-000000000009'$$, '23514', null, '61-character title refused');
select throws_ok($$update public.events set title = '   ' where id = 'e0000000-0000-0000-0000-000000000009'$$, '23514', null, 'blank title refused');
select throws_ok($$update public.events set area = repeat('a', 41) where id = 'e0000000-0000-0000-0000-000000000009'$$, '23514', null, '41-character area refused');
select throws_ok($$update public.events set capacity = 1 where id = 'e0000000-0000-0000-0000-000000000002'$$, '23514', null, 'capacity 1 refused');
select throws_ok($$update public.events set capacity = 201 where id = 'e0000000-0000-0000-0000-000000000002'$$, '23514', null, 'capacity 201 refused');
select throws_ok($$update public.events set price_paise = 1000100 where id = 'e0000000-0000-0000-0000-000000000002'$$, '23514', null, '₹10,001 refused');
select throws_ok($$update public.events set price_paise = 80050 where id = 'e0000000-0000-0000-0000-000000000002'$$, '23514', null, '₹800.50 refused (whole rupees)');
select throws_ok($$update public.events set description = repeat('a', 1001) where id = 'e0000000-0000-0000-0000-000000000002'$$, '23514', null, '1001-character description refused');
select throws_ok($$update public.event_private set venue_name = repeat('a', 81) where event_id = 'e0000000-0000-0000-0000-000000000002'$$, '23514', null, '81-character venue name refused');
select throws_ok($$update public.event_payment_details set upi_id = 'no-at-sign' where event_id = 'e0000000-0000-0000-0000-000000000002'$$, '23514', null, 'UPI ID without @ refused');
select throws_ok($$update public.events set status = 'published', hosted_by = 'Hana' where id = 'e0000000-0000-0000-0000-000000000002'$$, '23514', null, 'E2 cannot publish without an address');
select throws_ok($$update public.events set photo_paths = array['e0000000-0000-0000-0000-000000000009/a.jpg','e0000000-0000-0000-0000-000000000009/b.jpg','e0000000-0000-0000-0000-000000000009/c.jpg','e0000000-0000-0000-0000-000000000009/d.jpg','e0000000-0000-0000-0000-000000000009/e.jpg','e0000000-0000-0000-0000-000000000009/f.jpg','e0000000-0000-0000-0000-000000000009/g.jpg'] where id = 'e0000000-0000-0000-0000-000000000009'$$, '23514', null, 'a 7th photo refused');
select throws_ok($$update public.events set photo_paths = array['e0000000-0000-0000-0000-000000000003/x.jpg'] where id = 'e0000000-0000-0000-0000-000000000009'$$, '23514', null, 'photos must be in the event''s own folder');
select throws_ok($$update public.events set code = 'aaaaaaaa' where id = 'e0000000-0000-0000-0000-000000000009'$$, '42501', null, 'the code never changes');

-- ── Locks once people have requested (criterion 4) ──
select throws_ok($$update public.events set price_paise = 90000 where id = 'e0000000-0000-0000-0000-000000000009'$$, '23514', null, 'E9 price locked (has requests)');
select throws_ok($$update public.event_payment_details set upi_id = 'other@okaxis' where event_id = 'e0000000-0000-0000-0000-000000000009'$$, '23514', null, 'E9 UPI ID locked (has requests)');
select lives_ok($$update public.events set price_paise = 90000 where id = 'e0000000-0000-0000-0000-000000000002'$$, 'draft E2 (no requests) can change price');
reset role;
update public.requests set status = 'in' where id in ('a0000000-0000-0000-0000-000000000094', 'a0000000-0000-0000-0000-000000000095');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$update public.events set capacity = 2 where id = 'e0000000-0000-0000-0000-000000000009'$$, '23514', null, 'capacity cannot go below the 3 people in');
reset role;

-- ── Ira's first event creates her community (criterion 1, database part) ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000010","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$insert into public.communities (id, slug, name, owner_id) values ('c0000000-0000-0000-0000-000000000010', 'ira-nights', 'Ira''s nights', '00000000-0000-0000-0000-000000000010')$$, 'Ira creates her community');
select lives_ok($$insert into public.community_members (community_id, user_id, role) values ('c0000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000010', 'host')$$, 'Ira joins it as host');
select lives_ok($$insert into public.events (id, community_id, created_by, title, starts_at, area, hosted_by, capacity, price_paise) values ('e0000000-0000-0000-0000-000000000020', 'c0000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000010', 'Ira''s café night', now() + interval '5 days', 'Sector 44', 'Ira', 15, 80000)$$, 'Ira creates a draft');
select lives_ok($$insert into public.event_private (event_id, venue_name, address) values ('e0000000-0000-0000-0000-000000000020', 'Blue Door', '1 Main Road')$$, 'Ira adds the venue');
select throws_ok($$update public.events set status = 'published' where id = 'e0000000-0000-0000-0000-000000000020'$$, '23514', null, 'a paid event needs a UPI ID to publish');
select lives_ok($$insert into public.event_payment_details (event_id, upi_id) values ('e0000000-0000-0000-0000-000000000020', 'ira@okaxis')$$, 'Ira adds her UPI ID');
select lives_ok($$update public.events set status = 'published' where id = 'e0000000-0000-0000-0000-000000000020'$$, 'Ira publishes');
select lives_ok($$update public.events set price_paise = 70000 where id = 'e0000000-0000-0000-0000-000000000020'$$, 'no requests yet: Ira can still change the price');
select throws_ok($$insert into public.community_members (community_id, user_id, role) values ('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000010', 'host')$$, '42501', null, 'Ira cannot make herself host of Hana''s community');
reset role;

-- Only the creator changes price and UPI ID: Omar as a second host of Ira's community.
insert into public.community_members (community_id, user_id, role) values ('c0000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000002', 'host');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$update public.events set title = 'Ira''s café night, again' where id = 'e0000000-0000-0000-0000-000000000020'$$, 'a second host edits the title');
select throws_ok($$update public.events set price_paise = 60000 where id = 'e0000000-0000-0000-0000-000000000020'$$, '42501', null, 'but not the price');
select throws_ok($$update public.event_payment_details set upi_id = 'omar@okaxis' where event_id = 'e0000000-0000-0000-0000-000000000020'$$, '42501', null, 'or the UPI ID');
reset role;

-- ── Photos: only the event's host writes (criteria 5 and 8) ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('event-photos', 'e0000000-0000-0000-0000-000000000009/x.jpg', '00000000-0000-0000-0000-000000000006')$$, '42501', null, 'Sam cannot upload to E9''s photos');
select is((select count(*) from storage.objects where bucket_id = 'event-photos')::int, 0, 'Sam cannot list event photos');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000008","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('event-photos', 'e0000000-0000-0000-0000-000000000009/x.jpg', '00000000-0000-0000-0000-000000000008')$$, '42501', null, 'Cleo (cohost) cannot upload to E9''s photos');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('event-photos', 'e0000000-0000-0000-0000-000000000009/cover.jpg', '00000000-0000-0000-0000-000000000001')$$, 'Hana uploads to E9''s photos');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('event-photos', 'e0000000-0000-0000-0000-000000000003/x.jpg', '00000000-0000-0000-0000-000000000001')$$, '42501', null, 'Hana cannot upload to Omar''s E3');
reset role;

-- No public view or function exposes the venue name, address or UPI ID.
select is((select count(*) from information_schema.view_column_usage
  where view_schema = 'public' and table_name in ('event_private', 'event_payment_details'))::int, 0, 'no public view reads the private tables');

select * from finish();
rollback;
