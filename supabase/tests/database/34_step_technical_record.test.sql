-- The private technical record of a step (step-technical-record).
begin;
create extension if not exists pgtap with schema extensions;

select plan(39);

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
-- The caller changes step Neck of build X; returns the record afterwards.
create function tests.change(change jsonb) returns jsonb
language sql as $$
  select public.update_build_step('e0000000-0000-4000-8000-00000000000e', 'Neck', change) -> 'record';
$$;
create function tests.other(id text, name text, value text, unit text default '') returns jsonb
language sql as $$
  select jsonb_build_object('op', 'put_record_other', 'other',
    jsonb_build_object('id', id, 'name', name, 'value', value, 'unit', unit));
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- Admin A, owner B, other user C; B owns build X, which is shared and followed.
delete from auth.users;
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-00000000000a', 'admin@example.com');
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into auth.users (id, email) values ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');
insert into public.builds (id, owner_id, name, guitar_type, bobo_neck, share_enabled, share_token, sequence_state)
values ('e0000000-0000-4000-8000-00000000000e', 'b0000000-0000-4000-8000-00000000000b', 'Build X', 'steel_string', true,
        true, '11111111-0000-4000-8000-000000000001',
        '[{"key": "Neck", "completed": false, "notes": "Mahogany", "photos": [], "measurements": []},
          {"key": "Crown", "completed": true, "record": {"values": [1], "others": "x", "remarks": 5}}]');
insert into public.story_subscriptions (build_id, endpoint, p256dh, auth, locale)
values ('e0000000-0000-4000-8000-00000000000e', 'https://web.push.apple.com/one', repeat('B', 87), repeat('a', 22), 'en');

-- Recording.
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select is(tests.change('{"op": "set_record_value", "field": "thickness", "value": 2.75}'),
          '{"values": {"thickness": 2.75}, "others": [], "remarks": ""}'::jsonb, 'a number is kept as a number');
select is(tests.change('{"op": "set_record_value", "field": "glue", "value": " Hide glue "}') -> 'values',
          '{"thickness": 2.75, "glue": "Hide glue"}'::jsonb, 'a text is trimmed and the other value kept');
select is(tests.change('{"op": "set_record_value", "field": "thickness", "value": null}') -> 'values',
          '{"glue": "Hide glue"}'::jsonb, 'null removes a value');
select is(tests.change(tests.other('o1', ' Plane angle ', ' 50 ', ' ° ')) -> 'others',
          '[{"id": "o1", "name": "Plane angle", "value": "50", "unit": "°"}]'::jsonb, 'an added value is trimmed');
select is(jsonb_array_length(tests.change(tests.other('o2', 'Blade', 'A2')) -> 'others'), 2, 'added in order');
select is(tests.change(tests.other('o1', 'Plane angle', '55', '°')) -> 'others' -> 0 ->> 'value', '55',
          'an added value is replaced in place');
select is(tests.change('{"op": "remove_record_other", "id": "o2"}') -> 'others',
          '[{"id": "o1", "name": "Plane angle", "value": "55", "unit": "°"}]'::jsonb, 'an added value is removed');
select is(tests.change(jsonb_build_object('op', 'set_record_remarks', 'remarks', E'Tear-out.\nFilled.')) ->> 'remarks',
          E'Tear-out.\nFilled.', 'remarks keep their line breaks');
select is(public.update_build_step('e0000000-0000-4000-8000-00000000000e', 'Neck', '{"op": "set_notes", "notes": "Sapele"}') #>> '{record,values,glue}',
          'Hide glue', 'another change to the step keeps its record');
select is(public.update_build_step('e0000000-0000-4000-8000-00000000000e', 'Crown', '{"op": "set_record_value", "field": "radius", "value": 406}') -> 'record',
          '{"values": {"radius": 406}, "others": [], "remarks": ""}'::jsonb, 'malformed parts read as empty');
select is(public.update_build_step('e0000000-0000-4000-8000-00000000000e', 'Crown', '{"op": "set_record_value", "field": "radius", "value": null}'),
          '{"key": "Crown", "completed": true, "notes": "", "photos": [], "measurements": []}'::jsonb,
          'an emptied record is not stored');

-- Limits.
select lives_ok($$ select tests.change(jsonb_build_object('op', 'set_record_value', 'field', 'material', 'value', repeat('é', 200))) $$, '200 characters fit');
select lives_ok($$ select tests.change(jsonb_build_object('op', 'set_record_remarks', 'remarks', repeat('é', 5000))) $$, '5000 characters fit');
select tests.change(tests.other('f' || n, 'n', 'v')) from generate_series(1, 49) n;
reset role;
create temporary table before_state on commit drop as select sequence_state from public.builds;
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select throws_ok($$ select tests.change(tests.other('late', 'n', 'v')) $$, '22023', 'Too many added values', 'a 51st added value is refused');
select lives_ok($$ select tests.change(tests.other('f1', 'n', 'v')) $$, 'one of 50 can still be changed');
select throws_ok($$ select tests.change(jsonb_build_object('op', 'set_record_value', 'field', 'glue', 'value', repeat('a', 201))) $$,
                 '22023', 'Invalid value', 'a text of 201 characters is refused');
