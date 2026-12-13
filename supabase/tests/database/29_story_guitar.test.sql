-- The guitar a shared story shows (build-story-sharing: Show the Guitar Switch, Anonymous
-- Guitar Access; design-woods: Part Photo Privacy on the Model).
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
create function tests.guitar() returns jsonb
language sql as $$ select public.get_story_guitar('11111111-1111-4111-8111-111111111111') $$;
grant execute on all functions in schema tests to anon, authenticated;

-- An administrator A, users B and C. B's build is shared and linked to B's design, whose
-- Top (two photos), Neck, rosette (marked) and pickguard (unmarked) are B's parts.
delete from auth.users;
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-00000000000a', 'admin@example.com');
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into auth.users (id, email) values ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');
insert into public.parts (id, owner_id, name, category, species, pieces, photos, notes) values
  ('e0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'Sitka top', 'top',
   'spruce', 2, '{1700000000000_abcdefgh.jpg,1700000000001_bcdefghi.png}', 'Secret notes'),
  ('e0000000-0000-4000-8000-0000000000b2', 'b0000000-0000-4000-8000-00000000000b', 'Mahogany neck', 'neck',
   'mahogany', 1, '{1700000000002_cdefghij.jpg}', null),
  ('e0000000-0000-4000-8000-0000000000b3', 'b0000000-0000-4000-8000-00000000000b', 'Abalone rosette', 'rosette',
   null, 1, '{1700000000003_defghijk.jpg,1700000000004_efghijkl.jpg}', null),
  ('e0000000-0000-4000-8000-0000000000b4', 'b0000000-0000-4000-8000-00000000000b', 'Plain guard', 'pickguard',
   null, 1, '{}', null);
update public.parts
   set motif = '{"kind": "rosette", "photo": "1700000000004_efghijkl.jpg", "size": [1000, 800],
                 "centre": [500, 400], "inner": 300, "outer": 400, "diameter": 120}'::jsonb
 where name = 'Abalone rosette';
insert into public.guitar_designs (id, owner_id, name, guitar_type, body_shape, curve,
    body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
    upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
    soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
    nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
    headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm)
select id::uuid, owner::uuid, name, kind, shape,
    '{"shoulder": [0.78, 0.62], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}',
    492, 286, 238, 381, 95, 188, 352, 100, 146, 645.2, 14, 20, 44.5, 57, 2.0, 4.5, 57, 175, 76, 92, 105
