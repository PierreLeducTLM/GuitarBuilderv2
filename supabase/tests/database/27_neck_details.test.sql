-- The heel, volute and headstock veneers of a design (neck-details: Neck Details Rules).
begin;
create extension if not exists pgtap with schema extensions;

select plan(19);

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
create function tests.design(p_name text) returns void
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
end;
$$;
grant execute on all functions in schema tests to anon, authenticated;

delete from auth.users;
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into auth.users (id, email) values ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');

-- Sets columns of 'OM #1' as the signed-in user.
create function tests.set(p_assignment text) returns void
language plpgsql as $$
begin
  execute format('update public.guitar_designs set %s where name = %L', p_assignment, 'OM #1');
end;
$$;
grant execute on all functions in schema tests to anon, authenticated;

select has_column('public', 'guitar_designs', 'heel_style', 'designs have a heel style');
select has_column('public', 'guitar_designs', 'headstock_back_veneer', 'designs have a back veneer');

select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select tests.design('OM #1');
select results_eq(
  $$ select heel_style, heel_length_mm, heel_gap_mm, volute, volute_length_mm,
            headstock_face_veneer, headstock_back_veneer
       from public.guitar_designs where name = 'OM #1' $$,
  $$ values ('rounded'::text, 80::double precision, 2::double precision, false,
             45::double precision, null::text, null::text) $$,
  'a new design keeps the earlier look');
select lives_ok(
  $$ select tests.set('heel_style = ''pointed'', heel_length_mm = 40, heel_gap_mm = 0, volute = true,
       volute_length_mm = 80, headstock_face_veneer = ''ebony'', headstock_back_veneer = ''walnut''') $$,
  'the owner saves the neck details');
select results_eq(
  $$ select heel_style, headstock_back_veneer from public.guitar_designs where name = 'OM #1' $$,
  $$ values ('pointed'::text, 'walnut'::text) $$,
  'they are kept');
select lives_ok(
  $$ select tests.set('heel_style = ''square'', heel_length_mm = 120, heel_gap_mm = 40, volute_length_mm = 20') $$,
  'the other bounds are accepted');
select throws_ok($$ select tests.set('heel_style = ''carved''') $$, '23514', null, 'an unknown heel style is refused');
select throws_ok($$ select tests.set('heel_length_mm = 39.9') $$, '23514', null, 'a heel under 40 mm is refused');
select throws_ok($$ select tests.set('heel_length_mm = 120.1') $$, '23514', null, 'a heel over 120 mm is refused');
select throws_ok($$ select tests.set('heel_gap_mm = -0.1') $$, '23514', null, 'a negative gap is refused');
select throws_ok($$ select tests.set('heel_gap_mm = 40.1') $$, '23514', null, 'a gap over 40 mm is refused');
select throws_ok($$ select tests.set('heel_gap_mm = ''NaN''') $$, '23514', null, 'NaN is refused');
select throws_ok($$ select tests.set('volute_length_mm = 19.9') $$, '23514', null, 'a volute under 20 mm is refused');
select throws_ok($$ select tests.set('volute_length_mm = 100') $$, '23514', null, 'a volute over 80 mm is refused');
select throws_ok($$ select tests.set('headstock_face_veneer = ''oak''') $$, '23514', null, 'an unknown face species is refused');
select throws_ok($$ select tests.set('headstock_back_veneer = ''other''') $$, '23514', null, 'an unknown back species is refused');
select throws_ok($$ select tests.set('heel_style = null') $$, '23502', null, 'the heel style cannot be empty');
select lives_ok($$ select tests.set('headstock_face_veneer = null, headstock_back_veneer = null') $$,
  'the veneers go back to the default and none');

-- Another user cannot change them.
select tests.authenticate_as('c0000000-0000-4000-8000-00000000000c');
select is_empty(
  $$ update public.guitar_designs set heel_style = 'rounded' where name = 'OM #1' returning id $$,
  'another user changes nothing');

select * from finish();
rollback;
