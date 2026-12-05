-- Sprint 01: profile limits, avatars bucket and policies, standing seed.
-- Cast: 01 Hana, 03 Maya, 04 Ravi, 05 Tara, 06 Sam, 07 Ben (blocked Maya), 09 Nia.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ── Bucket ──
select results_eq($$select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'avatars'$$,
  $$values (false, 5242880::bigint, array['image/jpeg', 'image/png', 'image/webp'])$$, 'avatars is private, 5 MB, JPEG/PNG/WebP');

-- Nia starts empty and unconfirmed.
select results_eq($$select name, hook, photo_path, adult_confirmed_at from public.profiles where user_id = '00000000-0000-0000-0000-000000000009'$$,
  $$values (null::text, null::text, null::text, null::timestamptz)$$, 'Nia has an empty, unconfirmed profile');

-- ── Profile limits ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000009","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$update public.profiles set name = '   ' where user_id = '00000000-0000-0000-0000-000000000009'$$, '23514', null, 'blank name rejected');
select throws_ok($$update public.profiles set name = repeat('a', 41) where user_id = '00000000-0000-0000-0000-000000000009'$$, '23514', null, '41-character name rejected');
select throws_ok($$update public.profiles set hook = repeat('a', 91) where user_id = '00000000-0000-0000-0000-000000000009'$$, '23514', null, '91-character pitch rejected (sprint 05: 90)');
select lives_ok($$update public.profiles set name = repeat('a', 40), hook = repeat('b', 90) where user_id = '00000000-0000-0000-0000-000000000009'$$, '40 and 90 accepted');
select throws_ok($$update public.profiles set photo_path = '00000000-0000-0000-0000-000000000003/x.jpg' where user_id = '00000000-0000-0000-0000-000000000009'$$, '23514', null, 'photo_path cannot point into Maya''s folder');
select throws_ok($$update public.profiles set photo_path = '../x.jpg' where user_id = '00000000-0000-0000-0000-000000000009'$$, '23514', null, 'photo_path cannot escape the folder');
select lives_ok($$update public.profiles set photo_path = '00000000-0000-0000-0000-000000000009/a.webp' where user_id = '00000000-0000-0000-0000-000000000009'$$, 'own folder accepted');
reset role;

-- ── Storage writes: own folder only ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('avatars', '00000000-0000-0000-0000-000000000003/evil.jpg', '00000000-0000-0000-0000-000000000006')$$, '42501', null, 'Sam cannot upload into Maya''s folder');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('avatars', 'root.jpg', '00000000-0000-0000-0000-000000000006')$$, '42501', null, 'Sam cannot upload to the bucket root');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('avatars', '00000000-0000-0000-0000-000000000006/../00000000-0000-0000-0000-000000000003/x.jpg', '00000000-0000-0000-0000-000000000006')$$, '42501', null, 'Sam cannot climb out of his folder');
select lives_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('avatars', '00000000-0000-0000-0000-000000000006/me.jpg', '00000000-0000-0000-0000-000000000006')$$, 'Sam can upload into his own folder');
-- Deleting and moving go through the Storage API (direct SQL deletes are blocked by
-- Supabase); tests/e2e/storage.spec.ts covers them with Sam's session.
reset role;

-- ── Storage reads: whoever can see the profile ──

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from storage.objects where name like '00000000-0000-0000-0000-000000000003/%')::int, 1, 'Maya reads her photo');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from storage.objects where name like '00000000-0000-0000-0000-000000000003/%')::int, 1, 'Ravi (same event) reads Maya''s photo');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from storage.objects where name like '00000000-0000-0000-0000-000000000003/%')::int, 1, 'Hana (her host) reads Maya''s photo');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from storage.objects where name like '00000000-0000-0000-0000-000000000003/%')::int, 0, 'Sam (stranger) cannot read Maya''s photo');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from storage.objects where name like '00000000-0000-0000-0000-000000000003/%')::int, 0, 'Tara (approved, not in) cannot read Maya''s photo');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000007","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from storage.objects where name like '00000000-0000-0000-0000-000000000003/%')::int, 0, 'Ben (blocked pair) cannot read Maya''s photo');
reset role;
set local role anon;
select is((select count(*) from storage.objects where bucket_id = 'avatars')::int, 0, 'signed out: no avatars');
reset role;
-- B1 (QA round 1): a photo picked but not saved is visible to its owner only.
insert into storage.objects (bucket_id, name, owner_id)
  values ('avatars', '00000000-0000-0000-0000-000000000003/unsaved.webp', '00000000-0000-0000-0000-000000000003');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from storage.objects where name = '00000000-0000-0000-0000-000000000003/unsaved.webp')::int, 0, 'Ravi cannot see Maya''s unsaved photo');
select is((select count(*) from storage.objects where name like '00000000-0000-0000-0000-000000000003/%')::int, 1, 'Ravi sees only her saved photo');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from storage.objects where name = '00000000-0000-0000-0000-000000000003/unsaved.webp')::int, 0, 'Hana cannot see Maya''s unsaved photo');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from storage.objects where name like '00000000-0000-0000-0000-000000000003/%')::int, 2, 'Maya sees both her files');
reset role;

-- A block added later cuts access.
insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from storage.objects where name like '00000000-0000-0000-0000-000000000003/%')::int, 0, 'after Maya blocks Ravi, he cannot read her photo');
reset role;

-- ── Standing seed: the C2 streak resets on a miss ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select results_eq($$select show_ups, streak, is_regular from public.member_standing where user_id = '00000000-0000-0000-0000-000000000003' order by community_id$$,
  $$values (3, 3, true), (2, 1, false)$$, 'Maya: C1 3 show-ups streak 3 Regular; C2 2 show-ups streak 1');
reset role;


select * from finish();
rollback;
