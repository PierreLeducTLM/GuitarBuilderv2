-- A build's design (guitar-builds: Build Design Rules): only one of the build owner's
-- designs; only the owner changes it; deleting the design empties the link.
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.authenticate_as(user_id uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- An administrator A, users B and C; a build of B; designs of B and of C.
delete from auth.users;
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-00000000000a', 'admin@example.com');
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into auth.users (id, email) values ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');
insert into public.builds (id, owner_id, name, guitar_type, bobo_neck) values
  ('f0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'Build #1', 'steel_string', true);
insert into public.guitar_designs (id, owner_id, name, guitar_type, body_shape, curve,
    body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
    upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
    soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
    nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
    headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm)
select id::uuid, owner::uuid, name, 'steel_string', 'orchestra',
    '{"shoulder": [0.78, 0.62], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}',
    492, 286, 238, 381, 95, 188, 352, 100, 146, 645.2, 14, 20, 44.5, 57, 2.0, 4.5, 57, 175, 76, 92, 105
from (values
  ('d0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'OM #1'),
  ('d0000000-0000-4000-8000-0000000000b2', 'b0000000-0000-4000-8000-00000000000b', 'OM #2'),
  ('d0000000-0000-4000-8000-0000000000c1', 'c0000000-0000-4000-8000-00000000000c', 'C OM')
) as seed(id, owner, name);

select has_column('public', 'builds', 'design_id', 'builds have a design');
select ok(
  not has_function_privilege('authenticated', 'public.check_build_design()', 'execute'),
  'clients cannot call the trigger function');

select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select results_eq(
  $$ select design_id from public.builds where name = 'Build #1' $$,
  $$ values (null::uuid) $$,
  'a build starts without a design');
select results_eq(
  $$ with changed as (
       update public.builds set design_id = 'd0000000-0000-4000-8000-0000000000b1'
       where name = 'Build #1' returning design_id)
     select design_id from changed $$,
  $$ values ('d0000000-0000-4000-8000-0000000000b1'::uuid) $$,
  'the owner links one of their designs');
select throws_ok(
  $$ update public.builds set design_id = 'd0000000-0000-4000-8000-0000000000c1'
     where name = 'Build #1' $$,
  '23514', null, 'another user''s design is refused');
select throws_ok(
  $$ update public.builds set design_id = 'd0000000-0000-4000-8000-0000000000ff'
     where name = 'Build #1' $$,
  '23514', null, 'an unknown design is refused');
select results_eq(
  $$ select design_id from public.builds where name = 'Build #1' $$,
  $$ values ('d0000000-0000-4000-8000-0000000000b1'::uuid) $$,
  'the refused changes left the link');
select throws_ok(
  $$ update public.builds set name = 'Renamed' where name = 'Build #1' $$,
  '42501', null, 'the grant still covers only the variant and the design');

select tests.authenticate_as('a0000000-0000-4000-8000-00000000000a');
select ok((select public.is_admin()), 'A is an administrator');
select results_eq(
  $$ select design_id from public.builds where id = 'f0000000-0000-4000-8000-0000000000b1' $$,
  $$ values ('d0000000-0000-4000-8000-0000000000b1'::uuid) $$,
  'an administrator reads the link');
select is_empty(
  $$ update public.builds set design_id = null
     where id = 'f0000000-0000-4000-8000-0000000000b1' returning 1 $$,
  'an administrator cannot change it');

select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
delete from public.guitar_designs where id = 'd0000000-0000-4000-8000-0000000000b1';
select results_eq(
  $$ select design_id from public.builds where name = 'Build #1' $$,
  $$ values (null::uuid) $$,
  'deleting the design empties the link');
select results_eq(
  $$ with changed as (
       update public.builds set design_id = 'd0000000-0000-4000-8000-0000000000b2'
       where name = 'Build #1' returning 1)
     select count(*)::integer from changed $$,
  $$ values (1) $$,
  'the owner links another design');

select * from finish();
rollback;
