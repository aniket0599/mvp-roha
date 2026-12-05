-- Sprint 05: approve first, then pay (replaces sprint 03's pay-first tests).
-- Cast: 01 Hana (writing host C1: E9 paid ₹800, E10 free auto cap 3), 02 Omar (host C2: E3 free
-- approval on, E11 free full), 03 Maya (in E9), 04 Ravi (payment_submitted E9, screenshot; in E11),
-- 05 Tara (requested E9, has links), 06 Sam (no links), 07 Ben (in E10, E11), 08 Cleo (cohost C1),
-- 09 Nia (first run not done).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

\set e9 '''e0000000-0000-0000-0000-000000000009'''
\set hana '''{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}'''
\set omar '''{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}'''
\set ravi '''{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}'''
\set tara '''{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated"}'''
\set sam '''{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}'''
\set ben '''{"sub":"00000000-0000-0000-0000-000000000007","role":"authenticated"}'''
\set cleo '''{"sub":"00000000-0000-0000-0000-000000000008","role":"authenticated"}'''

-- ── Shape ──
select is((select count(*) from pg_indexes where indexname = 'payments_unique_pending_amount')::int, 0, 'no unique amounts (flat price)');
select results_eq($$select public, file_size_limit from storage.buckets where id = 'payment-proofs'$$, $$values (false, 5242880::bigint)$$, 'payment-proofs is private, 5 MB');
select set_eq('select key from public.email_templates',
  array['welcome', 'request_received', 'new_request', 'approved_pay', 'payment_submitted', 'you_are_in', 'declined', 'seat_released'], 'eight email templates');
select ok((select body not like '%refund_line%' from public.email_templates where key = 'declined'), 'declined has no refund line');
select ok((select body not like '%payment_line%' from public.email_templates where key = 'new_request'), 'new request has no payment line');
select is((select count(*) from public.notification_outbox)::int, 0, 'seeding queued no emails');
select throws_ok($$update public.events set approval = 'auto' where id = 'e0000000-0000-0000-0000-000000000009'$$, '23514', null, 'a paid event can''t turn approval off');
select hasnt_trigger('public', 'requests', 'requests_need_payment', 'pay-first constraint is gone');
select hasnt_function('public', 'request_to_join', array['uuid', 'text', 'text', 'text'], 'old pay-first request_to_join is gone');
select is((select spots_taken from public.events where id = :e9), 2, 'E9 holds 2 seats (Maya in, Ravi payment submitted); Tara''s request holds none');

-- ── Production rows from pay-first (R8): a paid request with a pending payment moves; nothing else ──
insert into public.requests (id, event_id, user_id, status, created_at) values
  ('f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000007', 'requested', now()),
  ('f0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000007', 'requested', now());
insert into public.payments (request_id, event_id, amount_paise, upi_reference) values
  ('f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000009', 80000, '777777777777');
select is(private.migrate_pay_first(), 1, 'one pay-first row moves');
select results_eq($$select id::text, status::text from public.requests where id::text like 'f0000000%' order by id$$,
  $$values ('f0000000-0000-0000-0000-000000000001', 'payment_submitted'), ('f0000000-0000-0000-0000-000000000002', 'requested')$$,
  'paid with payment → payment_submitted; free stays requested');
select is((select status::text from public.requests where id = 'a0000000-0000-0000-0000-000000000095'), 'requested', 'Tara (paid, no payment) stays requested');
delete from public.payments where request_id::text like 'f0000000%';
delete from public.requests where id::text like 'f0000000%';
delete from public.notification_outbox;

-- ── Sam requests E9: needs a social link; nothing about paying yet ──
select set_config('request.jwt.claims', :sam, true);
set local role authenticated;
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000009', 'Dal makhani')$$, '23514', 'add your Instagram or LinkedIn', 'a paid request needs Instagram or LinkedIn');
select lives_ok($$update public.member_contacts set instagram = 'sam.shoots' where user_id = '00000000-0000-0000-0000-000000000006'$$, 'Sam adds his Instagram');
select is(public.request_to_join('e0000000-0000-0000-0000-000000000009', 'Dal makhani'), 'requested', 'Sam''s request is sent');
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000009')$$, '23505', null, 'a second request is refused');
select is((select count(*) from public.event_payment_details where event_id = :e9)::int, 0, 'requested: Sam cannot read the UPI ID');
select throws_ok($$select public.submit_payment((select id from public.requests where user_id = '00000000-0000-0000-0000-000000000006' and event_id = 'e0000000-0000-0000-0000-000000000009'), '123412341234')$$,
  '23514', 'already requested', 'requested: Sam cannot pay first');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('payment-proofs', 'e0000000-0000-0000-0000-000000000009/00000000-0000-0000-0000-000000000006/x.jpg', '00000000-0000-0000-0000-000000000006')$$,
  '42501', null, 'requested: Sam cannot upload a proof');
