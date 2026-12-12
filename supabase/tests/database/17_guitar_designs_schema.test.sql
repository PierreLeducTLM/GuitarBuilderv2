-- The guitar design table: columns, value ranges, rules between fields, the curve,
-- timestamps and protected columns (guitar-design: Persisted Design Attributes and the
-- Body, Soundhole, Neck, Bridge and Headstock Inputs).
begin;
create extension if not exists pgtap with schema extensions;

select plan(143);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.authenticate_as(user_id uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
-- A steel-string Orchestra design at its defaults, with `p` merged over it.
create function tests.design_row(p jsonb default '{}') returns jsonb
language sql as $$
  select jsonb_build_object(
    'name', 'OM #1', 'guitar_type', 'steel_string', 'body_shape', 'orchestra',
    'curve', '{"shoulder": [0.78, 0.62], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}'::jsonb,
    'body_length_mm', 492, 'upper_bout_width_mm', 286, 'waist_width_mm', 238, 'lower_bout_width_mm', 381,
    'upper_bout_position_mm', 95, 'waist_position_mm', 188, 'lower_bout_position_mm', 352,
    'soundhole_diameter_mm', 100, 'soundhole_position_mm', 146,
    'scale_length_mm', 645.2, 'body_join_fret', 14, 'fret_count', 20, 'nut_width_mm', 44.5,
    'fretboard_width_12_mm', 57, 'comp_treble_mm', 2.0, 'comp_bass_mm', 4.5, 'saddle_spacing_mm', 57,
    'headstock_length_mm', 175, 'headstock_width_mm', 76,
    'depth_neck_mm', 92, 'depth_tail_mm', 105) || p
$$;
create function tests.design(p jsonb default '{}') returns uuid
language sql as $$
  insert into public.guitar_designs (name, guitar_type, body_shape, curve,
    body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
    upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
    soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
    nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
    headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm)
  select name, guitar_type, body_shape, curve,
    body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
    upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
    soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
    nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
    headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm
    from jsonb_populate_record(null::public.guitar_designs, tests.design_row(p))
  returning id;
$$;
-- The constraint that refuses the design, or null when it is stored (and then removed).
create function tests.refusal(p jsonb) returns text
language plpgsql as $$
declare
  refused text;
  stored uuid;
begin
  begin
    stored := tests.design(p);
  exception when check_violation then
    get stacked diagnostics refused = constraint_name;
    return refused;
  end;
  delete from public.guitar_designs where id = stored;
  return null;
end;
$$;
grant execute on all functions in schema tests to anon, authenticated;

delete from auth.users;
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-00000000000a', 'admin@example.com');
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');

-- Columns.
select has_table('public', 'guitar_designs', 'guitar designs have a table');
select col_type_is('public', 'guitar_designs', 'body_length_mm', 'double precision', 'lengths are double precision');
select col_type_is('public', 'guitar_designs', 'fret_count', 'smallint', 'the fret count is a smallint');
select col_type_is('public', 'guitar_designs', 'curve', 'jsonb', 'the curve is jsonb');
select col_type_is('public', 'guitar_designs', 'depth_neck_mm', 'double precision', 'the depth at the neck end is double precision');
select col_not_null('public', 'guitar_designs', 'depth_tail_mm', 'the depth at the tail is required');
select has_index('public', 'guitar_designs', 'guitar_designs_owner_updated_idx', 'the library is served by an index');
select has_trigger('public', 'guitar_designs', 'guitar_designs_set_updated_at', 'updates move updated_at');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.guitar_designs'::regclass),
  'row-level security is on'
);
select ok(
  (select p.provolatile = 'i' and p.proconfig @> array['search_path=""']
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'design_curve_is_valid'),
  'the curve check is immutable with an empty search path'
);

-- Stored attributes after creation.
select lives_ok($$ select tests.design() $$, 'the Orchestra and steel-string defaults are stored');
select results_eq(
  $$ select owner_id::text, guitar_type, body_shape, curve -> 'tail', created_at = updated_at
       from public.guitar_designs where name = 'OM #1' $$,
  $$ values ('b0000000-0000-4000-8000-00000000000b', 'steel_string', 'orchestra', '[0.64, 0.72]'::jsonb, true) $$,
  'the creator owns it, with its type, shape, curve and equal timestamps'
);

