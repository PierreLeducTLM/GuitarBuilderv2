-- build-summary-cards: stored summaries, their access, and the daily AI limit.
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
-- Valid cards, with `patch` merged on top.
create function tests.cards(patch jsonb default '{}') returns jsonb
language sql as $$
  select '{"cover": {"title": "An OM", "text": "As measured."},
           "figures": [{"id": "topResonance", "figure": "197.7 Hz", "title": "The top", "text": "It rings.", "box": "", "drawing": {"type": "readouts"}}],
           "closing": {"title": "Done", "text": "Play it."}}'::jsonb || patch;
$$;
create function tests.figure(patch jsonb) returns jsonb
language sql as $$
  select tests.cards(jsonb_build_object('figures', jsonb_build_array(tests.cards() #> '{figures,0}' || patch)));
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- Admin A, owner B with build X (shared) and build Z, other user C with build Y.
delete from auth.users;
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-00000000000a', 'admin@example.com');
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into auth.users (id, email) values ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');
insert into public.builds (id, owner_id, name, guitar_type, bobo_neck, share_enabled, share_token)
values ('e0000000-0000-4000-8000-00000000000e', 'b0000000-0000-4000-8000-00000000000b', 'Build X', 'steel_string', true, true, '11111111-0000-4000-8000-000000000001'),
       ('e0000000-0000-4000-8000-00000000000f', 'b0000000-0000-4000-8000-00000000000b', 'Build Z', 'steel_string', true, false, null),
       ('d0000000-0000-4000-8000-00000000000d', 'c0000000-0000-4000-8000-00000000000c', 'Build Y', 'steel_string', true, false, null);

-- The check of the cards.
select ok(public.summary_cards_are_valid(tests.cards()), 'valid cards');
select ok(not public.summary_cards_are_valid(tests.cards() - part), part || ' is required')
  from unnest(array['cover', 'figures', 'closing']) as part;
select ok(not public.summary_cards_are_valid('[]'), 'not a list');
select ok(not public.summary_cards_are_valid(tests.cards('{"figures": []}')), 'at least one figure card');
select ok(not public.summary_cards_are_valid(tests.cards(jsonb_build_object('figures',
  (select jsonb_agg(tests.cards() #> '{figures,0}') from generate_series(1, 8))))), 'at most seven figure cards');
select ok(public.summary_cards_are_valid(tests.cards(jsonb_build_object('figures',
  (select jsonb_agg(tests.cards() #> '{figures,0}') from generate_series(1, 7))))), 'seven are fine');
select ok(public.summary_cards_are_valid(tests.figure(jsonb_build_object(f, repeat('é', n))))
          and not public.summary_cards_are_valid(tests.figure(jsonb_build_object(f, repeat('é', n + 1))))
          and not public.summary_cards_are_valid(tests.figure(jsonb_build_object(f, 5))), f || ' is a text of at most ' || n)
  from (values ('figure', 24), ('title', 60), ('text', 220), ('box', 160)) as limits(f, n);
select ok(not public.summary_cards_are_valid(tests.cards(jsonb_build_object('cover', jsonb_build_object('title', repeat('a', 61), 'text', '')))), 'cover title');
select ok(not public.summary_cards_are_valid(tests.cards(jsonb_build_object('closing', jsonb_build_object('title', '', 'text', repeat('a', 221))))), 'closing text');
select ok(not public.summary_cards_are_valid(tests.figure('{"drawing": "x"}')), 'a drawing is an object');
select ok(not public.summary_cards_are_valid(tests.figure(jsonb_build_object('drawing', jsonb_build_object('x', repeat('a', 200000))))), 'bounded size');

-- The owner.
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select lives_ok($$ insert into public.build_summaries (build_id, locale, post, cards)
  values ('e0000000-0000-4000-8000-00000000000e', 'en', 'Secret post', tests.cards()) $$, 'the owner writes a summary');
select is((select owner_id from public.build_summaries), 'b0000000-0000-4000-8000-00000000000b'::uuid, 'owned by the writer');
select lives_ok($$ insert into public.build_summaries (build_id, locale, post, cards)
  values ('e0000000-0000-4000-8000-00000000000e', 'fr', 'Secret post', tests.cards())
  on conflict (build_id) do update set locale = excluded.locale, post = excluded.post, cards = excluded.cards $$, 'writing again replaces it');
select is((select count(*)::int from public.build_summaries where locale = 'fr'), 1, 'one summary per build');
select throws_ok($$ update public.build_summaries set cards = '{}' $$, '23514', null, 'malformed cards are refused');
select throws_ok($$ update public.build_summaries set post = repeat('a', 1501) $$, '23514', null, 'a long post is refused');
select throws_ok($$ update public.build_summaries set workshop = repeat('a', 41) $$, '23514', null, 'a long workshop name is refused');
select throws_ok($$ update public.build_summaries set owner_id = 'c0000000-0000-4000-8000-00000000000c' $$, '42501', null, 'the owner cannot be changed');
select throws_ok($$ insert into public.build_summaries (build_id, locale, post, cards)
  values ('d0000000-0000-4000-8000-00000000000d', 'en', '', tests.cards()) $$, '42501', null, 'not on another user''s build');
select throws_ok($$ update public.build_summaries set build_id = 'd0000000-0000-4000-8000-00000000000d' $$, '42501', null, 'nor moved to one');

-- The others.
select tests.authenticate_as('c0000000-0000-4000-8000-00000000000c');
select is_empty($$ select 1 from public.build_summaries $$, 'another user reads nothing');
select is_empty($$ update public.build_summaries set post = 'x' returning 1 $$, 'and changes nothing');
select tests.authenticate_as('a0000000-0000-4000-8000-00000000000a');
select is((select count(*)::int from public.build_summaries), 1, 'an administrator reads');
select is_empty($$ update public.build_summaries set post = 'x' returning 1 $$, 'but changes nothing');
select is_empty($$ delete from public.build_summaries returning 1 $$, 'and deletes nothing');
select tests.authenticate_as_anon();
select throws_ok($$ select 1 from public.build_summaries $$, '42501', null, 'an anonymous visitor is refused');
select ok(public.get_build_story('11111111-0000-4000-8000-000000000001')::text not like '%Secret post%', 'the story has no part of it');

-- The daily limit.
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select throws_ok($$ select public.claim_ai_request('d0000000-0000-4000-8000-00000000000d') $$, '42501', null, 'not for another user''s build');
select is((select array_agg(public.claim_ai_request(case when n % 2 = 0 then 'e0000000-0000-4000-8000-00000000000e' else 'e0000000-0000-4000-8000-00000000000f' end::uuid) order by n)
  from generate_series(1, 21) n), array_fill(true, array[20]) || false, '20 requests pass, over all builds, and the next is refused');
select throws_ok($$ select 1 from public.ai_requests $$, '42501', null, 'the count cannot be read');
reset role;
update public.ai_requests set day = day - 1;
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select ok(public.claim_ai_request('e0000000-0000-4000-8000-00000000000e'), 'the next day passes');
select tests.authenticate_as_anon();
select throws_ok($$ select public.claim_ai_request('e0000000-0000-4000-8000-00000000000e') $$, '42501', null, 'not for an anonymous visitor');

-- Deletion with the build.
reset role;
delete from public.builds where id = 'e0000000-0000-4000-8000-00000000000e';
select is_empty($$ select 1 from public.build_summaries $$, 'deleted with its build');

select * from finish();
rollback;
