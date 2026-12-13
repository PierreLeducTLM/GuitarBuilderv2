-- story-language (build-story-sharing: Story Language, Sharing Localization).
--
-- Rules enforced here, all covered by supabase/tests/database/30_story_language.test.sql:
-- * every build has a story language, English or French, French by default, so builds
--   shared before this change show French;
-- * only a build's owner changes it, through the builds update policy; administrators and
--   other users read it at most;
-- * get_story_locale(token) gives anyone holding the token of a shared build its story
--   language, and nothing else.

alter table public.builds
  add column share_locale text not null default 'fr'
  constraint builds_share_locale_check check (share_locale in ('en', 'fr'));

comment on column public.builds.share_locale is
  'The language of the shared story''s labels (build-story-sharing: Story Language).';

grant select (share_locale) on table public.builds to authenticated;
grant update (share_locale) on table public.builds to authenticated;

-- The story language of the shared build that a token opens, or null.
create function public.get_story_locale(p_token uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select b.share_locale
    from public.builds b
   where b.share_enabled
     and b.share_token = p_token;
$$;

comment on function public.get_story_locale(uuid) is
  'The story language of the shared build a token opens, or null (build-story-sharing: Story Language).';

revoke execute on function public.get_story_locale(uuid) from public;
grant execute on function public.get_story_locale(uuid) to anon, authenticated;
