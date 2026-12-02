-- Sprint 03: sending requests with proof, host decisions, capacity, screenshots, emails.
-- Cast: 01 Hana (host C1: E9 paid ₹800, E10 free auto cap 3), 02 Omar (host C2: E3 free
-- approval on, E11 free full), 03 Maya (in E9), 04 Ravi (requested E9 with screenshot, in E11),
-- 05 Tara (requested E9 with reference), 06 Sam, 07 Ben (in E10, E11), 08 Cleo (cohost C1),
-- 09 Nia (first run not done).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

\set sam '''{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}'''
\set e9 '''e0000000-0000-0000-0000-000000000009'''

-- ── Shape ──
select is((select count(*) from pg_indexes where indexname = 'payments_unique_pending_amount')::int, 0, 'no unique amounts (flat price)');
select results_eq($$select public, file_size_limit from storage.buckets where id = 'payment-proofs'$$, $$values (false, 5242880::bigint)$$, 'payment-proofs is private, 5 MB');
select is((select count(*) from public.email_templates)::int, 5, 'five default email templates');
select is((select count(*) from public.notification_outbox)::int, 0, 'seeding queued no emails');
select throws_ok($$update public.events set approval = 'auto' where id = 'e0000000-0000-0000-0000-000000000009'$$, '23514', null, 'a paid event can''t turn approval off');

-- ── Sam sends a request to E9 with a reference ──
select set_config('request.jwt.claims', :sam, true);
set local role authenticated;
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000009', null, null, null)$$, '23514', null, 'a paid request needs a reference or a screenshot');
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000009', null, '12345', null)$$, '23514', null, 'a reference is 12 digits');
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000009', null, '433120771642', null)$$, '23505', null, 'Tara''s reference can''t be reused on E9');
select is(public.request_to_join('e0000000-0000-0000-0000-000000000009', 'Dal makhani', '4331 2222 3333', null), 'requested', 'Sam''s request is sent (spaces in the reference are fine)');
select results_eq($$select p.amount_paise, p.status::text, p.upi_reference from public.payments p join public.requests r on r.id = p.request_id where r.user_id = '00000000-0000-0000-0000-000000000006' and r.event_id = 'e0000000-0000-0000-0000-000000000009'$$,
  $$values (80000, 'pending', '433122223333')$$, 'his payment: ₹800, pending, reference without spaces');
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000009', null, '999999999999', null)$$, '23505', null, 'a second request is refused');
update public.requests set answer = 'changed' where user_id = '00000000-0000-0000-0000-000000000006' and event_id = 'e0000000-0000-0000-0000-000000000009';
delete from public.requests where user_id = '00000000-0000-0000-0000-000000000006';
reset role;
select is((select answer from public.requests where user_id = '00000000-0000-0000-0000-000000000006' and event_id = :e9), 'Dal makhani', 'Sam cannot change or delete his request');
select is((select count(*) from public.notification_outbox where template = 'request_received' and user_id = '00000000-0000-0000-0000-000000000006')::int, 1, 'request received queued for Sam');
select is((select count(*) from public.notification_outbox where template = 'new_request' and user_id = '00000000-0000-0000-0000-000000000001')::int, 1, 'new request queued for Hana');
select is((select count(*) from public.notification_outbox where template = 'new_request' and user_id = '00000000-0000-0000-0000-000000000008')::int, 0, 'not for Cleo (cohost)');
select ok((select bool_and(not (payload ? 'email')) from public.notification_outbox), 'outbox payloads hold ids, not emails');

-- ── Direct inserts over REST follow the same rules ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into public.requests (event_id, user_id) values ('e0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000006')$$, '23514', null, 'a past event can''t be requested');
select throws_ok($$insert into public.requests (event_id, user_id) values ('e0000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000006')$$, '23514', null, 'a full event can''t be requested');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000009","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000003')$$, '42501', null, 'Nia must finish her profile first');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000009', null, '123412341234')$$, '42501', null, 'Hana cannot request her own event');
reset role;
-- A paid request with no payment can't be committed (deferred check).
select throws_ok($$set constraints all immediate; insert into public.requests (event_id, user_id) values ('e0000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000007')$$, '23514', null, 'a paid request needs its payment');
set constraints all deferred;