-- Name, guitar type and shape.
select is(tests.refusal('{"name": "   "}'), 'guitar_designs_name_check', 'a blank name is refused');
select is(tests.refusal('{"name": "OM #1"}'), null, 'names need not be unique');
select is(tests.refusal('{"name": "Bass", "guitar_type": "bass"}'), 'guitar_designs_guitar_type_check', 'an unknown guitar type is refused');
select is(tests.refusal('{"name": "Jumbo", "body_shape": "jumbo"}'), 'guitar_designs_body_shape_check', 'an unknown body shape is refused');

-- Every range at its bounds and just outside them. `fit` holds values that keep the
-- rules between fields satisfied at that bound. The position ranges are the widest the
-- rules allow, so just outside them a rule may refuse the value first.
select ok(case when r.expected is null then x.refused is null
                else x.refused = any (string_to_array(r.expected, ' or ')) end,
          format('%s = %s: %s', r.col, r.bound, coalesce(r.expected, 'accepted')))
  from (values
    ('body_length_mm', 300, '{"upper_bout_position_mm": 60, "waist_position_mm": 120, "lower_bout_position_mm": 200, "soundhole_position_mm": 100}'::jsonb, null),
    ('body_length_mm', 299.9, '{"upper_bout_position_mm": 60, "waist_position_mm": 120, "lower_bout_position_mm": 200, "soundhole_position_mm": 100}', 'guitar_designs_body_length_mm_check'),
    ('body_length_mm', 600, '{}', null),
    ('body_length_mm', 600.1, '{}', 'guitar_designs_body_length_mm_check'),
    ('upper_bout_width_mm', 180, '{"waist_width_mm": 170}', null),
    ('upper_bout_width_mm', 179.9, '{"waist_width_mm": 170}', 'guitar_designs_upper_bout_width_mm_check'),
    ('upper_bout_width_mm', 360, '{}', null),
    ('upper_bout_width_mm', 360.1, '{}', 'guitar_designs_upper_bout_width_mm_check'),
    ('waist_width_mm', 150, '{}', null),
    ('waist_width_mm', 149.9, '{}', 'guitar_designs_waist_width_mm_check'),
    ('waist_width_mm', 320, '{"upper_bout_width_mm": 330, "lower_bout_width_mm": 400}', null),
    ('waist_width_mm', 320.1, '{"upper_bout_width_mm": 330, "lower_bout_width_mm": 400}', 'guitar_designs_waist_width_mm_check'),
    ('lower_bout_width_mm', 250, '{}', null),
    ('lower_bout_width_mm', 249.9, '{}', 'guitar_designs_lower_bout_width_mm_check'),
    ('lower_bout_width_mm', 460, '{}', null),
    ('lower_bout_width_mm', 460.1, '{}', 'guitar_designs_lower_bout_width_mm_check'),
    ('upper_bout_position_mm', 20, '{}', null),
    ('upper_bout_position_mm', 19.9, '{}', 'guitar_designs_upper_bout_position_mm_check or guitar_designs_positions_in_order'),
    ('upper_bout_position_mm', 540, '{"body_length_mm": 600, "waist_position_mm": 560, "lower_bout_position_mm": 580}', null),
    ('upper_bout_position_mm', 540.1, '{"body_length_mm": 600, "waist_position_mm": 560, "lower_bout_position_mm": 580}', 'guitar_designs_upper_bout_position_mm_check or guitar_designs_positions_in_order'),
    ('waist_position_mm', 40, '{"upper_bout_position_mm": 20}', null),
    ('waist_position_mm', 39.9, '{"upper_bout_position_mm": 20}', 'guitar_designs_waist_position_mm_check or guitar_designs_positions_in_order'),
    ('waist_position_mm', 560, '{"body_length_mm": 600, "lower_bout_position_mm": 580}', null),
    ('waist_position_mm', 560.1, '{"body_length_mm": 600, "lower_bout_position_mm": 580}', 'guitar_designs_waist_position_mm_check or guitar_designs_positions_in_order'),
    ('lower_bout_position_mm', 60, '{"upper_bout_position_mm": 20, "waist_position_mm": 40}', null),
    ('lower_bout_position_mm', 59.9, '{"upper_bout_position_mm": 20, "waist_position_mm": 40}', 'guitar_designs_lower_bout_position_mm_check'),
    ('lower_bout_position_mm', 580, '{"body_length_mm": 600}', null),
    ('lower_bout_position_mm', 580.1, '{"body_length_mm": 600}', 'guitar_designs_lower_bout_position_mm_check'),
    ('soundhole_diameter_mm', 50, '{}', null),
    ('soundhole_diameter_mm', 49.9, '{}', 'guitar_designs_soundhole_diameter_mm_check'),
    ('soundhole_diameter_mm', 130, '{}', null),
    ('soundhole_diameter_mm', 130.1, '{}', 'guitar_designs_soundhole_diameter_mm_check'),
    -- The centre's bounds are the widest the soundhole rule allows; the rule refuses them.
    ('soundhole_position_mm', 25, '{"soundhole_diameter_mm": 50}', 'guitar_designs_soundhole_on_body'),
    ('soundhole_position_mm', 24.9, '{"soundhole_diameter_mm": 50}', 'guitar_designs_soundhole_position_mm_check or guitar_designs_soundhole_on_body'),
    ('soundhole_position_mm', 575, '{"soundhole_diameter_mm": 50, "body_length_mm": 600}', 'guitar_designs_soundhole_on_body'),
    ('soundhole_position_mm', 575.1, '{"soundhole_diameter_mm": 50, "body_length_mm": 600}', 'guitar_designs_soundhole_position_mm_check or guitar_designs_soundhole_on_body'),
    ('scale_length_mm', 500, '{}', null),
    ('scale_length_mm', 499.9, '{}', 'guitar_designs_scale_length_mm_check'),
    ('scale_length_mm', 700, '{}', null),
    ('scale_length_mm', 700.1, '{}', 'guitar_designs_scale_length_mm_check'),
    ('body_join_fret', 12, '{}', null),
    ('body_join_fret', 11, '{}', 'guitar_designs_body_join_fret_check'),
    ('body_join_fret', 14, '{}', null),
    ('body_join_fret', 15, '{}', 'guitar_designs_body_join_fret_check'),
    ('fret_count', 17, '{}', null),
    ('fret_count', 16, '{}', 'guitar_designs_fret_count_check'),
    ('fret_count', 24, '{}', null),
    ('fret_count', 25, '{}', 'guitar_designs_fret_count_check'),
    ('nut_width_mm', 38, '{}', null),
    ('nut_width_mm', 37.9, '{}', 'guitar_designs_nut_width_mm_check'),
    ('nut_width_mm', 60, '{"fretboard_width_12_mm": 60}', null),
    ('nut_width_mm', 60.1, '{"fretboard_width_12_mm": 61}', 'guitar_designs_nut_width_mm_check'),
    ('fretboard_width_12_mm', 45, '{}', null),
    ('fretboard_width_12_mm', 44.9, '{"nut_width_mm": 40}', 'guitar_designs_fretboard_width_12_mm_check'),
    ('fretboard_width_12_mm', 75, '{}', null),
    ('fretboard_width_12_mm', 75.1, '{}', 'guitar_designs_fretboard_width_12_mm_check'),
    ('comp_treble_mm', 0, '{}', null),
    ('comp_treble_mm', -0.1, '{}', 'guitar_designs_comp_treble_mm_check'),
    ('comp_treble_mm', 10, '{}', null),
    ('comp_treble_mm', 10.1, '{}', 'guitar_designs_comp_treble_mm_check'),
    ('comp_bass_mm', 0, '{}', null),
    ('comp_bass_mm', -0.1, '{}', 'guitar_designs_comp_bass_mm_check'),
    ('comp_bass_mm', 10, '{}', null),
    ('comp_bass_mm', 10.1, '{}', 'guitar_designs_comp_bass_mm_check'),
    ('saddle_spacing_mm', 45, '{}', null),
    ('saddle_spacing_mm', 44.9, '{}', 'guitar_designs_saddle_spacing_mm_check'),
    ('saddle_spacing_mm', 70, '{}', null),
    ('saddle_spacing_mm', 70.1, '{}', 'guitar_designs_saddle_spacing_mm_check'),
    ('headstock_length_mm', 120, '{}', null),
    ('headstock_length_mm', 119.9, '{}', 'guitar_designs_headstock_length_mm_check'),
    ('headstock_length_mm', 250, '{}', null),
    ('headstock_length_mm', 250.1, '{}', 'guitar_designs_headstock_length_mm_check'),
    ('headstock_width_mm', 55, '{}', null),
    ('headstock_width_mm', 54.9, '{}', 'guitar_designs_headstock_width_mm_check'),
    ('headstock_width_mm', 110, '{}', null),
    ('headstock_width_mm', 110.1, '{}', 'guitar_designs_headstock_width_mm_check'),
    ('depth_neck_mm', 60, '{"depth_tail_mm": 70}', null),
    ('depth_neck_mm', 59.9, '{"depth_tail_mm": 70}', 'guitar_designs_depth_neck_mm_check'),
    ('depth_neck_mm', 130, '{"depth_tail_mm": 130}', null),
    ('depth_neck_mm', 130.1, '{"depth_tail_mm": 140}', 'guitar_designs_depth_neck_mm_check'),
    ('depth_tail_mm', 70, '{"depth_neck_mm": 60}', null),
    ('depth_tail_mm', 69.9, '{"depth_neck_mm": 60}', 'guitar_designs_depth_tail_mm_check'),
    ('depth_tail_mm', 140, '{}', null),
    ('depth_tail_mm', 140.1, '{}', 'guitar_designs_depth_tail_mm_check')
  ) as r (col, bound, fit, expected)
  cross join lateral (
    select tests.refusal(jsonb_build_object('name', 'r') || r.fit || jsonb_build_object(r.col, r.bound)) as refused
  ) as x;

