-- A6: every pilot table exists with RLS on; both views are security_invoker.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

select tables_are('public', array[
  'profiles', 'member_contacts', 'communities', 'community_members', 'events', 'event_private', 'event_payment_details',
  'requests', 'payments', 'check_ins', 'waves', 'connections', 'messages', 'feedback',
  'notification_outbox', 'blocks', 'reports', 'analytics_events', 'email_templates',
  'member_private', 'interests', 'profile_interests', 'prompts', 'prompt_answers'
], 'exactly the pilot tables (no P1 payment_alerts or inbox_connections)');

select is(
  (select array_agg(c.relname::text order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  null, 'RLS is enabled on every public table');

select views_are('public', array['member_standing', 'event_guests', 'host_profiles', 'requester_links'], 'the four views exist');
select ok((select 'security_invoker=true' = any(reloptions) from pg_class where relname = 'member_standing'), 'member_standing is security_invoker');
select ok((select 'security_invoker=true' = any(reloptions) from pg_class where relname = 'event_guests'), 'event_guests is security_invoker');

select hasnt_column('public', 'profiles', 'email', 'profiles has no email');
select hasnt_column('public', 'profiles', 'birth_date', 'profiles has no birthday (others read whole rows)');
select hasnt_column('public', 'profiles', 'discoverable', 'profiles does not say who left People');
select hasnt_column('public', 'profiles', 'phone', 'profiles has no phone');
select columns_are('public', 'member_contacts', array['user_id', 'phone', 'whatsapp_opt_in', 'updated_at', 'instagram', 'linkedin'], 'member_contacts columns');
select col_is_pk('public', 'member_contacts', 'user_id', 'member_contacts keyed by user_id');
select col_default_is('public', 'profiles', 'is_host', 'false', 'is_host defaults to false');
select col_default_is('public', 'profiles', 'show_shared_communities', 'true', 'show_shared_communities defaults to true');
select col_not_null('public', 'profiles', 'is_host', 'profiles.is_host is not null');
select col_not_null('public', 'profiles', 'show_shared_communities', 'profiles.show_shared_communities is not null');
select has_column('public', 'events', 'price_paise', 'events.price_paise exists');
select has_column('public', 'requests', 'approved_by', 'requests.approved_by exists');
select has_column('public', 'payments', 'confirmed_by', 'payments.confirmed_by exists');
select has_column('public', 'check_ins', 'method', 'check_ins.method exists');
select has_column('public', 'connections', 'first_event_id', 'connections.first_event_id exists');
select has_column('public', 'notification_outbox', 'send_after', 'notification_outbox.send_after exists');
select hasnt_column('public', 'member_standing', 'email', 'standing view has no email');
select hasnt_column('public', 'event_guests', 'email', 'guest view has no email');
select hasnt_column('public', 'event_guests', 'phone', 'guest view has no phone');

-- B1 (QA round 1): no function in an API-exposed schema, so nothing is callable as an RPC.
select set_eq(
  $$select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'$$,
  array['request_to_join', 'submit_payment', 'claim_outbox', 'details_state', 'save_details', 'save_profile'],
  'public functions are only the deliberate API (helpers live in private)');
select ok(not has_function_privilege('anon', 'public.request_to_join(uuid, text)', 'execute'), 'anon cannot call request_to_join');
select ok(not has_function_privilege('anon', 'public.submit_payment(uuid, text, text)', 'execute'), 'anon cannot call submit_payment');
select ok(not has_function_privilege('authenticated', 'public.claim_outbox(integer)', 'execute'), 'signed-in people cannot claim the outbox');
select ok(not has_function_privilege('anon', 'public.claim_outbox(integer)', 'execute'), 'anon cannot claim the outbox');
select ok(not exists (select 1 from pg_namespace where nspname = 'private' and nspname = any(string_to_array(coalesce(current_setting('pgrst.db_schemas', true), 'public,graphql_public'), ','))),
  'private is not an exposed API schema');
select set_eq(
  $$select unnest(regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g')) from pg_constraint c where c.conrelid = 'public.analytics_events'::regclass and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%name%'$$,
  array['page_viewed', 'tab_switched', 'sign_in_link_requested', 'sign_in_google_started', 'signed_in', 'signed_out',
    'adult_confirmed', 'adult_declined', 'profile_completed', 'profile_updated', 'photo_uploaded',
    'event_draft_saved', 'event_published', 'event_updated', 'event_preview_viewed', 'share_link_copied', 'event_page_viewed',
    'pay_started', 'upi_copied', 'request_sent', 'request_approved', 'request_declined',
    'payment_submitted', 'payment_confirmed', 'seat_released', 'socials_saved', 'host_profile_viewed', 'interest_selected', 'guest_marked_came', 'guest_mark_removed'],
  'analytics names are an allow-list in the database');

select * from finish();
rollback;
