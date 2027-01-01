-- pin-sign-in: the hourly limit of PIN attempts.
begin;
create extension if not exists pgtap with schema extensions;

select plan(5);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.authenticate_as(user_id uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
create function tests.authenticate_as_anon() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end;
$$;
delete from public.pin_attempts;
select tests.authenticate_as_anon();
select is((select array_agg(public.claim_pin_attempt() order by n) from generate_series(1, 11) n),
  array_fill(true, array[10]) || false, '10 attempts pass and the next is refused');
select throws_ok($$ select 1 from public.pin_attempts $$, '42501', null, 'the count cannot be read');
select throws_ok($$ delete from public.pin_attempts $$, '42501', null, 'nor reset');
reset role;
update public.pin_attempts set hour = hour - interval '1 hour';
select tests.authenticate_as_anon();
select ok(public.claim_pin_attempt(), 'the next hour passes');
reset role;
select is((select count(*)::int from public.pin_attempts), 1, 'past hours are not kept');

select * from finish();
rollback;