select throws_ok($$insert into public.payments (request_id, event_id, amount_paise) values ((select id from public.requests where user_id = '00000000-0000-0000-0000-000000000006' and event_id = 'e0000000-0000-0000-0000-000000000009'), 'e0000000-0000-0000-0000-000000000009', 80000)$$,
  '42501', null, 'no direct payment inserts');
update public.requests set status = 'approved_unpaid' where user_id = '00000000-0000-0000-0000-000000000006';
reset role;
select is((select status::text from public.requests where user_id = '00000000-0000-0000-0000-000000000006' and event_id = :e9), 'requested', 'Sam cannot approve himself');
select is((select count(*) from public.payments where request_id = (select id from public.requests where user_id = '00000000-0000-0000-0000-000000000006' and event_id = :e9))::int, 0, 'no payment row for a request');
select is((select count(*) from public.notification_outbox where template = 'request_received' and user_id = '00000000-0000-0000-0000-000000000006')::int, 1, 'request received queued for Sam');
select is((select count(*) from public.notification_outbox where template = 'new_request' and user_id = '00000000-0000-0000-0000-000000000001')::int, 1, 'new request queued for Hana');
select is((select count(*) from public.notification_outbox where template = 'new_request' and user_id = '00000000-0000-0000-0000-000000000008')::int, 0, 'not for Cleo (cohost)');

-- ── Who may approve ──
select set_config('request.jwt.claims', :cleo, true);
set local role authenticated;
update public.requests set status = 'approved_unpaid' where id = 'a0000000-0000-0000-0000-000000000095';
select is((select count(*) from public.payments where event_id = :e9)::int, 0, 'Cleo (cohost) reads no payments');
select is((select count(*) from storage.objects where bucket_id = 'payment-proofs')::int, 0, 'Cleo reads no screenshots');
select is((select count(*) from public.requester_links)::int, 0, 'Cleo reads no social links');
reset role;
select is((select status::text from public.requests where id = 'a0000000-0000-0000-0000-000000000095'), 'requested', 'Cleo (cohost) cannot approve');
select set_config('request.jwt.claims', :omar, true);
set local role authenticated;
update public.requests set status = 'approved_unpaid' where id = 'a0000000-0000-0000-0000-000000000095';
select set_eq('select user_id::text from public.requester_links where user_id <> auth.uid()',
  array['00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000005'],
  'Omar reads only his own requesters'' links (Ravi on E11, Tara on E3), not Sam''s (Hana''s event only)');
reset role;
select is((select status::text from public.requests where id = 'a0000000-0000-0000-0000-000000000095'), 'requested', 'a host of another event cannot approve');

-- ── Hana approves Tara: a seat is held, then Tara pays ──
select set_config('request.jwt.claims', :hana, true);
set local role authenticated;
select set_eq('select user_id::text from public.requester_links where user_id <> auth.uid()',
  array['00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000006'],
  'Hana reads the links of Ravi, Tara and Sam (they requested her events)');
