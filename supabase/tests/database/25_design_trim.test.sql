-- The rosette and pickguard of a design (design-trim: Motif Storage Rules, Trim Slots,
-- Pickguard Position, Saving Trim Choices, Trim Choice Rules): the marks a part keeps on one
-- of its photos, and the two slots checked like the wood slots.
begin;
create extension if not exists pgtap with schema extensions;

select plan(38);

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
-- A steel-string Orchestra design at its defaults, as the signed-in user.
create function tests.design(p_name text) returns void
language sql as $$
  insert into public.guitar_designs (name, guitar_type, body_shape, curve,
    body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
    upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
    soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
    nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
    headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm)
  values (p_name, 'steel_string', 'orchestra',
    '{"shoulder": [0.78, 0.62], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}',
    492, 286, 238, 381, 95, 188, 352, 100, 146, 645.2, 14, 20, 44.5, 57, 2.0, 4.5, 57, 175, 76, 92, 105);
$$;
grant execute on all functions in schema tests to anon, authenticated;
-- Users B and C; B's rosette (two photos), pickguard and top; C's rosette.
delete from auth.users;
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into auth.users (id, email) values ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');
insert into public.parts (id, owner_id, name, category, photos) values
  ('e0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'Abalone rosette', 'rosette',
   '{1700000000000_abcdefgh.jpg,1700000000001_bcdefghi.png}'),
  ('e0000000-0000-4000-8000-0000000000b2', 'b0000000-0000-4000-8000-00000000000b', 'Tortoise guard', 'pickguard',
   '{1700000000002_cdefghij.webp}'),
  ('e0000000-0000-4000-8000-0000000000b3', 'b0000000-0000-4000-8000-00000000000b', 'Sitka top', 'top', '{}'),
  ('e0000000-0000-4000-8000-0000000000c1', 'c0000000-0000-4000-8000-00000000000c', 'C rosette', 'rosette', '{}');

create function tests.rosette(p_motif text) returns void
language sql as $$
  update public.parts set motif = p_motif::jsonb where name = 'Abalone rosette';
$$;
create function tests.guard(p_motif text) returns void
language sql as $$
  update public.parts set motif = p_motif::jsonb where name = 'Tortoise guard';
$$;
grant execute on all functions in schema tests to anon, authenticated;

select has_column('public', 'parts', 'motif', 'parts keep their marks');
select has_column('public', 'guitar_designs', 'rosette_part_id', 'designs have a rosette slot');
select has_column('public', 'guitar_designs', 'pickguard_part_id', 'designs have a pickguard slot');
select ok(
  not has_function_privilege('authenticated', 'public.clear_stale_motif()', 'execute'),
  'clients cannot call the trigger function');

select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');

-- Marks (Motif Storage Rules).
select lives_ok(
  $$ select tests.rosette('{"kind": "rosette", "photo": "1700000000001_bcdefghi.png", "size": [1000, 800],
       "centre": [500, 400], "inner": 300, "outer": 400, "diameter": 120}') $$,
  'the owner stores rosette marks');
select results_eq(
  $$ select motif ->> 'diameter' from public.parts where name = 'Abalone rosette' $$,
  $$ values ('120') $$,
  'the marks are kept');
select lives_ok(
  $$ select tests.rosette('{"kind": "rosette", "photo": "1700000000001_bcdefghi.png", "size": [1000, 800],
       "neck": "right", "centre": [500, 400], "inner": 300, "outer": 400, "diameter": 120}') $$,
  'the marks may say the neck is on the photo''s right');
select throws_ok(
  $$ select tests.rosette('{"kind": "rosette", "photo": "1700000000001_bcdefghi.png", "size": [1000, 800],
       "neck": "up", "centre": [500, 400], "inner": 300, "outer": 400, "diameter": 120}') $$,
  '23514', null,
  'a neck side other than top, right, bottom or left is refused');
select throws_ok(
  $$ select tests.rosette('{"kind": "rosette", "photo": "1700000000001_bcdefghi.png", "size": [1000, 800],
       "neck": 1, "centre": [500, 400], "inner": 300, "outer": 400, "diameter": 120}') $$,
  '23514', null,
  'a neck side that is not text is refused');
select lives_ok(
  $$ select tests.guard('{"kind": "pickguard", "photo": "1700000000002_cdefghij.webp", "size": [600, 900],
       "neck": "left", "outline": [[10, 10], [500, 40], [550, 800]], "length": 150}') $$,
  'a pickguard''s marks may say which side the neck is on');
