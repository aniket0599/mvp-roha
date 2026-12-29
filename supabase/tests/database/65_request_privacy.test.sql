-- Nobody can learn from an error whether someone else asked to join, is in, or has a birthday.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.err(q text) returns text language plpgsql as $$
begin
  execute q;
  return 'ok';
exception when others then
  return sqlstate || ' ' || sqlerrm;
end $$;
grant execute on all functions in schema pg_temp to public;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select is(pg_temp.err(format($$insert into public.requests (event_id, user_id) values ('%s', '00000000-0000-0000-0000-0000000000%s')$$, e, u)),
  '42501 requests are for yourself', 'same refusal: event ' || right(e, 2) || ', person ' || u)
from unnest(array['e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000009',
                  'e0000000-0000-0000-0000-000000000011', 'e0000000-0000-0000-0000-0000000000ff']) e,
     unnest(array['03', '04', '05', '07', '09', '11', '99']) u;
reset role;
select is(has_table_privilege(r, 'public.waves', p), false, r || ': no ' || p || ' on waves')
from unnest(array['authenticated', 'anon']) r, unnest(array['insert', 'update', 'delete']) p;

select * from finish();
rollback;