select is((select count(*) from public.member_contacts where user_id <> auth.uid())::int, 0, 'Hana: no rows (no phone) from the contacts table itself');
select throws_ok($$update public.requests set status = 'in' where id = 'a0000000-0000-0000-0000-000000000095'$$, '23514', null, 'a paid request can''t go straight in');
select throws_ok($$update public.requests set answer = 'edited' where id = 'a0000000-0000-0000-0000-000000000095'$$, '42501', null, 'Hana cannot edit an answer');
select lives_ok($$update public.requests set status = 'approved_unpaid' where id = 'a0000000-0000-0000-0000-000000000095'$$, 'Hana approves Tara');
select throws_ok($$update public.requests set status = 'declined' where id = 'a0000000-0000-0000-0000-000000000095'$$, '23514', 'already approved_unpaid', 'an approved guest can''t be declined (release instead)');
reset role;
select results_eq($$select status::text, approved_by::text from public.requests where id = 'a0000000-0000-0000-0000-000000000095'$$, $$values ('approved_unpaid', 'host')$$, 'Tara: approved_unpaid by host');
select is((select spots_taken from public.events where id = :e9), 3, 'the approval holds a seat');
select is((select count(*) from public.notification_outbox where template = 'approved_pay' and user_id = '00000000-0000-0000-0000-000000000005')::int, 1, 'approved: pay to lock queued for Tara');

select set_config('request.jwt.claims', :tara, true);
set local role authenticated;
select is((select upi_id from public.event_payment_details where event_id = :e9), 'hana.e9@okaxis', 'approved: Tara reads the UPI ID');
select lives_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('payment-proofs', 'e0000000-0000-0000-0000-000000000009/00000000-0000-0000-0000-000000000005/proof.jpg', '00000000-0000-0000-0000-000000000005')$$, 'approved: Tara uploads into her own folder');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('payment-proofs', 'e0000000-0000-0000-0000-000000000009/00000000-0000-0000-0000-000000000006/x.jpg', '00000000-0000-0000-0000-000000000005')$$, '42501', null, 'but not into Sam''s');
select throws_ok($$select public.submit_payment('a0000000-0000-0000-0000-000000000095')$$, '23514', 'add the UPI reference or a screenshot', 'proof required');
select throws_ok($$select public.submit_payment('a0000000-0000-0000-0000-000000000095', '12345')$$, '23514', 'a UPI reference is 12 digits', 'a reference is 12 digits');
select throws_ok($$select public.submit_payment('a0000000-0000-0000-0000-000000000095', '433118265907')$$, '23505', null, 'Maya''s reference can''t be reused on E9');
select throws_ok($$select public.submit_payment('a0000000-0000-0000-0000-000000000095', null, 'e0000000-0000-0000-0000-000000000009/00000000-0000-0000-0000-000000000006/x.jpg')$$, '23514', null, 'a screenshot outside her folder is refused');
select throws_ok($$select public.submit_payment('a0000000-0000-0000-0000-000000000094', '555555555555')$$, '42501', null, 'Tara cannot pay on Ravi''s request');
select is(public.submit_payment('a0000000-0000-0000-0000-000000000095', '4331 2222 3333'), 'payment_submitted', 'Tara sends her reference (spaces fine)');
select is(public.submit_payment('a0000000-0000-0000-0000-000000000095', '433122223334', 'e0000000-0000-0000-0000-000000000009/00000000-0000-0000-0000-000000000005/proof.jpg'), 'payment_submitted', 'Tara corrects her proof');
reset role;
select results_eq($$select p.amount_paise, p.status::text, p.upi_reference, p.screenshot_path is not null from public.payments p where p.request_id = 'a0000000-0000-0000-0000-000000000095'$$,
  $$values (80000, 'pending', '433122223334', true)$$, 'one payment row: ₹800, pending, corrected proof');
select is((select count(*) from public.notification_outbox where template = 'payment_submitted' and user_id = '00000000-0000-0000-0000-000000000001')::int, 1, 'payment to check queued for Hana once (not again on correction)');

select set_config('request.jwt.claims', :sam, true);
set local role authenticated;
select is((select count(*) from public.payments where request_id = 'a0000000-0000-0000-0000-000000000095')::int, 0, 'Sam cannot read Tara''s payment');
select is((select count(*) from public.requester_links)::int, 0, 'Sam (a member) reads no one''s links');
reset role;