select throws_ok($$ select tests.change(jsonb_build_object('op', 'set_record_remarks', 'remarks', repeat('a', 5001))) $$,
                 '22023', 'Invalid remarks', 'remarks of 5001 characters are refused');
select throws_ok(format('select tests.change(tests.other(%L, %L, %L, %L))', 'x', n, v, u), '22023', 'Invalid added value', 'too long: ' || what)
  from (values (repeat('a', 81), '1', '', 'name'), ('a', repeat('1', 201), '', 'value'), ('a', '1', repeat('m', 21), 'unit')) as t (n, v, u, what);
select throws_ok($$ select tests.change('{"op":"set_record_value","field":"weight","value":[1]}') $$, '22023', 'Invalid value', 'a value must be a number or text');
select throws_ok($$ select tests.change('{"op":"set_record_value","field":"weight"}') $$, '22023', 'Invalid value', 'a value must be present');
select throws_ok($$ select tests.change('{"op":"set_record_value","field":"weight","value":100000.5}') $$, '22023', 'Invalid value', 'a number stays within the limits');
select throws_ok($$ select tests.change('{"op":"set_record_value","field":"glue","value":"  "}') $$, '22023', 'Invalid value', 'a text value is not blank');
select throws_ok($$ select tests.change('{"op":"set_record_value","field":"a b","value":1}') $$, '22023', 'Invalid field', 'field keys are letters and digits');
select throws_ok($$ select tests.change('{"op":"put_record_other","other":{"id":"x","name":" ","value":"1","unit":""}}') $$, '22023', 'Invalid added value', 'an added value needs a name');
select throws_ok($$ select tests.change('{"op":"put_record_other","other":{"id":"x","name":"a","value":"","unit":""}}') $$, '22023', 'Invalid added value', 'an added value needs a value');
select throws_ok($$ select tests.change('{"op":"put_record_other","other":{"id":"x","name":"a","value":"1"}}') $$, '22023', 'Invalid added value', 'an added value needs a unit text');
select throws_ok($$ select tests.change('{"op":"set_record_remarks","remarks":5}') $$, '22023', 'Invalid remarks', 'remarks are text');

-- Access: as for the rest of the step state.
select tests.authenticate_as('c0000000-0000-4000-8000-00000000000c');
select throws_ok($$ select tests.change('{"op": "set_record_remarks", "remarks": "x"}') $$, 'P0002', 'Build not found', 'another user cannot change a record');
select is((select count(*)::int from public.builds), 0, 'another user cannot read it');
select tests.authenticate_as('a0000000-0000-4000-8000-00000000000a');
select throws_ok($$ select tests.change('{"op": "set_record_remarks", "remarks": "x"}') $$, 'P0002', 'Build not found', 'an administrator cannot change a record');
select is((select sequence_state #>> '{0,record,values,glue}' from public.builds), 'Hide glue', 'an administrator can read it');
select tests.authenticate_as_anon();
select throws_ok($$ select tests.change('{"op": "set_record_remarks", "remarks": "x"}') $$, '42501', null, 'a visitor cannot change a record');
reset role;
select is((select sequence_state from public.builds), (select sequence_state from before_state), 'the refused changes left the state unchanged');

-- The story never holds a record.
select tests.authenticate_as_anon();
select is(public.get_build_story('11111111-0000-4000-8000-000000000001') -> 'steps' -> 0,
          '{"key": "Neck", "completed": false}'::jsonb, 'an incomplete step gives nothing of its record');
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select public.update_build_step('e0000000-0000-4000-8000-00000000000e', 'Neck', '{"op": "set_completed", "completed": true}');
select tests.authenticate_as_anon();
select is(public.get_build_story('11111111-0000-4000-8000-000000000001') -> 'steps' -> 0,
          '{"key": "Neck", "completed": true, "notes": "Sapele", "photos": [], "measurements": []}'::jsonb,
          'a completed step gives its notes without its record');

-- A record alone is not announced.
reset role;
delete from public.story_announcements;
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select public.update_build_step('e0000000-0000-4000-8000-00000000000e', 'BendSides', '{"op": "set_record_remarks", "remarks": "Scorched."}');
select public.update_build_step('e0000000-0000-4000-8000-00000000000e', 'BendSides', '{"op": "set_completed", "completed": true}');
reset role;
select is((select count(*)::int from public.story_announcements), 0, 'a step with only a record is not announced');
select ok(not 'BendSides' = any (public.story_step_keys((select sequence_state from public.builds), 'steel_string', true)),
          'and is not in the timeline');

select * from finish();
rollback;