-- NaN, infinity and a fractional fret count.
select is(tests.refusal('{"name": "NaN", "body_length_mm": "NaN"}'), 'guitar_designs_body_length_mm_check', 'NaN is refused');
select is(tests.refusal('{"name": "Inf", "scale_length_mm": "Infinity"}'), 'guitar_designs_scale_length_mm_check', 'infinity is refused');
select is(tests.refusal('{"name": "-Inf", "comp_bass_mm": "-Infinity"}'), 'guitar_designs_comp_bass_mm_check', 'minus infinity is refused');
select is(tests.refusal('{"name": "NaN depth", "depth_tail_mm": "NaN"}'), 'guitar_designs_depth_tail_mm_check', 'a NaN depth is refused');
select is(tests.refusal('{"name": "Low neck", "depth_neck_mm": 50}'), 'guitar_designs_depth_neck_mm_check', 'a depth at the neck end of 50 is refused');
select is(tests.refusal('{"name": "Deep tail", "depth_tail_mm": 150}'), 'guitar_designs_depth_tail_mm_check', 'a depth at the tail of 150 is refused');
select throws_ok($$ select tests.design('{"name": "Half", "fret_count": 19.5}') $$, '22P02', null, 'a fractional fret count is refused');
select is(tests.refusal('{"name": "Thirty", "fret_count": 30}'), 'guitar_designs_fret_count_check', 'a fret count of 30 is refused');

