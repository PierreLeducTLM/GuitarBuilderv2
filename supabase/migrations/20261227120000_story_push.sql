-- story-push-notifications (build-story-sharing: Story Update Subscriptions, Story Update
-- Notifications).
--
-- Rules enforced here, all covered by supabase/tests/database/33_story_push.test.sql:
-- * a visitor subscribes a browser to a story only with the token of a build shared now,
--   and only with an address of a known browser's push service, because the server sends
--   requests to that address;
-- * nobody reads subscriptions through the API: only the server's secret key does;
-- * turning sharing off or deleting the build deletes the build's subscriptions;
-- * a change that adds a step to a shared build's timeline leaves one announcement due,
--   which the server claims once.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.story_subscriptions (
  id uuid primary key default gen_random_uuid(),
  build_id uuid not null references public.builds (id) on delete cascade,
  endpoint text not null
    constraint story_subscriptions_endpoint_check check (
      length(endpoint) <= 1000
      and endpoint ~ ('^https://(fcm\.googleapis\.com|jmt17\.google\.com'
        || '|([a-z0-9-]+\.)*push\.services\.mozilla\.com'
        || '|([a-z0-9-]+\.)*push\.apple\.com'
        || '|([a-z0-9-]+\.)*notify\.windows\.com)/[!-~]+$')),
  p256dh text not null
    constraint story_subscriptions_p256dh_check check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null
    constraint story_subscriptions_auth_check check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  locale text not null
    constraint story_subscriptions_locale_check check (locale in ('en', 'fr')),
  created_at timestamptz not null default now(),
  unique (build_id, endpoint)
);

comment on table public.story_subscriptions is
  'Browsers to notify of a shared build''s new steps (build-story-sharing: Story Update Subscriptions).';

create table public.story_announcements (
  build_id uuid primary key references public.builds (id) on delete cascade,
  created_at timestamptz not null default now()
);

comment on table public.story_announcements is
  'Shared builds with a new timeline step not announced yet (build-story-sharing).';

alter table public.story_subscriptions enable row level security;
alter table public.story_announcements enable row level security;
revoke all on table public.story_subscriptions from public, anon, authenticated, service_role;
revoke all on table public.story_announcements from public, anon, authenticated, service_role;
-- The server removes the subscriptions that a push service reports gone.
grant select, delete on table public.story_subscriptions to service_role;

-- ---------------------------------------------------------------------------
-- Visitors
-- ---------------------------------------------------------------------------

-- Subscribes a browser to the story a token opens, or updates its keys and language.
-- Returns whether the browser is subscribed: false for a token that opens nothing and for
-- a build that already has 200 other subscriptions.
create function public.subscribe_to_story(
  p_token uuid, p_endpoint text, p_p256dh text, p_auth text, p_locale text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_build uuid;
begin
  -- The lock makes concurrent subscriptions respect the limit.
  select b.id into v_build
    from public.builds b
   where b.share_enabled and b.share_token = p_token
     for no key update;
  if not found then
    return false;
  end if;

  if (select count(*) from public.story_subscriptions s
       where s.build_id = v_build and s.endpoint is distinct from p_endpoint) >= 200 then
    return false;
  end if;

  insert into public.story_subscriptions (build_id, endpoint, p256dh, auth, locale)
  values (v_build, p_endpoint, p_p256dh, p_auth, p_locale)
  on conflict (build_id, endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth, locale = excluded.locale;
  return true;
end;
$$;

comment on function public.subscribe_to_story(uuid, text, text, text, text) is
  'Subscribes a browser to a shared story''s updates (build-story-sharing: Story Update Subscriptions).';

revoke execute on function public.subscribe_to_story(uuid, text, text, text, text) from public;
grant execute on function public.subscribe_to_story(uuid, text, text, text, text) to anon, authenticated;

create function public.unsubscribe_from_story(p_token uuid, p_endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.story_subscriptions s
   using public.builds b
   where b.id = s.build_id
     and b.share_enabled
     and b.share_token = p_token
     and s.endpoint = p_endpoint;
$$;

comment on function public.unsubscribe_from_story(uuid, text) is
  'Ends a browser''s subscription to a shared story (build-story-sharing: Story Notification Switch).';

revoke execute on function public.unsubscribe_from_story(uuid, text) from public;
grant execute on function public.unsubscribe_from_story(uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Announcements
-- ---------------------------------------------------------------------------

-- The keys of a build's story timeline: completed, documented steps that apply to the
-- variant. The same rule as storyTimeline() in apps/web/src/lib/story/story.ts.
create function public.story_step_keys(p_state jsonb, p_guitar_type text, p_bobo boolean)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(distinct e.elem ->> 'key'), '{}')
    from jsonb_array_elements(p_state) as e (elem)
   where jsonb_typeof(e.elem -> 'key') = 'string'
     and e.elem -> 'completed' = 'true'::jsonb
     and ((jsonb_typeof(e.elem -> 'notes') = 'string' and e.elem ->> 'notes' ~ '[^[:space:]]')
          or (jsonb_typeof(e.elem -> 'photos') = 'array' and e.elem -> 'photos' <> '[]'::jsonb)
          or (jsonb_typeof(e.elem -> 'measurements') = 'array'
              and e.elem -> 'measurements' <> '[]'::jsonb))
     and public.step_applies(e.elem ->> 'key', p_guitar_type, p_bobo);
$$;

comment on function public.story_step_keys(jsonb, text, boolean) is
  'The steps of a build''s story timeline (build-story-sharing: Story Timeline Filtering).';

revoke execute on function public.story_step_keys(jsonb, text, boolean)
  from public, anon, authenticated, service_role;

create function public.prepare_story_announcement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The link stopped working: whoever held it is no longer notified.
  if not new.share_enabled or new.share_token is distinct from old.share_token then
    delete from public.story_subscriptions s where s.build_id = new.id;
    delete from public.story_announcements a where a.build_id = new.id;
    return null;
  end if;

  if exists (select 1 from public.story_subscriptions s where s.build_id = new.id)
     and not public.story_step_keys(new.sequence_state, new.guitar_type, new.bobo_neck)
             <@ public.story_step_keys(old.sequence_state, old.guitar_type, old.bobo_neck) then
    insert into public.story_announcements (build_id) values (new.id)
    on conflict (build_id) do nothing;
  end if;
  return null;
end;
$$;

revoke execute on function public.prepare_story_announcement()
  from public, anon, authenticated, service_role;

create trigger builds_prepare_story_announcement
  after update on public.builds
  for each row
  when (old.share_enabled and old.share_token is not null)
  execute function public.prepare_story_announcement();

-- Takes a build's due announcement, if any, and gives the browsers to notify. Deleting the
-- row first makes concurrent calls announce once.
create function public.claim_story_announcement(p_build_id uuid)
returns table (id uuid, endpoint text, p256dh text, auth text, locale text, build_name text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.story_announcements a where a.build_id = p_build_id;
  if not found then
    return;
  end if;
  return query
    select s.id, s.endpoint, s.p256dh, s.auth, s.locale, b.name
      from public.story_subscriptions s
      join public.builds b on b.id = s.build_id
     where b.id = p_build_id
       and b.share_enabled;
end;
$$;

comment on function public.claim_story_announcement(uuid) is
  'Takes a build''s due announcement and gives the browsers to notify; server only (build-story-sharing).';

revoke execute on function public.claim_story_announcement(uuid) from public, anon, authenticated;
grant execute on function public.claim_story_announcement(uuid) to service_role;