-- ── Hana confirms Tara (in), releases Ravi (void), approves and releases Sam ──
select set_config('request.jwt.claims', :hana, true);
set local role authenticated;
select is((select count(*) from storage.objects where bucket_id = 'payment-proofs')::int, 2, 'Hana sees Ravi''s and Tara''s screenshots');
select lives_ok($$update public.requests set status = 'in' where id = 'a0000000-0000-0000-0000-000000000095'$$, 'Hana confirms Tara''s payment');
select lives_ok($$update public.requests set status = 'released' where id = 'a0000000-0000-0000-0000-000000000094'$$, 'Hana releases Ravi (payment not found)');
select throws_ok($$update public.requests set status = 'in' where id = 'a0000000-0000-0000-0000-000000000094'$$, '23514', 'already released', 'a released seat can''t be confirmed');
select lives_ok($$update public.requests set status = 'approved_unpaid' where user_id = '00000000-0000-0000-0000-000000000006' and event_id = 'e0000000-0000-0000-0000-000000000009'$$, 'Hana approves Sam');
reset role;
select results_eq($$select r.status::text, p.status::text, p.confirmed_by::text from public.requests r join public.payments p on p.request_id = r.id where r.id = 'a0000000-0000-0000-0000-000000000095'$$,
  $$values ('in', 'paid', 'host')$$, 'Tara: in, paid, confirmed by host');
select results_eq($$select r.status::text, p.status::text from public.requests r join public.payments p on p.request_id = r.id where r.id = 'a0000000-0000-0000-0000-000000000094'$$,
  $$values ('released', 'void')$$, 'Ravi: released, payment void');
select is((select count(*) from public.notification_outbox where template = 'you_are_in' and user_id = '00000000-0000-0000-0000-000000000005')::int, 1, 'you''re in queued for Tara');
select is((select count(*) from public.notification_outbox where template = 'seat_released' and user_id = '00000000-0000-0000-0000-000000000004')::int, 1, 'seat released queued for Ravi');

select set_config('request.jwt.claims', :tara, true);
set local role authenticated;
select is((select count(*) from public.event_payment_details where event_id = :e9)::int, 0, 'in: Tara no longer reads the UPI ID');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('payment-proofs', 'e0000000-0000-0000-0000-000000000009/00000000-0000-0000-0000-000000000005/late.jpg', '00000000-0000-0000-0000-000000000005')$$, '42501', null, 'in: no more uploads');
reset role;
select set_config('request.jwt.claims', :ravi, true);
set local role authenticated;
select throws_ok($$select public.submit_payment('a0000000-0000-0000-0000-000000000094', '888888888888')$$, '23514', 'already released', 'released: Ravi cannot pay');
select is((select count(*) from public.event_payment_details where event_id = :e9)::int, 0, 'released: no UPI ID');
reset role;

-- Sam pays with a reference, is released; the reference stays blocked on E9.
select set_config('request.jwt.claims', :sam, true);
set local role authenticated;
select is(public.submit_payment((select id from public.requests where user_id = '00000000-0000-0000-0000-000000000006' and event_id = 'e0000000-0000-0000-0000-000000000009'), '999988887777'), 'payment_submitted', 'Sam pays');
reset role;
select set_config('request.jwt.claims', :hana, true);
set local role authenticated;
select lives_ok($$update public.requests set status = 'released' where user_id = '00000000-0000-0000-0000-000000000006' and event_id = 'e0000000-0000-0000-0000-000000000009'$$, 'Hana releases Sam');
reset role;
select is((select count(*) from public.payments where upi_reference = '999988887777' and status = 'void')::int, 1, 'Sam''s payment is void, reference kept');
update public.member_contacts set instagram = 'ben.chai' where user_id = '00000000-0000-0000-0000-000000000007';
insert into public.member_contacts (user_id, instagram) values ('00000000-0000-0000-0000-000000000007', 'ben.chai') on conflict (user_id) do nothing;
select set_config('request.jwt.claims', :ben, true);
set local role authenticated;
select is(public.request_to_join('e0000000-0000-0000-0000-000000000009'), 'requested', 'Ben requests E9');
reset role;
select set_config('request.jwt.claims', :hana, true);
set local role authenticated;
select lives_ok($$update public.requests set status = 'approved_unpaid' where user_id = '00000000-0000-0000-0000-000000000007' and event_id = 'e0000000-0000-0000-0000-000000000009'$$, 'Hana approves Ben');
reset role;
select set_config('request.jwt.claims', :ben, true);
set local role authenticated;
select throws_ok($$select public.submit_payment((select id from public.requests where user_id = '00000000-0000-0000-0000-000000000007' and event_id = 'e0000000-0000-0000-0000-000000000009'), '999988887777')$$, '23505', null, 'a void payment''s reference can''t be reused');
reset role;
select set_config('request.jwt.claims', :hana, true);
set local role authenticated;
select lives_ok($$update public.requests set status = 'released' where user_id = '00000000-0000-0000-0000-000000000007' and event_id = 'e0000000-0000-0000-0000-000000000009'$$, 'Hana releases Ben before he pays');
reset role;