-- Rules between fields.
select is(tests.refusal('{"name": "w", "waist_width_mm": 286}'), 'guitar_designs_waist_narrower', 'a waist as wide as the upper bout is refused');
select is(tests.refusal('{"name": "w", "waist_width_mm": 260, "lower_bout_width_mm": 260}'), 'guitar_designs_waist_narrower', 'a waist as wide as the lower bout is refused');
select is(tests.refusal('{"name": "w", "waist_width_mm": 285.9}'), null, 'a waist just narrower than both bouts is accepted');
select is(tests.refusal('{"name": "p", "waist_position_mm": 114.9}'), 'guitar_designs_positions_in_order', 'a waist under 20 mm after the upper bout is refused');
select is(tests.refusal('{"name": "p", "waist_position_mm": 115}'), null, 'a waist 20 mm after the upper bout is accepted');
select is(tests.refusal('{"name": "p", "lower_bout_position_mm": 207.9}'), 'guitar_designs_positions_in_order', 'a lower bout under 20 mm after the waist is refused');
select is(tests.refusal('{"name": "p", "lower_bout_position_mm": 472.1}'), 'guitar_designs_positions_in_order', 'a lower bout under 20 mm from the tail is refused');
select is(tests.refusal('{"name": "p", "lower_bout_position_mm": 472}'), null, 'a lower bout 20 mm from the tail is accepted');
select is(tests.refusal('{"name": "p", "upper_bout_position_mm": 200, "waist_position_mm": 150}'), 'guitar_designs_positions_in_order', 'positions out of order are refused');
select is(tests.refusal('{"name": "s", "soundhole_position_mm": 40}'), 'guitar_designs_soundhole_on_body', 'a soundhole off the neck end is refused');
select is(tests.refusal('{"name": "s", "soundhole_position_mm": 50}'), 'guitar_designs_soundhole_on_body', 'a soundhole touching the neck end is refused');
select is(tests.refusal('{"name": "s", "soundhole_position_mm": 442}'), 'guitar_designs_soundhole_on_body', 'a soundhole touching the tail is refused');
select is(tests.refusal('{"name": "f", "nut_width_mm": 52, "fretboard_width_12_mm": 50}'), 'guitar_designs_fretboard_at_least_nut', 'a fretboard narrower than the nut is refused');
select is(tests.refusal('{"name": "f", "nut_width_mm": 52, "fretboard_width_12_mm": 52}'), null, 'a fretboard as wide as the nut is accepted');
select is(tests.refusal('{"name": "h", "nut_width_mm": 58, "fretboard_width_12_mm": 60, "headstock_width_mm": 56}'), 'guitar_designs_headstock_at_least_nut', 'a headstock narrower than the nut is refused');
select is(tests.refusal('{"name": "h", "nut_width_mm": 58, "fretboard_width_12_mm": 60, "headstock_width_mm": 58}'), null, 'a headstock as wide as the nut is accepted');
select is(tests.refusal('{"name": "d", "depth_neck_mm": 100, "depth_tail_mm": 95}'), 'guitar_designs_tail_at_least_neck', 'a tail shallower than the neck end is refused');
select is(tests.refusal('{"name": "d", "depth_neck_mm": 100, "depth_tail_mm": 99.9}'), 'guitar_designs_tail_at_least_neck', 'a tail 0.1 mm shallower than the neck end is refused');
select is(tests.refusal('{"name": "d", "depth_neck_mm": 100, "depth_tail_mm": 100}'), null, 'a tail as deep as the neck end is accepted');
select ok(
  exists (select 1 from pg_constraint where conname = 'guitar_designs_fret_count_above_join'),
  'the fret count must be above the body join fret'
);

