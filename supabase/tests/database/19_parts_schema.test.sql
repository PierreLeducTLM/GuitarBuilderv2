-- The parts table's value rules (parts-inventory: Part Inputs, Part Photo Limits, Private
-- Photo Storage, Part Ownership, Persisted Part Attributes).
begin;
create extension if not exists pgtap with schema extensions;

select plan(43);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;
create function tests.authenticate_as(user_id uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
-- A part from defaults merged with p, as the signed-in user.
create function tests.part(p jsonb default '{}') returns uuid
language sql as $$
  insert into public.parts (name, category, species, length_mm, width_mm, thickness_mm,
                            pieces, wood_panel_id, notes, photos)
  select name, category, species, length_mm, width_mm, thickness_mm,
         coalesce(pieces, 1), wood_panel_id, notes, coalesce(photos, '{}')
    from jsonb_populate_record(null::public.parts,
           jsonb_build_object('name', 'Sitka top', 'category', 'top') || p)
  returning id;
$$;
-- The constraint that refuses the part, or null when it is stored (and then removed).
create function tests.refusal(p jsonb) returns text
language plpgsql as $$
declare
  refused text;
  stored uuid;
begin
  begin
    stored := tests.part(p);
  exception when check_violation or not_null_violation then
    get stacked diagnostics refused = constraint_name;
    return coalesce(nullif(refused, ''), 'not null');
  end;
  delete from public.parts where id = stored;
  return null;
end;
$$;
grant execute on all functions in schema tests to anon, authenticated;

delete from auth.users;
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');

-- A minimal part and a full one.
select is(tests.refusal('{}'), null, 'a name and a category are enough');
select is(
  tests.refusal('{"species": "spruce", "length_mm": 560, "width_mm": 215, "thickness_mm": 3.5, "pieces": 2, "notes": "AAA", "photos": ["1733500000000_k3j9x2ab.jpg", "1733500000001_aaaa1111.png", "1733500000002_bbbb2222.webp"]}'),
  null, 'a full wood part is stored');
select isnt(tests.part('{"name": "Brass nut", "category": "nut"}'), null, 'a hardware part is stored');
select results_eq(
  $$ select pieces::int, species, photos, notes from public.parts where name = 'Brass nut' $$,
  $$ values (1, null::text, '{}'::text[], null::text) $$,
  'a new part has one piece, no species, no photo and no notes');

-- Name, category and species.
select is(tests.refusal('{"name": " "}'), 'parts_name_check', 'a blank name is refused');
select is(tests.refusal('{"name": null}'), 'not null', 'a missing name is refused');
select is(tests.refusal('{"category": "body"}'), 'parts_category_check', 'an unknown category is refused');
select is(tests.refusal('{"species": "oak"}'), 'parts_species_check', 'an unknown species is refused');

-- Every category and species code.
select is(
  (select count(*)::int from unnest(array['top', 'back', 'sides', 'neck', 'fretboard', 'bridge', 'binding',
     'tuners', 'nut', 'saddle', 'pins', 'pickguard', 'rosette', 'strings', 'other']) c
    where tests.refusal(jsonb_build_object('category', c)) is null),
  15, 'the fifteen categories are accepted');
select is(
  (select count(*)::int from unnest(array['spruce', 'cedar', 'mahogany', 'rosewood', 'maple', 'koa',
     'walnut', 'ebony', 'other']) s
    where tests.refusal(jsonb_build_object('species', s)) is null),
  9, 'the nine species are accepted');

-- Ranges, at the bounds and just outside.
select is(tests.refusal('{"length_mm": 1}'), null, 'length 1 is accepted');
select is(tests.refusal('{"length_mm": 1500}'), null, 'length 1500 is accepted');
select is(tests.refusal('{"length_mm": 0.99}'), 'parts_length_mm_check', 'length under 1 is refused');
select is(tests.refusal('{"length_mm": 1500.01}'), 'parts_length_mm_check', 'length over 1500 is refused');
select is(tests.refusal('{"width_mm": 1}'), null, 'width 1 is accepted');
select is(tests.refusal('{"width_mm": 600}'), null, 'width 600 is accepted');
select is(tests.refusal('{"width_mm": 0.99}'), 'parts_width_mm_check', 'width under 1 is refused');
select is(tests.refusal('{"width_mm": 600.01}'), 'parts_width_mm_check', 'width over 600 is refused');
select is(tests.refusal('{"thickness_mm": 0.1}'), null, 'thickness 0.1 is accepted');
select is(tests.refusal('{"thickness_mm": 150}'), null, 'thickness 150 is accepted');
select is(tests.refusal('{"thickness_mm": 0.09}'), 'parts_thickness_mm_check', 'thickness under 0.1 is refused');
select is(tests.refusal('{"thickness_mm": 150.01}'), 'parts_thickness_mm_check', 'thickness over 150 is refused');
select is(tests.refusal('{"length_mm": "NaN"}'), 'parts_length_mm_check', 'NaN is refused');
select is(tests.refusal('{"width_mm": "Infinity"}'), 'parts_width_mm_check', 'infinity is refused');
select is(tests.refusal('{"thickness_mm": "-Infinity"}'), 'parts_thickness_mm_check', 'minus infinity is refused');
select is(tests.refusal('{"pieces": 2}'), null, 'two pieces are accepted');
select is(tests.refusal('{"pieces": 3}'), 'parts_pieces_check', 'three pieces are refused');
select is(tests.refusal('{"pieces": 0}'), 'parts_pieces_check', 'zero pieces are refused');
select is(tests.refusal(jsonb_build_object('notes', repeat('n', 2000))), null, 'notes of 2000 characters are accepted');
select is(tests.refusal(jsonb_build_object('notes', repeat('n', 2001))), 'parts_notes_check', 'notes of 2001 characters are refused');

-- Wood-only fields.
select is(tests.refusal('{"category": "tuners", "species": "maple"}'), 'parts_wood_fields', 'a species on tuners is refused');
select is(tests.refusal('{"category": "binding", "species": "maple"}'), null, 'a species on binding is accepted');

-- Photos.
select is(
  tests.refusal(jsonb_build_object('photos',
    (select jsonb_agg(format('17335000000%s_aaaa111%s.jpg', i, i)) from generate_series(1, 8) i))),
  null, '8 photos are accepted');
select is(
  tests.refusal(jsonb_build_object('photos',
    (select jsonb_agg(format('17335000000%s_aaaa111%s.jpg', i, i)) from generate_series(1, 9) i))),
  'parts_photos_valid', '9 photos are refused');
select is(tests.refusal('{"photos": ["1733500000000_k3j9x2ab.jpg", "1733500000000_k3j9x2ab.jpg"]}'),
  'parts_photos_valid', 'a repeated photo name is refused');
select is(tests.refusal('{"photos": ["photo.jpg"]}'), 'parts_photos_valid', 'a name outside the pattern is refused');
select is(tests.refusal('{"photos": ["1733500000000_K3J9X2AB.jpg"]}'), 'parts_photos_valid', 'capital letters are refused');
select is(tests.refusal('{"photos": ["1733500000000_k3j9x2ab.heic"]}'), 'parts_photos_valid', 'another extension is refused');
select is(tests.refusal('{"photos": ["a/1733500000000_k3j9x2ab.jpg"]}'), 'parts_photos_valid', 'a folder in the name is refused');
select is(tests.refusal('{"photos": [null]}'), 'parts_photos_valid', 'a null name is refused');

-- Timestamps.
reset role;
update public.parts set created_at = '2025-01-01T00:00:00Z', updated_at = '2025-01-01T00:00:00Z'
 where name = 'Brass nut';
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
update public.parts set thickness_mm = 5 where name = 'Brass nut';
select ok(
  (select updated_at > '2025-01-01T00:00:00Z' from public.parts where name = 'Brass nut'),
  'updated_at moves on a change');
select ok(
  (select created_at = '2025-01-01T00:00:00Z' from public.parts where name = 'Brass nut'),
  'created_at stays');

-- The bucket.
reset role;
select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'part-photos' $$,
  $$ values (false, 10485760::bigint, array['image/jpeg', 'image/png', 'image/webp']) $$,
  'the part-photos bucket is private, 10 MB, JPEG, PNG or WebP');

select * from finish();
rollback;
