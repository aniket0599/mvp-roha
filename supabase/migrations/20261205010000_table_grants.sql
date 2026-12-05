-- Sprint 04: explicit table privileges.
--
-- New hosted Supabase projects no longer grant anon, authenticated and service_role access
-- to new tables in public by default; the local stack still does. On huco-prod every write
-- by a signed-in person failed with "permission denied" (first seen on the 18+ step), and
-- the service role (the outbox worker) could read nothing.
--
-- These grants restore exactly what the tests ran against locally. Row-level security still
-- decides which rows anyone can touch. Tables kept closed on purpose stay closed:
-- analytics_events, blocks, reports, email_templates and notification_outbox for anon and
-- authenticated; event_payment_details and member_contacts for anon.
-- Every later migration that creates a table must grant its own privileges.

grant select, insert, update, delete on
  public.check_ins, public.communities, public.community_members, public.connections,
  public.event_private, public.events, public.feedback, public.messages, public.payments,
  public.profiles, public.requests, public.waves
to anon, authenticated;

grant select, insert, update, delete on public.event_payment_details, public.member_contacts to authenticated;

grant select, insert, update, delete on
  public.analytics_events, public.blocks, public.check_ins, public.communities,
  public.community_members, public.connections, public.email_templates,
  public.event_payment_details, public.event_private, public.events, public.feedback,
  public.member_contacts, public.messages, public.notification_outbox, public.payments,
  public.profiles, public.reports, public.requests, public.waves
to service_role;

-- The two views run as the caller (security_invoker); reading is all anyone needs.
grant select on public.event_guests, public.member_standing to anon, authenticated, service_role;

grant usage, select on sequence public.analytics_events_id_seq to anon, authenticated, service_role;
