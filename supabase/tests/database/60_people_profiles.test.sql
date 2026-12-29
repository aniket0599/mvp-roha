-- Sprint 07: birthday, interests, prompts, "Show me in People", and saving.
-- 01 Hana (host C1), 03 Maya (in E1, E9), 04 Ravi (in E1), 05 Tara (requested E9), 06 Sam (stranger),
-- 07 Ben (blocked Maya; in E1), 11 Olive and 12 Otis (from before sprint 07: no details).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

\set hana '''{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}'''
\set maya '''{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}'''
\set ravi '''{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}'''
\set sam '''{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}'''
\set ben '''{"sub":"00000000-0000-0000-0000-000000000007","role":"authenticated"}'''
\set olive '''{"sub":"00000000-0000-0000-0000-000000000011","role":"authenticated"}'''

-- ── Lists ──
select results_eq('select label from public.interests order by sort',
  array['Therapy', 'Mindfulness', 'Active', 'Sports', 'Running', 'Padel', 'Pickleball', 'Movies', 'TV shows', 'Cooking', 'Baking', 'Formula 1', 'Go-karting'],
  'the 13 interests, in order');
select results_eq('select text from public.prompts order by sort', array['My third place growing up was…', 'Ask me about…'], 'the two prompts');

-- ── Age: the same table as tests/unit/age.spec.ts ──
select is(private.age_on(b, d), a, format('born %s, on %s: %s', b, d, a)) from (values
  (date '2008-02-29', date '2026-02-28', 17), (date '2008-02-29', date '2026-03-01', 18),
  (date '2008-02-29', date '2028-02-28', 19), (date '2008-02-29', date '2028-02-29', 20),
  (date '2008-12-23', date '2026-12-22', 17), (date '2008-12-23', date '2026-12-23', 18),
  (date '1998-03-14', date '2026-03-13', 27), (date '1998-03-14', date '2026-03-14', 28),
  (date '2000-01-01', date '2026-12-31', 26), (date '2000-12-31', date '2026-12-30', 25)
) t (b, d, a);
select is(private.india_date('2026-12-22 19:00:00+00'), date '2026-12-23', '00:30 IST is already the 23rd in India');
select is(private.india_date('2026-12-22 18:29:59+00'), date '2026-12-22', '23:59 IST is still the 22nd');

-- ── Privileges don't lean on default grants ──
select ok(not has_table_privilege('anon', 'public.member_private', 'select'), 'signed out: no member_private');
select ok(not has_table_privilege('anon', 'public.profile_interests', 'select'), 'signed out: no profile_interests');
select ok(not has_table_privilege('anon', 'public.prompt_answers', 'select'), 'signed out: no prompt_answers');
select ok(not has_table_privilege('authenticated', 'public.member_private', 'delete'), 'nobody deletes their private row');
select ok(not has_table_privilege('authenticated', 'public.interests', 'insert'), 'members cannot add interests');
select ok(not has_table_privilege('authenticated', 'public.prompts', 'update'), 'members cannot edit prompts');
select ok(not has_function_privilege('anon', 'public.details_state()', 'execute'), 'signed out: no details_state');

-- ── Who reads what ──
set local role authenticated;
select set_config('request.jwt.claims', :hana, true); -- hosts Maya's events
select results_eq('select user_id::text from public.member_private', array['00000000-0000-0000-0000-000000000001'], 'a host reads only their own private row');
select is((select count(*) from public.profile_interests where user_id = '00000000-0000-0000-0000-000000000003')::int, 4, 'a host Maya requested sees her interests');
select throws_ok($$insert into public.interests (slug, label, sort) values ('chess', 'Chess', 14)$$, '42501', null, 'a host cannot add an interest');
select set_config('request.jwt.claims', :ravi, true); -- in E1 with Maya
select is((select count(*) from public.member_private where user_id <> '00000000-0000-0000-0000-000000000004')::int, 0, 'same event: no private rows');
select is((select count(*) from public.profile_interests where user_id = '00000000-0000-0000-0000-000000000003')::int, 4, 'same event: interests');
select is((select count(*) from public.prompt_answers where user_id = '00000000-0000-0000-0000-000000000003')::int, 1, 'same event: prompt answer');
select set_config('request.jwt.claims', :sam, true); -- stranger
select is((select count(*) from public.profile_interests where user_id <> '00000000-0000-0000-0000-000000000006')::int, 0, 'stranger: no interests');
select is((select count(*) from public.prompt_answers)::int, 0, 'stranger: no prompt answers');
select is((select count(*) from public.member_private where user_id <> '00000000-0000-0000-0000-000000000006')::int, 0, 'stranger: no private rows');
select set_config('request.jwt.claims', :ben, true); -- blocked Maya
select is((select count(*) from public.profile_interests where user_id = '00000000-0000-0000-0000-000000000003')::int, 0, 'blocker: no interests');
select is((select count(*) from public.prompt_answers where user_id = '00000000-0000-0000-0000-000000000003')::int, 0, 'blocker: no prompt answer');
select set_config('request.jwt.claims', :maya, true); -- blocked by Ben
select is((select count(*) from public.profile_interests where user_id = '00000000-0000-0000-0000-000000000007')::int, 0, 'blocked: no interests');