from (values
  ('d0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'Secret design name', 'steel_string', 'orchestra'),
  ('d0000000-0000-4000-8000-0000000000b2', 'b0000000-0000-4000-8000-00000000000b', 'Classical one', 'classical', 'classical')
) as seed(id, owner, name, kind, shape);
update public.guitar_designs
   set top_part_id = 'e0000000-0000-4000-8000-0000000000b1',
       neck_part_id = 'e0000000-0000-4000-8000-0000000000b2',
       rosette_part_id = 'e0000000-0000-4000-8000-0000000000b3',
       pickguard_part_id = 'e0000000-0000-4000-8000-0000000000b4'
 where id = 'd0000000-0000-4000-8000-0000000000b1';
insert into public.builds (id, owner_id, name, guitar_type, bobo_neck, share_enabled, share_token, design_id) values
  ('f0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'Build #1', 'steel_string',
   true, true, '11111111-1111-4111-8111-111111111111', 'd0000000-0000-4000-8000-0000000000b1');

select has_column('public', 'builds', 'share_design', 'builds have the switch');
select col_default_is('public', 'builds', 'share_design', 'false', 'the switch is off by default');

-- The switch (Show the Guitar Switch).
select tests.authenticate_as_anon();
select is(public.get_story_guitar('11111111-1111-4111-8111-111111111111'), null,
  'with the switch off, the token opens no guitar');

select tests.authenticate_as('c0000000-0000-4000-8000-00000000000c');
select is_empty(
  $$ update public.builds set share_design = true
     where id = 'f0000000-0000-4000-8000-0000000000b1' returning 1 $$,
  'another user cannot turn it on');

select tests.authenticate_as('a0000000-0000-4000-8000-00000000000a');
select ok((select public.is_admin()), 'A is an administrator');
select is_empty(
  $$ update public.builds set share_design = true
     where id = 'f0000000-0000-4000-8000-0000000000b1' returning 1 $$,
  'an administrator cannot turn it on');

select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select lives_ok(
  $$ update public.builds set share_design = true where id = 'f0000000-0000-4000-8000-0000000000b1' $$,
  'the owner turns it on');
select results_eq(
  $$ select share_design from public.builds where id = 'f0000000-0000-4000-8000-0000000000b1' $$,
  $$ values (true) $$,
  'the owner reads it');

-- The guitar (Anonymous Guitar Access).
select tests.authenticate_as_anon();
select isnt((select guitar from (select tests.guitar() as guitar) answer), null, 'an anonymous visitor with the token gets the guitar');
select is((select guitar -> 'design' ->> 'scale_length_mm' from (select tests.guitar() as guitar) answer), '645.2', 'with the design''s sizes');
select is((select guitar -> 'design' ->> 'guitar_type' from (select tests.guitar() as guitar) answer), 'steel_string', 'and its type');
select ok(
  not ((select guitar -> 'design' from (select tests.guitar() as guitar) answer) ?| array['id', 'owner_id', 'name', 'created_at',
       'updated_at', 'top_part_id', 'rosette_part_id']),
  'without its id, owner, name, dates or part ids');
select ok(
  position('Secret' in (select guitar::text from (select tests.guitar() as guitar) answer)) = 0,
  'no design name, part name or notes');
select results_eq(
  $$ select p ->> 'slot', p ->> 'species', p ->> 'pieces', p ->> 'photo'
       from (select tests.guitar() as guitar) answer, jsonb_array_elements(guitar -> 'parts') p $$,
  $$ values ('top', 'spruce', '2', '1700000000000_abcdefgh.jpg'),
            ('neck', 'mahogany', '1', null),
            ('rosette', null, '1', '1700000000004_efghijkl.jpg') $$,
  'the Top''s first photo only, the Neck''s species, the marked rosette and no unmarked pickguard');
select is(
  (select p -> 'motif' ->> 'diameter' from (select tests.guitar() as guitar) answer, jsonb_array_elements(guitar -> 'parts') p
    where p ->> 'slot' = 'rosette'),
  '120', 'with the rosette''s marks');
select is(
  (select count(*)::int from (select tests.guitar() as guitar) answer, jsonb_array_elements(guitar -> 'parts') p
    where p ? 'name' or p ? 'notes' or p ? 'length_mm'),
  0, 'no part name, notes or size');
select is(public.get_story_guitar('22222222-2222-4222-8222-222222222222'), null,
  'another token opens nothing');
select throws_ok(
  $$ select share_design from public.builds $$,
  '42501', null, 'an anonymous visitor cannot read the switch');

-- A classical design, or sharing off, opens nothing.
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
update public.builds set design_id = 'd0000000-0000-4000-8000-0000000000b2'
 where id = 'f0000000-0000-4000-8000-0000000000b1';
select tests.authenticate_as_anon();
select is(public.get_story_guitar('11111111-1111-4111-8111-111111111111'), null,
  'a classical design is not shown');
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
update public.builds set design_id = null where id = 'f0000000-0000-4000-8000-0000000000b1';
select tests.authenticate_as_anon();
select is(public.get_story_guitar('11111111-1111-4111-8111-111111111111'), null,
  'a build without a design shows none');
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
update public.builds set design_id = 'd0000000-0000-4000-8000-0000000000b1'
 where id = 'f0000000-0000-4000-8000-0000000000b1';
select public.set_build_sharing('f0000000-0000-4000-8000-0000000000b1', false);
select tests.authenticate_as_anon();
select is(public.get_story_guitar('11111111-1111-4111-8111-111111111111'), null,
  'turning sharing off closes the guitar');
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select results_eq(
  $$ select share_design from public.builds where id = 'f0000000-0000-4000-8000-0000000000b1' $$,
  $$ values (true) $$,
  'the switch is kept while sharing is off');
select ok(
  has_function_privilege('anon', 'public.get_story_guitar(uuid)', 'execute'),
  'anonymous visitors may call the function');

select * from finish();
rollback;
