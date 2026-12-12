-- Who can see and change guitar designs (guitar-design: Design Ownership, Administrator
-- Access to Designs, Persisted Design Attributes).
begin;
create extension if not exists pgtap with schema extensions;

select plan(23);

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

-- Admin A (first account), users B and C.
delete from auth.users;
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-00000000000a', 'admin@example.com');
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into auth.users (id, email) values ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');

-- The owner.
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select lives_ok($$ select tests.design('OM #1') $$, 'a user creates a design');
select results_eq(
  $$ select owner_id::text from public.guitar_designs where name = 'OM #1' $$,
  $$ values ('b0000000-0000-4000-8000-00000000000b') $$,
  'the design belongs to its creator'
);
select results_eq(
  $$ with changed as (update public.guitar_designs set waist_width_mm = 230 where name = 'OM #1' returning 1)
     select count(*)::integer from changed $$,
  $$ values (1) $$,
  'the owner changes the design'
);
select results_eq(
  $$ with changed as (update public.guitar_designs set depth_neck_mm = 95, depth_tail_mm = 110 where name = 'OM #1' returning depth_neck_mm, depth_tail_mm)
     select * from changed $$,
  $$ values (95::double precision, 110::double precision) $$,
  'the owner changes the depths'
);
select results_eq(
  $$ with changed as (update public.guitar_designs set name = 'OM #2' where name = 'OM #1' returning name)
     select name from changed $$,
  $$ values ('OM #2') $$,
  'the owner renames the design'
);
select throws_ok(
  $$ update public.guitar_designs set guitar_type = 'classical' where name = 'OM #2' $$,
  '42501', null, 'the owner cannot change the guitar type'
);
select throws_ok(
  $$ update public.guitar_designs set owner_id = 'c0000000-0000-4000-8000-00000000000c' where name = 'OM #2' $$,
  '42501', null, 'the owner cannot give the design away'
);
select throws_ok(
  $$ update public.guitar_designs set created_at = now() where name = 'OM #2' $$,
  '42501', null, 'the owner cannot write the timestamps'
);

-- Another user.
select tests.authenticate_as('c0000000-0000-4000-8000-00000000000c');
select is_empty($$ select 1 from public.guitar_designs where name = 'OM #2' $$, 'another user does not see the design');
select results_eq(
  $$ with changed as (update public.guitar_designs set waist_width_mm = 200 where name = 'OM #2' returning 1)
     select count(*)::integer from changed $$,
  $$ values (0) $$,
  'another user cannot change the design'
);
select results_eq(
  $$ with removed as (delete from public.guitar_designs where name = 'OM #2' returning 1)
     select count(*)::integer from removed $$,
  $$ values (0) $$,
  'another user cannot delete the design'
);
select throws_ok(
  $$ insert into public.guitar_designs (owner_id, name, guitar_type, body_shape, curve,
       body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
       upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
       soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
       nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
       headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm)
     values ('b0000000-0000-4000-8000-00000000000b', 'Forged', 'steel_string', 'orchestra',
       '{"shoulder": [0.78, 0.62], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}',
       492, 286, 238, 381, 95, 188, 352, 100, 146, 645.2, 14, 20, 44.5, 57, 2.0, 4.5, 57, 175, 76, 92, 105) $$,
  '42501', null, 'nobody sets the owner of a design'
);

-- Anonymous visitors.
select tests.authenticate_as_anon();
select throws_ok($$ select 1 from public.guitar_designs $$, '42501', null, 'anonymous visitors cannot read designs');
select throws_ok($$ select tests.design('Anon') $$, '42501', null, 'anonymous visitors cannot create designs');

-- The administrator.
select tests.authenticate_as('a0000000-0000-4000-8000-00000000000a');
select results_eq(
  $$ select count(*)::integer from public.guitar_designs where name = 'OM #2' $$,
  $$ values (1) $$,
  'an administrator reads another user''s design'
);
select results_eq(
  $$ with changed as (update public.guitar_designs set waist_width_mm = 200 where name = 'OM #2' returning 1)
     select count(*)::integer from changed $$,
  $$ values (0) $$,
  'an administrator cannot change another user''s design'
);
select results_eq(
  $$ with removed as (delete from public.guitar_designs where name = 'OM #2' returning 1)
     select count(*)::integer from removed $$,
  $$ values (0) $$,
  'an administrator cannot delete another user''s design'
);
select lives_ok($$ select tests.design('Admin own') $$, 'an administrator creates their own design');
select results_eq(
  $$ select owner_id::text from public.guitar_designs where name = 'Admin own' $$,
  $$ values ('a0000000-0000-4000-8000-00000000000a') $$,
  'a copy made by an administrator lands in the administrator''s library'
);

-- Back to the owner: the stored design is unchanged by the others.
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select results_eq(
  $$ select waist_width_mm from public.guitar_designs where name = 'OM #2' $$,
  $$ values (230::double precision) $$,
  'other users and the administrator left the design unchanged'
);
select results_eq(
  $$ with removed as (delete from public.guitar_designs where name = 'OM #2' returning 1)
     select count(*)::integer from removed $$,
  $$ values (1) $$,
  'the owner deletes the design'
);

-- Deleting a user deletes their designs.
select lives_ok($$ select tests.design('Dread #1') $$, 'the owner creates another design');
reset role;
delete from auth.users where id = 'b0000000-0000-4000-8000-00000000000b';
select is_empty(
  $$ select 1 from public.guitar_designs where name = 'Dread #1' $$,
  'deleting a user deletes their designs'
);

select * from finish();
rollback;