-- ── Nobody writes someone else's ──
select set_config('request.jwt.claims', :hana, true);
select throws_ok($$insert into public.profile_interests (user_id, interest_id) select '00000000-0000-0000-0000-000000000003', id from public.interests where slug = 'padel'$$, '42501', null, 'cannot add to Maya''s interests');
select throws_ok($$insert into public.prompt_answers (user_id, prompt_id, answer) select '00000000-0000-0000-0000-000000000004', id, 'x' from public.prompts where sort = 1$$, '42501', null, 'cannot answer for Ravi');
select throws_ok($$insert into public.member_private (user_id, birth_date) values ('00000000-0000-0000-0000-000000000011', '1990-01-01')$$, '42501', null, 'cannot set Olive''s birthday');
delete from public.profile_interests where user_id = '00000000-0000-0000-0000-000000000003';
delete from public.prompt_answers where user_id = '00000000-0000-0000-0000-000000000003';
update public.prompt_answers set answer = 'hacked' where user_id = '00000000-0000-0000-0000-000000000003';
update public.member_private set discoverable = false where user_id = '00000000-0000-0000-0000-000000000003';
reset role;
select is((select count(*) from public.profile_interests where user_id = '00000000-0000-0000-0000-000000000003')::int, 4, 'Maya''s interests are untouched');
select is((select answer from public.prompt_answers where user_id = '00000000-0000-0000-0000-000000000003'), 'the roof of our building in Pune', 'Maya''s answer is untouched');
select ok((select discoverable from public.member_private where user_id = '00000000-0000-0000-0000-000000000003'), 'Maya''s setting is untouched');

-- ── Birthday rules ──
insert into public.interests (slug, label, sort, active) values ('retired', 'Retired', 99, false);
insert into public.prompts (text, sort, active) values ('Retired prompt', 99, false);
set local role authenticated;
select set_config('request.jwt.claims', :maya, true);
select throws_ok($$update public.member_private set birth_date = (private.india_date() - interval '18 years' + interval '1 day')::date$$, '23514', 'huco is for people 18 and over', 'turning 18 tomorrow is refused, on an edit too');
select throws_ok($$update public.member_private set birth_date = null$$, '23514', 'a birthday can be corrected, not removed', 'a birthday cannot be removed');
select throws_ok($$update public.member_private set birth_date = private.india_date() + 1$$, '23514', null, 'a future birthday is refused');
select throws_ok($$update public.member_private set birth_date = '1900-01-01'$$, '23514', null, 'over 100 years ago is refused');
select lives_ok($$update public.member_private set birth_date = make_date(extract(year from private.india_date())::int - 18, 1, 1)$$, '18 this year is allowed');

-- ── Interests and prompts, straight at the tables ──
select throws_ok($$insert into public.profile_interests (user_id, interest_id) values ('00000000-0000-0000-0000-000000000003', gen_random_uuid())$$, '42501', null, 'an unknown interest is refused');
select throws_ok($$insert into public.profile_interests (user_id, interest_id) select '00000000-0000-0000-0000-000000000003', id from public.interests where slug = 'retired'$$, '42501', null, 'an inactive interest is refused');
select lives_ok($$insert into public.profile_interests (user_id, interest_id) select '00000000-0000-0000-0000-000000000003', id from public.interests where slug in ('therapy', 'sports', 'padel', 'cooking')$$, 'up to 8');
select throws_ok($$insert into public.profile_interests (user_id, interest_id) select '00000000-0000-0000-0000-000000000003', id from public.interests where slug = 'tv-shows'$$, '23514', 'pick up to 8 interests', 'a 9th is refused');
select throws_ok($$insert into public.prompt_answers (user_id, prompt_id, answer) select '00000000-0000-0000-0000-000000000003', id, 'x' from public.prompts where sort = 2$$, '23505', null, 'a second answer is refused');
select throws_ok($$update public.prompt_answers set prompt_id = (select id from public.prompts where sort = 99)$$, '42501', null, 'an inactive prompt is refused');
select throws_ok($$update public.prompt_answers set answer = repeat('x', 121)$$, null, null, '121 characters are refused');
select throws_ok($$update public.prompt_answers set answer = '   '$$, '23514', null, 'a blank answer is refused');
select throws_ok($$update public.profiles set profession = repeat('x', 61) where user_id = '00000000-0000-0000-0000-000000000003'$$, '23514', null, '61 characters of what you do are refused');

