-- The wood slots of a design (design-woods: Wood Slots, Saving Wood Choices, Wood Choice
-- Rules): only the design owner's parts, each in its slot's category; deleted or moved
-- parts leave the slots.
begin;
create extension if not exists pgtap with schema extensions;

select plan(21);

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

-- Users B and C; parts of B (two tops, a back) and of C (a top); a design of each.
delete from auth.users;
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-00000000000a', 'admin@example.com');
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into auth.users (id, email) values ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');
insert into public.parts (id, owner_id, name, category, species) values
  ('e0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'Cedar top', 'top', 'cedar'),
  ('e0000000-0000-4000-8000-0000000000b2', 'b0000000-0000-4000-8000-00000000000b', 'EIR back', 'back', 'rosewood'),
  ('e0000000-0000-4000-8000-0000000000b3', 'b0000000-0000-4000-8000-00000000000b', 'Sitka top', 'top', 'spruce'),
  ('e0000000-0000-4000-8000-0000000000c1', 'c0000000-0000-4000-8000-00000000000c', 'C top', 'top', 'spruce');

select has_column('public', 'guitar_designs', 'top_part_id', 'designs have a top slot');
select has_column('public', 'guitar_designs', 'back_part_id', 'designs have a back slot');
select has_column('public', 'guitar_designs', 'sides_part_id', 'designs have a sides slot');
select has_column('public', 'guitar_designs', 'neck_part_id', 'designs have a neck slot');
select has_column('public', 'guitar_designs', 'fretboard_part_id', 'designs have a fretboard slot');
select has_column('public', 'guitar_designs', 'bridge_part_id', 'designs have a bridge slot');
select has_column('public', 'guitar_designs', 'binding_part_id', 'designs have a binding slot');
select ok(
  not has_function_privilege('authenticated', 'public.check_design_woods()', 'execute')
  and not has_function_privilege('authenticated', 'public.clear_moved_part()', 'execute'),
  'clients cannot call the trigger functions');

select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select tests.design('OM #1');
select results_eq(
  $$ select top_part_id, back_part_id from public.guitar_designs where name = 'OM #1' $$,
  $$ values (null::uuid, null::uuid) $$,
  'a new design has empty slots');
select results_eq(
  $$ with changed as (
       update public.guitar_designs
       set top_part_id = 'e0000000-0000-4000-8000-0000000000b1',
           back_part_id = 'e0000000-0000-4000-8000-0000000000b2'
       where name = 'OM #1' returning 1)
     select count(*)::integer from changed $$,
  $$ values (1) $$,
  'the owner puts their own parts in the matching slots');
select throws_ok(
  $$ update public.guitar_designs set top_part_id = 'e0000000-0000-4000-8000-0000000000c1'
     where name = 'OM #1' $$,
  '23514', null,
  'another user''s part is refused');
select throws_ok(
  $$ update public.guitar_designs set top_part_id = 'e0000000-0000-4000-8000-0000000000b2'
     where name = 'OM #1' $$,
  '23514', null,
  'a part of another category is refused');
select throws_ok(
  $$ update public.guitar_designs set neck_part_id = 'e0000000-0000-4000-8000-0000000000b1'
     where name = 'OM #1' $$,
  '23514', null,
  'a top is refused in the neck slot');
select throws_ok(
  $$ update public.guitar_designs set top_part_id = 'f0000000-0000-4000-8000-00000000000f'
     where name = 'OM #1' $$,
  '23514', null,
  'a part that does not exist is refused');
select lives_ok(
  $$ insert into public.guitar_designs (name, guitar_type, body_shape, curve,
       body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
       upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
       soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
       nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
       headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm, top_part_id)
     select 'OM #1 (copy)', guitar_type, body_shape, curve,
       body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
       upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
       soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
       nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
       headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm, top_part_id
     from public.guitar_designs where name = 'OM #1' $$,
  'a duplicate copies the slots');

-- Another user cannot use the owner's parts in their own design.
select tests.authenticate_as('c0000000-0000-4000-8000-00000000000c');
select tests.design('C design');
select throws_ok(
  $$ update public.guitar_designs set top_part_id = 'e0000000-0000-4000-8000-0000000000b3'
     where name = 'C design' $$,
  '23514', null,
  'a user cannot use another user''s part in their design');

-- The rule holds for every writer, not only for clients.
reset role;
select throws_ok(
  $$ update public.guitar_designs set top_part_id = 'e0000000-0000-4000-8000-0000000000b1'
     where name = 'C design' $$,
  '23514', null,
  'the rule also holds without row-level security');

-- Moving a part to another category empties the slots it left.
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
update public.parts set category = 'back', species = 'cedar' where name = 'Cedar top';
select results_eq(
  $$ select count(*)::integer from public.guitar_designs where top_part_id is not null $$,
  $$ values (0) $$,
  'a part moved to another category leaves the Top slots');
select results_eq(
  $$ select back_part_id::text from public.guitar_designs where name = 'OM #1' $$,
  $$ values ('e0000000-0000-4000-8000-0000000000b2') $$,
  'the other slots stay');
update public.parts set notes = 'Quartersawn' where name = 'EIR back';
select results_eq(
  $$ select back_part_id::text from public.guitar_designs where name = 'OM #1' $$,
  $$ values ('e0000000-0000-4000-8000-0000000000b2') $$,
  'a change that keeps the category keeps the slot');

-- Deleting a part empties its slots.
delete from public.parts where name = 'EIR back';
select results_eq(
  $$ select back_part_id from public.guitar_designs where name = 'OM #1' $$,
  $$ values (null::uuid) $$,
  'a deleted part leaves its slots');

select * from finish();
rollback;
