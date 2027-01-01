-- pin-sign-in: how many PINs were tried in a clock hour, over all visitors. Clients cannot
-- reach it: only claim_pin_attempt counts.
create table public.pin_attempts (
  hour timestamptz primary key,
  count integer not null check (count between 1 and 10)
);
alter table public.pin_attempts enable row level security;
revoke all on public.pin_attempts from anon, authenticated;

-- Counts one attempt. True when the PIN may be checked, false when 10 were already tried
-- this hour. The server calls it before checking; the visitor has no session yet.
create function public.claim_pin_attempt() returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hour timestamptz := date_trunc('hour', now());
begin
  delete from public.pin_attempts a where a.hour < v_hour;
  insert into public.pin_attempts as a (hour, count)
  values (v_hour, 1)
  on conflict (hour) do update set count = a.count + 1 where a.count < 10;
  return found;
end;
$$;
revoke all on function public.claim_pin_attempt() from public;
grant execute on function public.claim_pin_attempt() to anon, authenticated;