select set_config('request.jwt.claims', :sam, true);
select throws_ok($$insert into public.profile_interests (user_id, interest_id) select '00000000-0000-0000-0000-000000000003', id from public.interests where slug = 'tv-shows'$$, '42501', null, 'adding to someone who has 8 does not say so');

-- ── Olive (from before sprint 07): request refused, then the gate, then in ──
select set_config('request.jwt.claims', :olive, true);
select is(public.details_state(), 'needed', 'Olive needs details');
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000003')$$, '42501', 'add your birthday and interests', 'no details: request_to_join is refused');
select throws_ok($$insert into public.requests (event_id, user_id) values ('e0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000011')$$, '42501', 'add your birthday and interests', 'no details: a direct insert is refused');
insert into public.member_private (user_id, details_skipped_at) values ('00000000-0000-0000-0000-000000000011', now());
select is(public.details_state(), 'skipped', 'Later is stored');
select ok((select discoverable from public.member_private), 'shown in People by default');
update public.member_private set birth_date = '1990-05-05';
select throws_ok($$select public.request_to_join('e0000000-0000-0000-0000-000000000003')$$, '42501', 'add your birthday and interests', 'a birthday but no interests: still refused');
select throws_ok($$select public.save_details('1990-05-05', 'Florist', array[]::text[])$$, '23514', 'pick at least one interest', 'saving no interests is refused');
select throws_ok($$select public.save_details('1990-05-05', 'Florist', array['chess'])$$, '23514', 'unknown interest', 'saving an unknown interest is refused');
select throws_ok($$select public.save_details('1990-05-05', 'Florist', array[null]::text[])$$, '23514', 'unknown interest', 'an empty entry is not an interest');
select throws_ok($$select public.save_details(null, 'Florist', array['baking'])$$, '23514', 'add your birthday', 'saving no birthday is refused');
select is((select profession from public.profiles where user_id = '00000000-0000-0000-0000-000000000011'), null, 'refused saves leave nothing behind');
select lives_ok($$select public.save_details('1990-05-05', ' Florist ', array['baking', 'movies'])$$, 'Olive saves');
select lives_ok($$select public.save_details('1990-05-05', 'Florist', array['baking', 'movies'])$$, 'a double tap saves again');
select is(public.details_state(), 'done', 'details done');
select is(public.request_to_join('e0000000-0000-0000-0000-000000000003'), 'requested', 'now she can request');

-- ── All or nothing for the whole profile ──
select throws_ok($$select public.save_profile('Olive2', 'New pitch', null, null, null, null, false, 'olive.x', null, '2020-01-01', array['baking'], null, null)$$, '23514', 'huco is for people 18 and over', 'an under-18 birthday stops the whole save');
select is((select name from public.profiles where user_id = '00000000-0000-0000-0000-000000000011'), 'Olive', 'the name was not saved');
select is((select count(*) from public.member_contacts)::int, 0, 'the Instagram was not saved');
reset role;
select is((select count(*) from public.analytics_events where user_id = '00000000-0000-0000-0000-000000000011' and name = 'profile_completed')::int, 1, 'profile_completed once');
select results_eq($$select distinct key from public.analytics_events, jsonb_object_keys(props) key where user_id = '00000000-0000-0000-0000-000000000011' and name = 'interest_selected'$$, array['interest'], 'interest_selected holds an id only');
select is((select count(*) from public.analytics_events where user_id = '00000000-0000-0000-0000-000000000011' and name = 'interest_selected')::int, 2, 'interest_selected once per interest');
select is((select count(*) from public.notification_outbox where user_id = '00000000-0000-0000-0000-000000000011' and template = 'welcome')::int, 0, 'no second welcome email');

select * from finish();
rollback;
