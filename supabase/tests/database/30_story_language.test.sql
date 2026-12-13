-- The language of a shared story's labels (build-story-sharing: Story Language).
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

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
grant execute on all functions in schema tests to anon, authenticated;

-- An administrator A, users B and C. B's build is shared, as before this change.
delete from auth.users;
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-00000000000a', 'admin@example.com');
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into auth.users (id, email) values ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');
insert into public.builds (id, owner_id, name, guitar_type, bobo_neck, share_enabled, share_token) values
  ('f0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'Build #1', 'steel_string',
   true, true, '11111111-1111-4111-8111-111111111111');

select has_column('public', 'builds', 'share_locale', 'builds have a story language');
select col_default_is('public', 'builds', 'share_locale', 'fr'::text, 'French by default');

-- Anyone with the token reads the language, and only that.
select tests.authenticate_as_anon();
select is(public.get_story_locale('11111111-1111-4111-8111-111111111111'), 'fr',
  'an anonymous visitor with the token reads French');
select is(public.get_story_locale('22222222-2222-4222-8222-222222222222'), null,
  'another token opens nothing');
select throws_ok(
  $$ select share_locale from public.builds $$,
  '42501', null, 'an anonymous visitor cannot read the column');
select ok(
  has_function_privilege('anon', 'public.get_story_locale(uuid)', 'execute'),
  'anonymous visitors may call the function');

-- Only the owner changes it.
select tests.authenticate_as('c0000000-0000-4000-8000-00000000000c');
select is_empty(
  $$ update public.builds set share_locale = 'en'
     where id = 'f0000000-0000-4000-8000-0000000000b1' returning 1 $$,
  'another user cannot change it');

select tests.authenticate_as('a0000000-0000-4000-8000-00000000000a');
select ok((select public.is_admin()), 'A is an administrator');
select is_empty(
  $$ update public.builds set share_locale = 'en'
     where id = 'f0000000-0000-4000-8000-0000000000b1' returning 1 $$,
  'an administrator cannot change it');

select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select lives_ok(
  $$ update public.builds set share_locale = 'en' where id = 'f0000000-0000-4000-8000-0000000000b1' $$,
  'the owner chooses English');
select throws_ok(
  $$ update public.builds set share_locale = 'de' where id = 'f0000000-0000-4000-8000-0000000000b1' $$,
  '23514', null, 'only English or French');

select tests.authenticate_as_anon();
select is(public.get_story_locale('11111111-1111-4111-8111-111111111111'), 'en',
  'the visitor reads the owner''s choice');

-- Sharing off: the token opens nothing; the choice is kept.
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select public.set_build_sharing('f0000000-0000-4000-8000-0000000000b1', false);
select tests.authenticate_as_anon();
select is(public.get_story_locale('11111111-1111-4111-8111-111111111111'), null,
  'turning sharing off closes it');
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select results_eq(
  $$ select share_locale from public.builds where id = 'f0000000-0000-4000-8000-0000000000b1' $$,
  $$ values ('en'::text) $$,
  'the choice is kept while sharing is off');

select * from finish();
rollback;
