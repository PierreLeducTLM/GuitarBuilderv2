-- Headstock and bridge shapes (guitar-design: Persisted Design Attributes, "Part shape
-- values" and "Traced headstock outline").
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.authenticate_as(user_id uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
-- A design of the given type with the Orchestra values, as the signed-in user.
create function tests.design(p_name text, p_type text) returns uuid
language sql as $$
  insert into public.guitar_designs (name, guitar_type, body_shape, curve,
    body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
    upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
    soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
    nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
    headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm)
  values (p_name, p_type, 'orchestra',
    '{"shoulder": [0.93, 0.48], "upperWaist": [0.49, 0.42], "lowerWaist": [0.45, 0.61], "tail": [0.52, 0.84]}',
    492, 285.8, 237.5, 380.6, 99.6, 187.8, 351, 100, 146, 645.2, 14, 20, 44.5, 57, 2.0, 4.5, 57, 175, 76, 92, 105)
  returning id;
$$;
grant execute on all functions in schema tests to anon, authenticated;

delete from auth.users;
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');

select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');

select lives_ok($$ select tests.design('OM #1', 'steel_string') $$, 'a design is created without shapes');
select is(
  (select headstock_shape || ' ' || bridge_shape || ' ' || coalesce(headstock_outline::text, 'none')
     from public.guitar_designs where name = 'OM #1'),
  'paddle belly none',
  'a new design has a paddle headstock, a belly bridge and no outline by default');

select lives_ok(
  $$ update public.guitar_designs set headstock_shape = 'tapered', bridge_shape = 'pyramid'
      where name = 'OM #1' $$,
  'the owner saves a tapered headstock and a pyramid bridge');
select is(
  (select headstock_shape || ' ' || bridge_shape from public.guitar_designs where name = 'OM #1'),
  'tapered pyramid', 'the shapes are stored');
select lives_ok(
  $$ update public.guitar_designs set headstock_shape = 'crowned', bridge_shape = 'rectangle'
      where name = 'OM #1' $$,
  'a crowned headstock and a rectangle bridge are stored');
select lives_ok(
  $$ update public.guitar_designs set headstock_shape = 'traced',
       headstock_outline = '[[0.7, 0.05], [1, 0.2], [0.8, 0.9], [0, 1]]' where name = 'OM #1' $$,
  'a traced headstock with its outline is stored');
select lives_ok(
  $$ update public.guitar_designs set headstock_shape = 'paddle', headstock_outline = null
      where name = 'OM #1' $$,
  'leaving a traced headstock removes its outline');

select throws_ok(
  $$ update public.guitar_designs set headstock_shape = 'slotted' where name = 'OM #1' $$,
  '23514', null, 'an unknown headstock shape is refused');
select throws_ok(
  $$ update public.guitar_designs set bridge_shape = 'pinless' where name = 'OM #1' $$,
  '23514', null, 'an unknown bridge shape is refused');
select throws_ok(
  $$ update public.guitar_designs set headstock_shape = 'traced' where name = 'OM #1' $$,
  '23514', null, 'a traced headstock without an outline is refused');
select throws_ok(
  $$ update public.guitar_designs set headstock_outline = '[[0.5, 0.5], [0, 1]]' where name = 'OM #1' $$,
  '23514', null, 'an outline with another headstock shape is refused');
select throws_ok(
  $$ update public.guitar_designs set headstock_shape = 'traced', headstock_outline = '[[0, 1]]'
      where name = 'OM #1' $$,
  '23514', null, 'an outline of one point is refused');
select throws_ok(
  $$ update public.guitar_designs set headstock_shape = 'traced',
       headstock_outline = (select jsonb_agg(jsonb_build_array(0.5, 0.5)) from generate_series(1, 65))
      where name = 'OM #1' $$,
  '23514', null, 'an outline of 65 points is refused');
select throws_ok(
  $$ update public.guitar_designs set headstock_shape = 'traced',
       headstock_outline = '[[1.01, 0.5], [0, 1]]' where name = 'OM #1' $$,
  '23514', null, 'a point outside 0 to 1 is refused');
select throws_ok(
  $$ update public.guitar_designs set headstock_shape = 'traced',
       headstock_outline = '[[0.5, "a"], [0, 1]]' where name = 'OM #1' $$,
  '23514', null, 'a point that is not two numbers is refused');

select lives_ok(
  $$ select tests.design('Classical #1', 'classical') $$, 'a classical design is created');
select lives_ok(
  $$ update public.guitar_designs set bridge_shape = 'rectangle' where name = 'Classical #1' $$,
  'a classical design stores its rectangle bridge');

select * from finish();
rollback;
