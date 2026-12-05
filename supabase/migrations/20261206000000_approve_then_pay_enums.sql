-- Sprint 05: approve first, then pay (decided 5 Dec).
-- New enum values on their own, committed before the next migration uses them.

alter type public.request_status add value if not exists 'approved_unpaid';
alter type public.request_status add value if not exists 'payment_submitted';
alter type public.request_status add value if not exists 'released';
alter type public.payment_status add value if not exists 'void';
