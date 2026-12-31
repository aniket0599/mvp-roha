-- Sprint 08 part A: the host marks who came; nobody learns where someone is or will be.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.act(n text) returns void language sql as $$
  select set_config('request.jwt.claims', format('{"sub":"00000000-0000-0000-0000-0000000000%s","role":"authenticated"}', n), true);
$$;
create function pg_temp.uid(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000' || n)::uuid; $$;
-- The full error (code and message) of a statement, or 'ok'.
create function pg_temp.err(q text) returns text language plpgsql as $$
begin
  execute q;
  return 'ok';
exception when others then
  return sqlstate || ' ' || sqlerrm;
end $$;
grant execute on all functions in schema pg_temp to public;

-- T1: Hana's event that started an hour ago. Ravi, Sam and Maya in; Tara only asked.
insert into public.events (id, community_id, created_by, title, starts_at, area, capacity, approval, price_paise, status, hosted_by)
values ('e0000000-0000-0000-0000-0000000000a1', 'c0000000-0000-0000-0000-000000000001', pg_temp.uid('01'), 'Tonight', now() - interval '1 hour', 'Sector 29', 20, 'host', 0, 'published', 'Hana');
insert into public.requests (event_id, user_id, status, approved_by, approved_at) values
  ('e0000000-0000-0000-0000-0000000000a1', pg_temp.uid('03'), 'in', 'host', now()),
  ('e0000000-0000-0000-0000-0000000000a1', pg_temp.uid('04'), 'in', 'host', now()),
  ('e0000000-0000-0000-0000-0000000000a1', pg_temp.uid('06'), 'in', 'host', now()),
  ('e0000000-0000-0000-0000-0000000000a1', pg_temp.uid('05'), 'requested', null, null);

-- ── 27a: one refusal for a request in someone else's name ──
select pg_temp.act('06'); set local role authenticated;
select is(pg_temp.err($$insert into public.requests (event_id, user_id) values ('e0000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000003')$$),
  '42501 requests are for yourself', 'someone who is in');
select is(pg_temp.err(format($$insert into public.requests (event_id, user_id) values ('%s', '00000000-0000-0000-0000-0000000000%s')$$, e, u)),
  '42501 requests are for yourself', 'same refusal: event ' || right(e, 2) || ', person ' || u)
from unnest(array['e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000009',
                  'e0000000-0000-0000-0000-000000000011', 'e0000000-0000-0000-0000-0000000000ff']) e,
     unnest(array['03', '04', '05', '07', '09', '11', '99']) u;
reset role;

-- ── 27b: waves ──
select is(has_table_privilege('authenticated', 'public.waves', p), false, 'members: no ' || p || ' on waves') from unnest(array['insert', 'update', 'delete']) p;
select is(has_table_privilege('anon', 'public.waves', p), false, 'signed out: no ' || p || ' on waves') from unnest(array['insert', 'update', 'delete']) p;

-- ── 25: who may mark ──
create function pg_temp.mark(u text, e text default 'e0000000-0000-0000-0000-0000000000a1') returns text language sql as $$
  select pg_temp.err(format($q$insert into public.check_ins (event_id, user_id, method, checked_in_at) values ('%s', '00000000-0000-0000-0000-0000000000%s', 'qr', '2020-01-01')$q$, e, u));
$$;
grant execute on function pg_temp.mark(text, text) to public;

select pg_temp.act('04'); set local role authenticated;
select matches(pg_temp.mark('04'), '^42501', 'a guest cannot mark themselves');
reset role; select pg_temp.act('02'); set local role authenticated;
select matches(pg_temp.mark('04'), '^42501', 'another host cannot mark');
reset role; select pg_temp.act('08'); set local role authenticated;
select matches(pg_temp.mark('04'), '^42501', 'a cohost cannot mark');
reset role; select set_config('request.jwt.claims', '', true); set local role anon;
select matches(pg_temp.mark('04'), '^42501', 'signed out cannot mark');
reset role; select pg_temp.act('01'); set local role authenticated;
select matches(pg_temp.mark('05'), '^42501', 'the host cannot mark someone who only asked');
select matches(pg_temp.mark('07'), '^42501', 'the host cannot mark someone with no request');
select matches(pg_temp.mark('03', 'e0000000-0000-0000-0000-000000000009'), '^42501', 'the host cannot mark before the start');
select is(pg_temp.mark('04'), 'ok', 'the host marks Ravi');
select is(pg_temp.mark('06'), 'ok', 'the host marks Sam');
select is(pg_temp.mark('03'), 'ok', 'the host marks Maya');
select matches(pg_temp.mark('04'), '^23505', 'a second mark is refused');
select results_eq($$select method::text, checked_in_at = now() from public.check_ins where event_id = 'e0000000-0000-0000-0000-0000000000a1' and user_id = '00000000-0000-0000-0000-000000000004'$$,
  $$values ('host', true)$$, 'the database sets the time and method');
select throws_ok($$update public.check_ins set method = 'qr'$$, '42501', null, 'marks can''t be edited');
reset role;

-- Taking a mark back
select pg_temp.act('08'); set local role authenticated;
delete from public.check_ins where event_id = 'e0000000-0000-0000-0000-0000000000a1';
reset role; select pg_temp.act('02'); set local role authenticated;
delete from public.check_ins where event_id = 'e0000000-0000-0000-0000-0000000000a1';
reset role; select pg_temp.act('04'); set local role authenticated;
delete from public.check_ins where event_id = 'e0000000-0000-0000-0000-0000000000a1';
reset role;
select is((select count(*) from public.check_ins where event_id = 'e0000000-0000-0000-0000-0000000000a1')::int, 3, 'a cohost, another host and a guest removed nothing');

-- ── 27c: on the night ──
select pg_temp.act('04'); set local role authenticated;
select is((select count(*) from public.check_ins where event_id = 'e0000000-0000-0000-0000-0000000000a1')::int, 1, 'tonight: Ravi sees only his own mark');
select is((select show_ups from public.member_standing where user_id = pg_temp.uid('03') and community_id = 'c0000000-0000-0000-0000-000000000001'), 3, 'tonight: Maya''s show-ups haven''t moved');
select is((select show_ups from public.member_standing where user_id = pg_temp.uid('04') and community_id = 'c0000000-0000-0000-0000-000000000001'), 1, 'tonight: nor have Ravi''s own');
reset role; select pg_temp.act('08'); set local role authenticated;
select is((select count(*) from public.check_ins where event_id = 'e0000000-0000-0000-0000-0000000000a1')::int, 3, 'tonight: the event''s hosts see the marks');
reset role; select pg_temp.act('06'); set local role authenticated;
select is((select count(*) from public.member_standing where user_id = pg_temp.uid('06'))::int, 0, 'tonight: Sam, a guest, has no standing yet');
reset role;
create temp table host_total as select show_ups from public.host_profiles where user_id = pg_temp.uid('01');

-- ── The morning after ──
update public.events set starts_at = now() - interval '2 days' where id = 'e0000000-0000-0000-0000-0000000000a1';
select pg_temp.act('04'); set local role authenticated;
select is((select count(*) from public.check_ins where event_id = 'e0000000-0000-0000-0000-0000000000a1')::int, 3, 'after: Ravi sees who came');
select is((select show_ups from public.member_standing where user_id = pg_temp.uid('03') and community_id = 'c0000000-0000-0000-0000-000000000001'), 4, 'after: Maya has 4');
select is((select count(*) from public.member_standing where user_id = pg_temp.uid('06'))::int, 0, 'after: Sam''s stamps stay his own (he joined no community)');
reset role; select pg_temp.act('06'); set local role authenticated;
select results_eq($$select show_ups, streak, is_regular from public.member_standing where user_id = '00000000-0000-0000-0000-000000000006'$$,
  $$values (1, 1, false)$$, 'after: Sam, a guest, has 1 show-up on You');
reset role;
select is((select show_ups from public.host_profiles where user_id = pg_temp.uid('01')), (select show_ups + 3 from host_total), 'after: the host''s public total moves');

-- A blocked pair still can't see each other's marks
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('06'), pg_temp.uid('04'));
select pg_temp.act('04'); set local role authenticated;
select is((select count(*) from public.check_ins where user_id = pg_temp.uid('06'))::int, 0, 'blocked: Ravi can''t see Sam''s mark');
reset role;