-- ── Free event with approval (E3): approve = in; decline; capacity ──
select set_config('request.jwt.claims', :sam, true);
set local role authenticated;
select is(public.request_to_join('e0000000-0000-0000-0000-000000000003', 'Catan'), 'requested', 'Sam requests free E3 (no link needed)');
reset role;
select set_config('request.jwt.claims', :ben, true);
set local role authenticated;
select is(public.request_to_join('e0000000-0000-0000-0000-000000000003'), 'requested', 'Ben requests E3');
reset role;
select set_config('request.jwt.claims', :omar, true);
set local role authenticated;
select throws_ok($$update public.requests set status = 'approved_unpaid' where user_id = '00000000-0000-0000-0000-000000000007' and event_id = 'e0000000-0000-0000-0000-000000000003'$$, '23514', null, 'a free request isn''t approved-unpaid');
select lives_ok($$update public.requests set status = 'in' where user_id = '00000000-0000-0000-0000-000000000007' and event_id = 'e0000000-0000-0000-0000-000000000003'$$, 'Omar approves Ben: in');
reset role;
select set_config('request.jwt.claims', :omar, true);
set local role authenticated;
select lives_ok($$update public.requests set status = 'in' where id = 'a0000000-0000-0000-0000-000000000015'$$, 'Omar approves Tara: E3 now holds 2');
reset role;
update public.events set capacity = 2 where id = 'e0000000-0000-0000-0000-000000000003';
select set_config('request.jwt.claims', :omar, true);
set local role authenticated;
select throws_ok($$update public.requests set status = 'in' where user_id = '00000000-0000-0000-0000-000000000006' and event_id = 'e0000000-0000-0000-0000-000000000003'$$, '23514', 'the event is full', 'approving past capacity is refused');
select lives_ok($$update public.requests set status = 'declined' where user_id = '00000000-0000-0000-0000-000000000006' and event_id = 'e0000000-0000-0000-0000-000000000003'$$, 'Omar declines Sam');
select throws_ok($$update public.requests set status = 'in' where user_id = '00000000-0000-0000-0000-000000000006' and event_id = 'e0000000-0000-0000-0000-000000000003'$$, '23514', 'already declined', 'a declined request can''t be approved');
reset role;
select is((select count(*) from public.notification_outbox where template = 'declined' and user_id = '00000000-0000-0000-0000-000000000006')::int, 1, 'declined queued for Sam');
select is((select count(*) from public.payments p join public.requests r on r.id = p.request_id where r.status = 'declined')::int, 0, 'a decline never touches a payment');

-- ── Free, approval off (E10): in at once ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select is(public.request_to_join('e0000000-0000-0000-0000-000000000010'), 'in', 'Maya is in E10 at once (approval off)');
reset role;
select is((select count(*) from public.notification_outbox where template = 'you_are_in' and user_id = '00000000-0000-0000-0000-000000000003')::int, 1, 'you''re in queued for Maya');

