-- Push subscriptions to shared stories and what is announced to them (build-story-sharing:
-- Story Update Subscriptions, Story Update Notifications).
begin;
create extension if not exists pgtap with schema extensions;

select plan(33);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.authenticate_as(user_id uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
create function tests.act_as(role_name text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', role_name)::text, true);
  perform set_config('role', role_name, true);
end;
$$;
-- Subscribes browser `n` with valid keys.
create function tests.subscribe(token uuid, endpoint text, locale text default 'en') returns boolean
language sql as $$
  select public.subscribe_to_story(token, endpoint, repeat('B', 87), repeat('a', 22), locale);
$$;
-- The owner changes a step.
create function tests.change(step text, change jsonb) returns void
language plpgsql as $$
begin
  perform tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
  perform public.update_build_step('10000000-0000-4000-8000-000000000001', step, change);
  reset role;
end;
$$;
create function tests.due() returns integer
language sql as $$ select count(*)::int from public.story_announcements $$;

-- User A is an administrator; user B owns a shared build (S) and one never shared (U).
delete from auth.users;
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-00000000000a', 'admin@example.com');
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into public.builds (id, owner_id, name, guitar_type, bobo_neck, share_enabled, share_token, sequence_state)
values ('10000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-00000000000b', 'Shared',
        'steel_string', true, true, '11111111-0000-4000-8000-000000000001',
        '[{"key":"TrussRod","completed":true,"notes":"Rod bent.","photos":[],"measurements":[]}]'),
       ('20000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-00000000000b', 'Leftover',
        'classical', true, false, '22222222-0000-4000-8000-000000000002', '[]');

-- Without a subscriber nothing becomes due.
select tests.change('TopPanel', '{"op": "set_notes", "notes": "Joined."}');
select tests.change('TopPanel', '{"op": "set_completed", "completed": true}');
select is(tests.due(), 0, 'a new step of a story nobody follows is not announced');

-- Subscribing.
select tests.act_as('anon');
select ok(tests.subscribe('11111111-0000-4000-8000-000000000001', 'https://fcm.googleapis.com/fcm/send/one'),
          'an anonymous visitor with the token subscribes');
select ok(tests.subscribe('11111111-0000-4000-8000-000000000001', 'https://fcm.googleapis.com/fcm/send/one', 'fr'),
          'subscribing again succeeds');
select ok(tests.subscribe('11111111-0000-4000-8000-000000000001', 'https://web.push.apple.com/two'), 'Safari');
select ok(tests.subscribe('11111111-0000-4000-8000-000000000001', 'https://updates.push.services.mozilla.com/wpush/v2/x'), 'Firefox');
select ok(tests.subscribe('11111111-0000-4000-8000-000000000001', 'https://wns2-by3p.notify.windows.com/w/?token=x%3d'), 'Edge');
select ok(not tests.subscribe('99999999-0000-4000-8000-000000000009', 'https://web.push.apple.com/x'),
          'an unknown token subscribes nothing');
select ok(not tests.subscribe('22222222-0000-4000-8000-000000000002', 'https://web.push.apple.com/x'),
          'the leftover token of an unshared build subscribes nothing');
select throws_ok(format('select tests.subscribe(%L, %L)', '11111111-0000-4000-8000-000000000001', url),
                 '23514', null, 'refused address: ' || url)
  from unnest(array[
    'http://fcm.googleapis.com/x', 'https://example.com/x', 'https://127.0.0.1/x',
    'https://fcm.googleapis.com.example.com/x', 'https://fcm.googleapis.com@example.com/x',
    'https://evilpush.apple.com/x', 'https://fcm.googleapis.com:8443/x']) as url;
select throws_ok($$ select tests.subscribe('11111111-0000-4000-8000-000000000001', 'https://web.push.apple.com/x', 'de') $$,
                 '23514', null, 'a language the app does not have is refused');

-- Nobody reads subscriptions or takes announcements through the API.
select throws_ok('select * from public.story_subscriptions', '42501', null, 'visitors cannot read subscriptions');
select throws_ok($$ select * from public.claim_story_announcement('10000000-0000-4000-8000-000000000001') $$,
                 '42501', null, 'visitors cannot take an announcement');
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select throws_ok('select * from public.story_subscriptions', '42501', null, 'the owner cannot read subscriptions');
select throws_ok($$ select * from public.claim_story_announcement('10000000-0000-4000-8000-000000000001') $$,
                 '42501', null, 'the owner cannot take an announcement');
select tests.authenticate_as('a0000000-0000-4000-8000-00000000000a');
select throws_ok('select * from public.story_subscriptions', '42501', null, 'an administrator cannot read subscriptions');
reset role;
select is((select count(*)::int from public.story_subscriptions), 4, 'one row per browser');
select is((select locale from public.story_subscriptions where endpoint like '%/one'), 'fr',
          'subscribing again updates the language');

-- What is announced.
select tests.change('TrussRod', '{"op": "set_notes", "notes": "Rod bent and glued."}');
select tests.change('MakeTrussNut', '{"op": "set_completed", "completed": true}');
select tests.change('MakeTrussNut', '{"op": "set_notes", "notes": "  "}');
select tests.change('DrillStringHoles', '{"op": "set_notes", "notes": "Classical only."}');
select tests.change('DrillStringHoles', '{"op": "set_completed", "completed": true}');
select is(tests.due(), 0, 'edits, undocumented steps and hidden steps are not announced');
select tests.change('MakeTrussNut', '{"op": "set_notes", "notes": "Nut made."}');
select is(tests.due(), 1, 'a new timeline step is due');

select tests.act_as('service_role');
select is((select count(*)::int from public.claim_story_announcement('10000000-0000-4000-8000-000000000001')
            where build_name = 'Shared'), 4, 'the server gets every browser and the build''s name');
select is((select count(*)::int from public.claim_story_announcement('10000000-0000-4000-8000-000000000001')),
          0, 'an announcement is taken once');
select lives_ok($$ delete from public.story_subscriptions where endpoint like '%/two' $$,
                'the server removes an expired subscription');

-- Unsubscribing.
select tests.act_as('anon');
select public.unsubscribe_from_story('99999999-0000-4000-8000-000000000009', 'https://fcm.googleapis.com/fcm/send/one');
reset role;
select is((select count(*)::int from public.story_subscriptions), 3, 'unsubscribing needs the story''s token');
select tests.act_as('anon');
select public.unsubscribe_from_story('11111111-0000-4000-8000-000000000001', 'https://fcm.googleapis.com/fcm/send/one');
reset role;
select is((select count(*)::int from public.story_subscriptions), 2, 'a visitor ends their subscription');

-- The limit.
insert into public.story_subscriptions (build_id, endpoint, p256dh, auth, locale)
select '10000000-0000-4000-8000-000000000001', 'https://web.push.apple.com/fill' || n, repeat('B', 87), repeat('a', 22), 'en'
  from generate_series(1, 198) n;
select tests.act_as('anon');
select ok(not tests.subscribe('11111111-0000-4000-8000-000000000001', 'https://web.push.apple.com/late'),
          'a 201st browser is refused');
select ok(tests.subscribe('11111111-0000-4000-8000-000000000001', 'https://web.push.apple.com/fill1'),
          'a browser already subscribed can renew');
reset role;

-- Turning sharing off forgets everyone.
select tests.change('BottomPanel', '{"op": "set_notes", "notes": "Joined."}');
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select public.set_build_sharing('10000000-0000-4000-8000-000000000001', false);
select public.set_build_sharing('10000000-0000-4000-8000-000000000001', true);
reset role;
select is((select count(*)::int from public.story_subscriptions) + tests.due(), 0,
          'turning sharing off and on again leaves no subscription');

select * from finish();
rollback;
