-- A design without a back centre strip (design-woods: Back Centre Strip).
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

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
create function tests.design(p_name text, p_no_back_strip boolean default null) returns void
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
  if p_no_back_strip is not null then
    update public.guitar_designs set no_back_strip = p_no_back_strip where name = p_name;
  end if;
end;
$$;
grant execute on all functions in schema tests to anon, authenticated;

delete from auth.users;
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into auth.users (id, email) values ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');

select has_column('public', 'guitar_designs', 'no_back_strip', 'designs may have no back strip');

select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select tests.design('OM #1');
select results_eq(
  $$ select no_back_strip from public.guitar_designs where name = 'OM #1' $$,
  $$ values (false) $$,
  'a design keeps its strip by default');
select lives_ok(
  $$ update public.guitar_designs set no_back_strip = true where name = 'OM #1' $$,
  'the owner removes the strip');
select results_eq(
  $$ select no_back_strip from public.guitar_designs where name = 'OM #1' $$,
  $$ values (true) $$,
  'the owner reads it back');
select lives_ok(
  $$ select tests.design('OM #2', true) $$,
  'a new design may be inserted without a strip');

-- Another user cannot change it.
select tests.authenticate_as('c0000000-0000-4000-8000-00000000000c');
select is_empty(
  $$ update public.guitar_designs set no_back_strip = false where name = 'OM #2' returning id $$,
  'another user changes nothing');
reset role;
select results_eq(
  $$ select no_back_strip from public.guitar_designs where name = 'OM #2' $$,
  $$ values (true) $$,
  'the owner''s choice is kept');

select * from finish();
rollback;