-- The curve.
select is(tests.refusal('{"name": "c", "curve": {"shoulder": [0.05, 0.95], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}}'), null, 'curve constants at 0.05 and 0.95 are accepted');
select is(tests.refusal('{"name": "c", "curve": {"shoulder": [0.049, 0.6], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}}'), 'guitar_designs_curve_check', 'a curve constant under 0.05 is refused');
select is(tests.refusal('{"name": "c", "curve": {"shoulder": [0.78, 0.62], "upperWaist": [0.55, 0.951], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}}'), 'guitar_designs_curve_check', 'a curve constant over 0.95 is refused');
select is(tests.refusal('{"name": "c", "curve": {"shoulder": [0.78, 0.62], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6]}}'), 'guitar_designs_curve_check', 'a missing span is refused');
select is(tests.refusal('{"name": "c", "curve": {"shoulder": [0.78, 0.62], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72], "neck": [0.5, 0.5]}}'), 'guitar_designs_curve_check', 'an extra span is refused');
select is(tests.refusal('{"name": "c", "curve": {"shoulder": [0.78], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}}'), 'guitar_designs_curve_check', 'a span with one constant is refused');
select is(tests.refusal('{"name": "c", "curve": {"shoulder": [0.78, 0.62, 0.5], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}}'), 'guitar_designs_curve_check', 'a span with three constants is refused');
select is(tests.refusal('{"name": "c", "curve": {"shoulder": ["0.78", 0.62], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}}'), 'guitar_designs_curve_check', 'a constant that is not a number is refused');
select is(tests.refusal('{"name": "c", "curve": {"shoulder": 0.78, "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}}'), 'guitar_designs_curve_check', 'a span that is not a list is refused');
select is(tests.refusal('{"name": "c", "curve": [[0.78, 0.62], [0.55, 0.45], [0.46, 0.6], [0.64, 0.72]]}'), 'guitar_designs_curve_check', 'a curve that is not an object is refused');

-- Timestamps and protected columns.
reset role;
update public.guitar_designs set created_at = '2025-01-01T00:00:00Z', updated_at = '2025-01-01T00:00:00Z'
 where name = 'OM #1';
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
update public.guitar_designs set waist_width_mm = 230 where name = 'OM #1';
select results_eq(
  $$ select bool_and(updated_at > '2025-01-01T00:00:00Z'), bool_and(created_at = '2025-01-01T00:00:00Z')
       from public.guitar_designs where name = 'OM #1' $$,
  $$ values (true, true) $$,
  'an update moves updated_at and keeps created_at'
);
select throws_ok(
  $$ update public.guitar_designs set guitar_type = 'classical' where name = 'OM #1' $$,
  '42501', null, 'the guitar type cannot be changed'
);
select throws_ok(
  $$ update public.guitar_designs set owner_id = 'a0000000-0000-4000-8000-00000000000a' where name = 'OM #1' $$,
  '42501', null, 'the owner cannot be changed'
);
select throws_ok(
  $$ update public.guitar_designs set updated_at = now() where name = 'OM #1' $$,
  '42501', null, 'the timestamps cannot be written'
);
select throws_ok(
  $$ update public.guitar_designs set body_length_mm = 250 where name = 'OM #1' $$,
  '23514', null, 'an update breaking a range is refused'
);

select * from finish();
rollback;