-- An event nobody was marked at breaks no streak
insert into public.events (id, community_id, created_by, title, starts_at, area, capacity, approval, price_paise, status, hosted_by)
values ('e0000000-0000-0000-0000-0000000000a2', 'c0000000-0000-0000-0000-000000000001', pg_temp.uid('01'), 'Unmarked', now() - interval '36 hours', 'Sector 29', 20, 'host', 0, 'published', 'Hana');
select pg_temp.act('06'); set local role authenticated;
select is((select streak from public.member_standing where user_id = pg_temp.uid('06')), 1, 'an unmarked event leaves the streak alone');
reset role;

-- A cancelled event counts for nothing
update public.events set status = 'cancelled' where id = 'e0000000-0000-0000-0000-0000000000a1';
select pg_temp.act('06'); set local role authenticated;
select is((select count(*) from public.member_standing where user_id = pg_temp.uid('06'))::int, 0, 'cancelled: no show-up');
reset role;
update public.events set status = 'published' where id = 'e0000000-0000-0000-0000-0000000000a1';

-- The host takes one back
select pg_temp.act('01'); set local role authenticated;
delete from public.check_ins where event_id = 'e0000000-0000-0000-0000-0000000000a1' and user_id = pg_temp.uid('06');
reset role; select pg_temp.act('06'); set local role authenticated;
select is((select count(*) from public.member_standing where user_id = pg_temp.uid('06'))::int, 0, 'undone: Sam is back to none');
reset role;

-- 6 am in India, not midnight: worked out from now(), so no clock needs faking
with t as (select date_trunc('day', now() at time zone 'Asia/Kolkata') as today, (now() at time zone 'Asia/Kolkata')::time as clock)
select is(private.marks_open((today - interval '1 second') at time zone 'Asia/Kolkata'), clock >= '06:00', 'yesterday 23:59 opens at 6 am today') from t
union all select is(private.marks_open(today at time zone 'Asia/Kolkata'), false, 'today 00:00 is not open today') from t
union all select is(private.marks_open((today - interval '1 day 1 second') at time zone 'Asia/Kolkata'), true, 'the day before yesterday is open') from t
union all select is(private.marks_open(null), false, 'no start time: never') from t;

-- No grants beyond what marking needs
select is(has_table_privilege('authenticated', 'public.check_ins', 'update'), false, 'no update on check_ins');
select is(has_table_privilege('anon', 'public.check_ins', 'insert'), false, 'signed out: no insert on check_ins');

select * from finish();
rollback;
