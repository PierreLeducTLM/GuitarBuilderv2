-- A traced bridge (guitar-design: Traced Bridge Storage, Persisted Design Attributes).
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.authenticate_as(user_id uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
-- A steel-string design with the Orchestra values, as the signed-in user.
create function tests.design(p_name text) returns uuid
language sql as $$
  insert into public.guitar_designs (name, guitar_type, body_shape, curve,
    body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
    upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
    soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
    nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
    headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm)
  values (p_name, 'steel_string', 'orchestra',
    '{"shoulder": [0.93, 0.48], "upperWaist": [0.49, 0.42], "lowerWaist": [0.45, 0.61], "tail": [0.52, 0.84]}',
    492, 285.8, 237.5, 380.6, 99.6, 187.8, 351, 100, 146, 645.2, 14, 20, 44.5, 57, 2.0, 4.5, 57, 175, 76, 92, 105)
  returning id;
$$;
-- Sets the design's bridge to `p_shape` with `p_outline`.
create function tests.bridge(p_shape text, p_outline jsonb) returns void
language sql as $$
  update public.guitar_designs set bridge_shape = p_shape, bridge_outline = p_outline
   where name = 'OM #1';
$$;
grant execute on all functions in schema tests to anon, authenticated;

delete from auth.users;
insert into auth.users (id, email) values
  ('b0000000-0000-4000-8000-00000000000b', 'b@example.com'),
  ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');

select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select lives_ok($$ select tests.design('OM #1') $$, 'a design is created');
select is(
  (select coalesce(bridge_outline::text, 'none') from public.guitar_designs where name = 'OM #1'),
  'none', 'a new design has no bridge outline');

select lives_ok(
  $$ select tests.bridge('traced',
       '{"width": 160, "depth": 30, "points": [[0, 0], [1, 0], [1, 0.5], [0.5, 0.6], [0, 1]]}') $$,
  'the owner saves a traced bridge with its outline');
select is(
  (select bridge_shape || ' ' || (bridge_outline ->> 'width') || ' ' || (bridge_outline ->> 'depth')
     from public.guitar_designs where name = 'OM #1'),
  'traced 160 30', 'the traced bridge is stored');
select lives_ok(
  $$ select tests.bridge('belly', null) $$, 'leaving a traced bridge removes its outline');

select throws_ok($$ select tests.bridge('traced', null) $$,
  '23514', null, 'a traced bridge without an outline is refused');
select throws_ok(
  $$ select tests.bridge('belly', '{"width": 160, "depth": 30, "points": [[0, 0], [1, 0.5], [0, 1]]}') $$,
  '23514', null, 'an outline with the bridge shape belly is refused');
select throws_ok(
  $$ select tests.bridge('traced', '{"width": 90, "depth": 30, "points": [[0, 0], [1, 0.5], [0, 1]]}') $$,
  '23514', null, 'a width of 90 is refused');
select throws_ok(
  $$ select tests.bridge('traced', '{"width": 221, "depth": 30, "points": [[0, 0], [1, 0.5], [0, 1]]}') $$,
  '23514', null, 'a width of 221 is refused');
select throws_ok(
  $$ select tests.bridge('traced', '{"width": 160, "depth": 90, "points": [[0, 0], [1, 0.5], [0, 1]]}') $$,
  '23514', null, 'a depth of 90 is refused');
select throws_ok(
  $$ select tests.bridge('traced', '{"width": 160, "depth": 14, "points": [[0, 0], [1, 0.5], [0, 1]]}') $$,
  '23514', null, 'a depth of 14 is refused');
select throws_ok(
  $$ select tests.bridge('traced', '{"width": 160, "depth": 30, "points": [[0, 0], [0, 1]]}') $$,
  '23514', null, 'an outline of 2 points is refused');
select throws_ok(
  $$ select tests.bridge('traced', jsonb_build_object('width', 160, 'depth', 30, 'points',
       (select jsonb_agg(jsonb_build_array(0, 0.5)) from generate_series(1, 97)))) $$,
  '23514', null, 'an outline of 97 points is refused');
select throws_ok(
  $$ select tests.bridge('traced', '{"width": 160, "depth": 30, "points": [[0, 0], [1.01, 0.5], [0, 1]]}') $$,
  '23514', null, 'a point outside 0 to 1 is refused');
select throws_ok(
  $$ select tests.bridge('traced', '{"width": 160, "depth": 30, "points": [[0.1, 0], [1, 0.5], [0, 1]]}') $$,
  '23514', null, 'a first point off the centreline is refused');
select throws_ok(
  $$ select tests.bridge('traced', '{"width": 160, "depth": 30, "points": [[0, 0], [1, 0.5], [0.3, 1]]}') $$,
  '23514', null, 'a last point off the centreline is refused');
select throws_ok(
  $$ select tests.bridge('traced', '{"width": "wide", "depth": 30, "points": [[0, 0], [1, 0.5], [0, 1]]}') $$,
  '23514', null, 'a width that is not a number is refused');
select throws_ok(
  $$ select tests.bridge('traced', '{"width": 160, "depth": 30, "points": [["a", 0], [1, 0.5], [0, 1]]}') $$,
  '23514', null, 'a point that is not two numbers is refused');

-- Another user changes nothing.
select tests.authenticate_as('c0000000-0000-4000-8000-00000000000c');
select tests.bridge('traced',
  '{"width": 160, "depth": 30, "points": [[0, 0], [1, 0.5], [0, 1]]}');
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select is(
  (select bridge_shape || ' ' || coalesce(bridge_outline::text, 'none')
     from public.guitar_designs where name = 'OM #1'),
  'belly none', 'another user cannot change the bridge');
select is(
  public.bridge_outline_is_valid('[[0, 0], [1, 0.5], [0, 1]]'), false, 'an array is not an outline');

select * from finish();
rollback;
