-- A heel cap in a species of its own (neck-details: Heel Cap).
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.authenticate_as(user_id uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
-- A steel-string Orchestra design at its defaults, as the signed-in user.
create function tests.design(p_name text, p_heel_cap text default null) returns void
language plpgsql as $$
begin
  insert into public.guitar_designs (name, guitar_type, body_shape, curve,
    body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
    upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
    soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
    nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
    headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm)
  values (p_name, 'steel_string', 'orchestra',
    '{"shoulder": [0.78, 0.62], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}',
    492, 286, 238, 381, 95, 188, 352, 100, 146, 645.2, 14, 20, 44.5, 57, 2.0, 4.5, 57, 175, 76, 92, 105);
  if p_heel_cap is not null then
    update public.guitar_designs set heel_cap = p_heel_cap where name = p_name;
  end if;
end;
$$;
grant execute on all functions in schema tests to anon, authenticated;

delete from auth.users;
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into auth.users (id, email) values ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');

select has_column('public', 'guitar_designs', 'heel_cap', 'designs may have a heel cap');

select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select tests.design('OM #1');
select results_eq(
  $$ select heel_cap is null from public.guitar_designs where name = 'OM #1' $$,
  $$ values (true) $$,
  'a design has no heel cap by default');
select lives_ok(
  $$ update public.guitar_designs set heel_cap = 'ebony' where name = 'OM #1' $$,
  'the owner chooses an ebony heel cap');
select results_eq(
  $$ select heel_cap from public.guitar_designs where name = 'OM #1' $$,
  $$ values ('ebony'::text) $$,
  'the owner reads it back');
select throws_ok(
  $$ update public.guitar_designs set heel_cap = 'oak' where name = 'OM #1' $$,
  '23514', null,
  'a species that is not a veneer''s is refused');
select lives_ok(
  $$ update public.guitar_designs set heel_cap = null where name = 'OM #1' $$,
  'the owner removes the heel cap');
select lives_ok(
  $$ select tests.design('OM #2', 'maple') $$,
  'a new design may be inserted with a heel cap');

-- Another user cannot change it.
select tests.authenticate_as('c0000000-0000-4000-8000-00000000000c');
select is_empty(
  $$ update public.guitar_designs set heel_cap = 'koa' where name = 'OM #2' returning id $$,
  'another user changes nothing');
reset role;
select results_eq(
  $$ select heel_cap from public.guitar_designs where name = 'OM #2' $$,
  $$ values ('maple'::text) $$,
  'the owner''s choice is kept');

select * from finish();
rollback;