-- ── Free events: auto-approve on E10, approval on E3 ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select is(public.request_to_join('e0000000-0000-0000-0000-000000000010'), 'in', 'Maya is in E10 at once (approval off)');
reset role;
select results_eq($$select approved_by::text from public.requests where event_id = 'e0000000-0000-0000-0000-000000000010' and user_id = '00000000-0000-0000-0000-000000000003'$$, $$values ('auto')$$, 'approved by auto');
select is((select count(*) from public.notification_outbox where template = 'you_are_in' and user_id = '00000000-0000-0000-0000-000000000003')::int, 1, 'you''re in queued for Maya');
select is((select count(*) from public.notification_outbox where template = 'request_received' and user_id = '00000000-0000-0000-0000-000000000003')::int, 0, 'no request emails for an auto-approved request');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select is(public.request_to_join('e0000000-0000-0000-0000-000000000010'), 'in', 'Ravi takes the last E10 spot');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000010')$$, '23514', null, 'E10 is full for Tara');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select is(public.request_to_join('e0000000-0000-0000-0000-000000000003', 'Catan'), 'requested', 'Sam requests E3 (free, approval on)');
reset role;

-- ── Host decisions ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000008","role":"authenticated"}', true);
set local role authenticated;
update public.requests set status = 'in' where id = 'a0000000-0000-0000-0000-000000000095';
reset role;
select is((select status::text from public.requests where id = 'a0000000-0000-0000-0000-000000000095'), 'requested', 'Cleo (cohost) cannot approve');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$update public.requests set answer = 'edited' where id = 'a0000000-0000-0000-0000-000000000095'$$, '42501', null, 'Hana cannot edit an answer');
select lives_ok($$update public.requests set status = 'declined' where id = 'a0000000-0000-0000-0000-000000000094'$$, 'Hana declines Ravi');
select throws_ok($$update public.requests set status = 'in' where id = 'a0000000-0000-0000-0000-000000000094'$$, '23514', null, 'a declined request can''t be approved');
select throws_ok($$update public.requests set status = 'requested' where id = 'a0000000-0000-0000-0000-000000000095'$$, '23514', null, 'only approve or decline');
reset role;
select results_eq($$select r.status::text, p.status::text from public.requests r join public.payments p on p.request_id = r.id where r.id = 'a0000000-0000-0000-0000-000000000094'$$,
  $$values ('declined', 'refunded')$$, 'Ravi: declined, payment refunded');
select is((select count(*) from public.notification_outbox where template = 'declined' and user_id = '00000000-0000-0000-0000-000000000004')::int, 1, 'declined queued for Ravi');
-- Full: with E9's capacity at the number of people in, approving is refused.
update public.events set capacity = 2 where id = :e9;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$update public.requests set status = 'in' where id = 'a0000000-0000-0000-0000-000000000095'$$, 'Tara takes the second spot');
select throws_ok($$update public.requests set status = 'in' where user_id = '00000000-0000-0000-0000-000000000006' and event_id = 'e0000000-0000-0000-0000-000000000009'$$, '23514', null, 'Sam can''t be approved when E9 is full');
select lives_ok($$update public.requests set status = 'declined' where user_id = '00000000-0000-0000-0000-000000000006' and event_id = 'e0000000-0000-0000-0000-000000000009'$$, 'declining still works when full');
delete from public.payments;
delete from public.requests;
reset role;
select ok((select count(*) from public.requests) > 0, 'no one deletes requests or payments through the API');

-- ── Screenshots ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('payment-proofs', 'e0000000-0000-0000-0000-000000000009/00000000-0000-0000-0000-000000000005/x.jpg', '00000000-0000-0000-0000-000000000006')$$, '42501', null, 'Sam cannot upload into Tara''s folder');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('payment-proofs', 'e0000000-0000-0000-0000-000000000009/00000000-0000-0000-0000-000000000006/x.jpg', '00000000-0000-0000-0000-000000000006')$$, '42501', null, 'Sam cannot upload after his request is sent');
select is((select count(*) from storage.objects where bucket_id = 'payment-proofs')::int, 0, 'Sam cannot see Ravi''s screenshot');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from storage.objects where bucket_id = 'payment-proofs')::int, 1, 'Hana sees Ravi''s screenshot');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from storage.objects where bucket_id = 'payment-proofs')::int, 0, 'Omar cannot');
reset role;

-- ── Server-only tables ──
set local role anon;
select throws_ok('select count(*) from public.email_templates', '42501', null, 'anon: templates denied');
select throws_ok('select count(*) from public.notification_outbox', '42501', null, 'anon: outbox denied');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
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
-- B1 (QA round 1): a row queued long ago but claimed just now is not stale.
update public.notification_outbox set send_after = now() - interval '1 hour' where status = 'sending';
select is((select count(*) from public.claim_outbox(100))::int, 0, 'an old row claimed just now is not claimed again');
update public.notification_outbox set claimed_at = now() - interval '6 minutes' where status = 'sending';
select ok((select count(*) from public.claim_outbox(100)) > 0, 'a claim older than 5 minutes is retried');
reset role;

select * from finish();
rollback;