-- ── Other request rules ──
select set_config('request.jwt.claims', :sam, true);
set local role authenticated;
select throws_ok($$insert into public.requests (event_id, user_id) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000006')$$, '23514', null, 'a past event can''t be requested');
select throws_ok($$insert into public.requests (event_id, user_id) values ('e0000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000006')$$, '23514', null, 'a full event can''t be requested');
delete from public.payments;
delete from public.requests;
reset role;
select ok((select count(*) from public.requests) > 0, 'no one deletes requests or payments through the API');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000009","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000003')$$, '42501', null, 'Nia must finish her profile first');
reset role;
select set_config('request.jwt.claims', :hana, true);
set local role authenticated;
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000010')$$, '42501', null, 'Hana cannot request her own event');
reset role;

-- ── Seats always match a fresh count ──
select is((select count(*) from public.events e where e.spots_taken <> (select count(*) from public.requests r where r.event_id = e.id and r.status in ('approved_unpaid', 'payment_submitted', 'in')))::int,
  0, 'spots_taken equals held seats on every event');

-- ── Host profiles and privacy of links ──
set local role anon;
select results_eq($$select name, instagram, bio is not null from public.host_profiles where user_id = '00000000-0000-0000-0000-000000000001'$$, $$values ('Hana'::text, 'hana.hosts'::text, true)$$, 'anon reads Hana''s host profile with her Instagram (opted in)');
select is((select instagram from public.host_profiles where user_id = '00000000-0000-0000-0000-000000000002'), null, 'Omar''s Instagram stays hidden (opt-in off)');
select is((select count(*) from public.host_profiles where user_id = '00000000-0000-0000-0000-000000000003')::int, 0, 'Maya is not a host');
select throws_ok('select count(*) from public.requester_links', '42501', null, 'anon: links denied');
select throws_ok('select count(*) from public.member_contacts', '42501', null, 'anon: contacts denied');
reset role;
select is((select count(*) from information_schema.columns where table_schema = 'public' and table_name in ('event_guests', 'host_profiles') and column_name in ('linkedin', 'phone', 'whatsapp_opt_in'))::int,
  0, 'no LinkedIn or phone column on the public views');
select is((select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'event_guests' and column_name = 'instagram')::int, 0, 'no Instagram on the guest list');
select ok((select coalesce(bool_and(payload::text !~ '(instagram|linkedin|@)'), true) from public.notification_outbox), 'outbox payloads hold ids, no links or emails');

-- ── Server-only tables ──
set local role anon;
select throws_ok('select count(*) from public.email_templates', '42501', null, 'anon: templates denied');
select throws_ok('select count(*) from public.notification_outbox', '42501', null, 'anon: outbox denied');
reset role;
select set_config('request.jwt.claims', :hana, true);
set local role authenticated;
select throws_ok('select count(*) from public.email_templates', '42501', null, 'Hana: templates denied');
select throws_ok('select public.claim_outbox(5)', '42501', null, 'Hana cannot claim the outbox');
reset role;

-- ── Welcome: the first time a profile is complete ──
update public.profiles set adult_confirmed_at = now(), name = 'Nia', hook = 'Paints' where user_id = '00000000-0000-0000-0000-000000000009';
update public.profiles set hook = 'Paints murals' where user_id = '00000000-0000-0000-0000-000000000009';
select is((select count(*) from public.notification_outbox where template = 'welcome' and user_id = '00000000-0000-0000-0000-000000000009')::int, 1, 'one welcome for Nia, not again on edit');

-- ── Claiming is atomic ──
set local role service_role;
select ok((select count(*) from public.claim_outbox(100)) > 0, 'the sender claims queued emails');
select is((select count(*) from public.claim_outbox(100))::int, 0, 'a second claim gets nothing');
update public.notification_outbox set send_after = now() - interval '1 hour' where status = 'sending';
select is((select count(*) from public.claim_outbox(100))::int, 0, 'an old row claimed just now is not claimed again');
update public.notification_outbox set claimed_at = now() - interval '6 minutes' where status = 'sending';
select ok((select count(*) from public.claim_outbox(100)) > 0, 'a claim older than 5 minutes is retried');
reset role;

select * from finish();
rollback;
