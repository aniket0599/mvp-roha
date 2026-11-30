-- Sprint 01: profile limits that match the form, the private avatars bucket and its
-- policies, and the new analytics event names.

-- ─── Profile limits ───────────────────────────────────────────────────────

alter table public.profiles drop constraint profiles_name_check;
alter table public.profiles drop constraint profiles_hook_check;

alter table public.profiles
  add constraint profiles_name_check
    check (name is null or (char_length(name) between 1 and 40 and btrim(name) <> '')),
  add constraint profiles_hook_check
    check (hook is null or (char_length(hook) between 1 and 140 and btrim(hook) <> '')),
  -- A profile photo lives in the person's own folder: avatars/<user_id>/<file>.
  add constraint profiles_photo_path_check
    check (photo_path is null or photo_path ~ ('^' || user_id::text || '/[A-Za-z0-9._-]+$'));

-- ─── Avatars bucket ───────────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- The owner of an avatar object: its first folder, if that is a uuid and the path is
-- exactly <uuid>/<file>. Anything else has no owner, so no policy matches it.
create function private.avatar_owner(object_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case
    when object_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]+$'
    then split_part(object_name, '/', 1)::uuid
  end;
$$;

grant execute on function private.avatar_owner(text) to anon, authenticated, service_role;

-- Owners write only inside their own folder.
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and private.avatar_owner(name) = (select auth.uid()));
create policy avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and private.avatar_owner(name) = (select auth.uid()))
  with check (bucket_id = 'avatars' and private.avatar_owner(name) = (select auth.uid()));
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and private.avatar_owner(name) = (select auth.uid()));

-- Is this object the photo its owner has saved on their profile? Files picked but
-- not saved (the browser uploads on pick) are never this.
create function private.is_saved_avatar(object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.user_id = private.avatar_owner(object_name) and p.photo_path = object_name
  );
$$;

grant execute on function private.is_saved_avatar(text) to anon, authenticated, service_role;

-- The owner reads their whole folder. Everyone else reads only the saved photo, and
-- only if they can see that profile. Never signed out.
create policy avatars_select_own on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and private.avatar_owner(name) = (select auth.uid()));
create policy avatars_select_visible on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and private.is_saved_avatar(name)
    and private.can_see_profile(private.avatar_owner(name))
  );

-- ─── Analytics names ──────────────────────────────────────────────────────

alter table public.analytics_events drop constraint analytics_events_name_check;
-- Keep in step with ANALYTICS_EVENTS in src/lib/analytics/events.ts (a test checks).
alter table public.analytics_events add constraint analytics_events_name_check check (name in (
  'page_viewed', 'tab_switched', 'sign_in_link_requested', 'sign_in_google_started', 'signed_in', 'signed_out',
  'adult_confirmed', 'adult_declined', 'profile_completed', 'profile_updated', 'photo_uploaded'
));