select throws_ok(
  $$ select tests.rosette('{"kind": "pickguard", "photo": "1700000000001_bcdefghi.png", "size": [1000, 800],
       "outline": [[0, 0], [10, 0], [0, 10]], "length": 150}') $$,
  '23514', null,
  'marks of another category are refused');
select throws_ok(
  $$ select tests.rosette('{"kind": "rosette", "photo": "1700000000009_zzzzzzzz.png", "size": [1000, 800],
       "centre": [500, 400], "inner": 300, "outer": 400, "diameter": 120}') $$,
  '23514', null,
  'marks on a photo the part does not have are refused');
select throws_ok(
  $$ select tests.rosette('{"kind": "rosette", "photo": "1700000000001_bcdefghi.png", "size": [1000, 800],
       "centre": [500, 400], "inner": 300, "outer": 400, "diameter": 30}') $$,
  '23514', null,
  'a diameter under 40 mm is refused');
select throws_ok(
  $$ select tests.rosette('{"kind": "rosette", "photo": "1700000000001_bcdefghi.png", "size": [1000, 800],
       "centre": [500, 400], "inner": 300, "outer": 400, "diameter": 251}') $$,
  '23514', null,
  'a diameter over 250 mm is refused');
select throws_ok(
  $$ select tests.rosette('{"kind": "rosette", "photo": "1700000000001_bcdefghi.png", "size": [1000, 800],
       "centre": [500, 400], "inner": 400, "outer": 300, "diameter": 120}') $$,
  '23514', null,
  'an inner edge outside the outer edge is refused');
select throws_ok(
  $$ select tests.rosette('{"kind": "rosette", "photo": "1700000000001_bcdefghi.png", "size": [1000, 800],
       "centre": [500, 400], "inner": 300, "outer": 500, "diameter": 120}') $$,
  '23514', null,
  'an outer circle well past the photo is refused');
select throws_ok(
  $$ select tests.rosette('{"kind": "rosette", "photo": "1700000000001_bcdefghi.png", "size": [1000, 800],
       "centre": [1200, 400], "inner": 30, "outer": 40, "diameter": 120}') $$,
  '23514', null,
  'a centre off the photo is refused');
select throws_ok(
  $$ select tests.rosette('{"kind": "rosette", "photo": "1700000000001_bcdefghi.png", "size": [1000, 800],
       "centre": [500, 400], "inner": 300, "outer": 400, "diameter": "NaN"}') $$,
  '23514', null,
  'a diameter that is not a number is refused');
select lives_ok(
  $$ select tests.guard('{"kind": "pickguard", "photo": "1700000000002_cdefghij.webp", "size": [600, 900],
       "outline": [[10, 10], [500, 40], [550, 800], [60, 850]], "length": 150}') $$,
  'the owner stores a pickguard outline');
select throws_ok(
  $$ select tests.guard('{"kind": "pickguard", "photo": "1700000000002_cdefghij.webp", "size": [600, 900],
       "outline": [[10, 10], [500, 40]], "length": 150}') $$,
  '23514', null,
  'an outline of 2 points is refused');
select throws_ok(
  $$ select tests.guard('{"kind": "pickguard", "photo": "1700000000002_cdefghij.webp", "size": [600, 900],
       "outline": [[10, 10], [10, 10], [10, 10], [500, 40]], "length": 150}') $$,
  '23514', null,
  'an outline of fewer than 3 different points is refused');
select throws_ok(
  $$ select tests.guard('{"kind": "pickguard", "photo": "1700000000002_cdefghij.webp", "size": [600, 900],
       "outline": [[10, 10], [500, 40], [700, 800]], "length": 150}') $$,
  '23514', null,
  'a point off the photo is refused');
select throws_ok(
  $$ select tests.guard('{"kind": "pickguard", "photo": "1700000000002_cdefghij.webp", "size": [600, 900],
       "outline": [[10, 10], [500, 40], [550, 800]], "length": 401}') $$,
  '23514', null,
  'a length over 400 mm is refused');

-- Removing the photo, or changing the category, clears the marks.
update public.parts set photos = '{1700000000001_bcdefghi.png}' where name = 'Abalone rosette';
select results_eq(
  $$ select motif is not null from public.parts where name = 'Abalone rosette' $$,
  $$ values (true) $$,
  'removing another photo keeps the marks');
