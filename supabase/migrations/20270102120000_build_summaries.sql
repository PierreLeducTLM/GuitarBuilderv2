-- build-summary-cards: the technical summary of a build as picture cards, and the daily
-- limit of paid AI requests.

-- Whether `value` is a string of at most `max_length` characters.
create function public.is_short_text(value jsonb, max_length integer) returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_typeof(value) = 'string' and char_length(value #>> '{}') <= max_length, false);
$$;

-- The stored cards: { cover, figures: [1 to 7], closing }. A summary is written with 3 to
-- 7 figure cards; its owner may then remove some, but not the last one. The drawings are
-- read strictly by the app; here they only need to be objects of a bounded total size.
create function public.summary_cards_are_valid(cards jsonb) returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  card jsonb;
begin
  if jsonb_typeof(cards) is distinct from 'object'
     or jsonb_typeof(cards -> 'cover') is distinct from 'object'
     or jsonb_typeof(cards -> 'closing') is distinct from 'object'
     or jsonb_typeof(cards -> 'figures') is distinct from 'array' then
    return false;
  end if;
  if octet_length(cards::text) > 200000
     or jsonb_array_length(cards -> 'figures') not between 1 and 7
     or not public.is_short_text(cards #> '{cover,title}', 60)
     or not public.is_short_text(cards #> '{cover,text}', 160)
     or not public.is_short_text(cards #> '{closing,title}', 60)
     or not public.is_short_text(cards #> '{closing,text}', 220) then
    return false;
  end if;
  for card in select value from jsonb_array_elements(cards -> 'figures') loop
    if jsonb_typeof(card) is distinct from 'object'
       or jsonb_typeof(card -> 'drawing') is distinct from 'object'
       or not public.is_short_text(card -> 'id', 120)
       or not public.is_short_text(card -> 'figure', 24)
       or not public.is_short_text(card -> 'title', 60)
       or not public.is_short_text(card -> 'text', 220)
       or not public.is_short_text(card -> 'box', 160) then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

create table public.build_summaries (
  build_id uuid primary key references public.builds on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  locale text not null check (locale in ('en', 'fr')),
  workshop text not null default '' check (char_length(workshop) <= 40),
  post text not null check (char_length(post) <= 1500),
  cards jsonb not null check (public.summary_cards_are_valid(cards)),
  written_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.build_summaries is
  'The technical summary of a build as picture cards (build-summary-cards). Never public.';

create index build_summaries_owner_idx on public.build_summaries (owner_id, updated_at desc);

create trigger build_summaries_set_updated_at
  before update on public.build_summaries
  for each row execute function public.set_updated_at();

alter table public.build_summaries enable row level security;
revoke all on public.build_summaries from anon, authenticated;
-- owner_id always comes from the session, and updated_at from the trigger.
grant select, delete on public.build_summaries to authenticated;
grant insert (build_id, locale, workshop, post, cards, written_at),
      update (build_id, locale, workshop, post, cards, written_at)
  on public.build_summaries to authenticated;

create policy "Owners and administrators read summaries"
  on public.build_summaries
  for select
  to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));

create policy "Owners write summaries of their builds"
  on public.build_summaries
  for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.builds b
       where b.id = build_id and b.owner_id = (select auth.uid())));

create policy "Owners change their summaries"
  on public.build_summaries
  for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.builds b
       where b.id = build_id and b.owner_id = (select auth.uid())));

create policy "Owners delete their summaries"
  on public.build_summaries
  for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- How many AI requests an account made on a day (UTC). Clients cannot reach it: only
-- claim_ai_request counts.
create table public.ai_requests (
  account_id uuid not null references auth.users on delete cascade,
  day date not null,
  count integer not null check (count between 1 and 20),
  primary key (account_id, day)
);
alter table public.ai_requests enable row level security;
revoke all on public.ai_requests from anon, authenticated;

-- Counts one AI request for a build of the caller. True when it may go ahead, false when
-- the account already made 20 today. The server calls it before the AI service.
create function public.claim_ai_request(p_build_id uuid) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account uuid := auth.uid();
  v_today date := (now() at time zone 'utc')::date;
begin
  if v_account is null or not exists (
    select 1 from public.builds b where b.id = p_build_id and b.owner_id = v_account
  ) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  delete from public.ai_requests r where r.account_id = v_account and r.day < v_today;
  insert into public.ai_requests as r (account_id, day, count)
  values (v_account, v_today, 1)
  on conflict (account_id, day) do update set count = r.count + 1 where r.count < 20;
  return found;
end;
$$;
revoke all on function public.claim_ai_request(uuid) from public, anon;
grant execute on function public.claim_ai_request(uuid) to authenticated;
