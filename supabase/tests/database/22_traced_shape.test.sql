-- The "traced" body shape (sketch-tracing: Using a Trace; guitar-design: Persisted Design
-- Attributes, "Body shape values").
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.authenticate_as(user_id uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
-- A steel-string design with the given shape and the Orchestra values, as the signed-in user.
create function tests.design(p_name text, p_shape text) returns uuid
language sql as $$
  insert into public.guitar_designs (name, guitar_type, body_shape, curve,
    body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
    upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
    soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
    nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
    headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm)
  values (p_name, 'steel_string', p_shape,
    '{"shoulder": [0.93, 0.48], "upperWaist": [0.49, 0.42], "lowerWaist": [0.45, 0.61], "tail": [0.52, 0.84]}',
    492, 285.8, 237.5, 380.6, 99.6, 187.8, 351, 100, 146, 645.2, 14, 20, 44.5, 57, 2.0, 4.5, 57, 175, 76, 92, 105)
  returning id;
$$;
grant execute on all functions in schema tests to anon, authenticated;

delete from auth.users;
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-00000000000a', 'admin@example.com');
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');

select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');

select lives_ok($$ select tests.design('Sketch #1', 'traced') $$, 'the owner creates a traced design');
select is(
  (select body_shape from public.guitar_designs where name = 'Sketch #1'), 'traced',
  'the traced shape is stored');

select lives_ok($$ select tests.design('OM #1', 'orchestra') $$, 'a built-in shape is still accepted');
select lives_ok(
  $$ update public.guitar_designs set body_shape = 'traced' where name = 'OM #1' $$,
  'the owner saves a design as traced');
select throws_ok(
  $$ select tests.design('Jumbo', 'jumbo') $$, '23514', null,
  'an unknown shape is still refused');
select throws_ok(
  $$ update public.guitar_designs set body_shape = 'sketch' where name = 'OM #1' $$, '23514', null,
  'an unknown shape is refused on update');

select * from finish();
rollback;