update public.parts set photos = '{1700000000000_abcdefgh.jpg}' where name = 'Abalone rosette';
select results_eq(
  $$ select motif is null from public.parts where name = 'Abalone rosette' $$,
  $$ values (true) $$,
  'removing the marked photo clears the marks');
update public.parts set category = 'other' where name = 'Tortoise guard';
select results_eq(
  $$ select motif is null from public.parts where name = 'Tortoise guard' $$,
  $$ values (true) $$,
  'changing the category clears the marks');
update public.parts set category = 'pickguard' where name = 'Tortoise guard';

-- Another user changes nothing.
select tests.authenticate_as('c0000000-0000-4000-8000-00000000000c');
select results_eq(
  $$ with changed as (
       update public.parts set motif = null where name = 'Sitka top' returning 1)
     select count(*)::integer from changed $$,
  $$ values (0) $$,
  'another user cannot change a part''s marks');

-- Slots (Trim Slots, Trim Choice Rules) and the position (Pickguard Position).
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select tests.design('OM #1');
select results_eq(
  $$ select rosette_part_id, pickguard_part_id, pickguard_offset_x_mm, pickguard_offset_y_mm,
            pickguard_rotation_deg
     from public.guitar_designs where name = 'OM #1' $$,
  $$ values (null::uuid, null::uuid, 0::double precision, 0::double precision, 0::double precision) $$,
  'a new design has empty trim slots and the pickguard at its place');
select results_eq(
  $$ with changed as (
       update public.guitar_designs
       set rosette_part_id = 'e0000000-0000-4000-8000-0000000000b1',
           pickguard_part_id = 'e0000000-0000-4000-8000-0000000000b2',
           pickguard_offset_x_mm = 5, pickguard_offset_y_mm = -12.5, pickguard_rotation_deg = 15
       where name = 'OM #1' returning 1)
     select count(*)::integer from changed $$,
  $$ values (1) $$,
  'the owner puts their rosette and pickguard in the slots and moves the pickguard');
select throws_ok(
  $$ update public.guitar_designs set rosette_part_id = 'e0000000-0000-4000-8000-0000000000c1'
     where name = 'OM #1' $$,
  '23514', null,
  'another user''s rosette is refused');
select throws_ok(
  $$ update public.guitar_designs set rosette_part_id = 'e0000000-0000-4000-8000-0000000000b2'
     where name = 'OM #1' $$,
  '23514', null,
  'a pickguard is refused in the rosette slot');
select throws_ok(
  $$ update public.guitar_designs set pickguard_part_id = 'e0000000-0000-4000-8000-0000000000b3'
     where name = 'OM #1' $$,
  '23514', null,
  'a top is refused in the pickguard slot');
select throws_ok(
  $$ update public.guitar_designs set pickguard_offset_x_mm = 150.1 where name = 'OM #1' $$,
  '23514', null,
  'an offset over 150 mm is refused');
select throws_ok(
  $$ update public.guitar_designs set pickguard_rotation_deg = 'NaN' where name = 'OM #1' $$,
  '23514', null,
  'a rotation that is not a number is refused');
select throws_ok(
  $$ update public.guitar_designs set pickguard_rotation_deg = -180.5 where name = 'OM #1' $$,
  '23514', null,
  'a rotation under -180 degrees is refused');

-- The rule holds for every writer.
reset role;
select throws_ok(
  $$ update public.guitar_designs set rosette_part_id = 'e0000000-0000-4000-8000-0000000000c1'
     where name = 'OM #1' $$,
  '23514', null,
  'the rule also holds without row-level security');

-- Moving or deleting a part empties its slot.
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
update public.parts set category = 'other' where name = 'Abalone rosette';
select results_eq(
  $$ select rosette_part_id is null, pickguard_part_id is not null
     from public.guitar_designs where name = 'OM #1' $$,
  $$ values (true, true) $$,
  'a rosette moved to another category leaves the Rosette slot only');
delete from public.parts where name = 'Tortoise guard';
select results_eq(
  $$ select pickguard_part_id is null, pickguard_offset_x_mm
     from public.guitar_designs where name = 'OM #1' $$,
  $$ values (true, 5::double precision) $$,
  'a deleted pickguard leaves its slot; the position stays');

select * from finish();
rollback;
