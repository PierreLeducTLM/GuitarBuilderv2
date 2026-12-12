-- Who can see and change parts and their photos (parts-inventory: Parts Library Access,
-- Part Ownership, Wood Panel Link, Private Photo Storage, Delete Part).
--
-- The Storage API writes storage.objects as the caller's role, so the statements on
-- storage.objects below are what an upload, a list, a signed read and a delete do.
begin;
create extension if not exists pgtap with schema extensions;

select plan(31);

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
grant execute on all functions in schema tests to anon, authenticated;

-- Admin A (first account), owner B, user C; a wood panel for B and one for C; a part of B.
delete from auth.users;
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-00000000000a', 'admin@example.com');
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into auth.users (id, email) values ('c0000000-0000-4000-8000-00000000000c', 'c@example.com');
insert into public.wood_panels (id, owner_id, name, sample_length_mm, sample_width_mm, sample_thickness_mm,
    sample_mass_g, freq_longitudinal_hz, freq_cross_grain_hz, freq_diagonal_hz, plate_length_mm, plate_width_mm)
values
  ('d0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'Sitka #4',
   605, 238, 4, 228, 61.6, 105, 38.2, 500, 380),
  ('d0000000-0000-4000-8000-0000000000c1', 'c0000000-0000-4000-8000-00000000000c', 'C panel',
   605, 238, 4, 228, 61.6, 105, 38.2, 500, 380);
select set_config('storage.allow_delete_query', 'true', true);

-- The owner.
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select lives_ok(
  $$ insert into public.parts (name, category, wood_panel_id)
     values ('Sitka top', 'top', 'd0000000-0000-4000-8000-0000000000b1') $$,
  'the owner creates a part linked to their own panel');
-- A known id for the storage paths below.
reset role;
update public.parts set id = 'e0000000-0000-4000-8000-00000000000e' where name = 'Sitka top';
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
select results_eq(
  $$ select owner_id::text from public.parts $$,
  $$ values ('b0000000-0000-4000-8000-00000000000b') $$,
  'the creator owns the part');
select throws_ok(
  $$ insert into public.parts (name, category, wood_panel_id)
     values ('Stolen', 'top', 'd0000000-0000-4000-8000-0000000000c1') $$,
  '42501', null,
  'a part cannot link another user''s panel');
select throws_ok(
  $$ update public.parts set wood_panel_id = 'd0000000-0000-4000-8000-0000000000c1'
      where id = 'e0000000-0000-4000-8000-00000000000e' $$,
  '42501', null,
  'a part cannot be relinked to another user''s panel');
select throws_ok(
  $$ insert into public.parts (owner_id, name, category)
     values ('c0000000-0000-4000-8000-00000000000c', 'For C', 'nut') $$,
  '42501', null,
  'a user cannot create a part for someone else');
select throws_ok(
  $$ update public.parts set owner_id = 'c0000000-0000-4000-8000-00000000000c' $$,
  '42501', null,
  'the owner is not writable');
select throws_ok(
  $$ update public.parts set created_at = now() - interval '1 day' $$,
  '42501', null,
  'created_at is not writable');
select throws_ok(
  $$ update public.parts set updated_at = now() - interval '1 day' $$,
  '42501', null,
  'updated_at is not writable');
select lives_ok(
  $$ update public.parts set thickness_mm = 3.2, photos = '{1733500000000_k3j9x2ab.jpg}'
      where id = 'e0000000-0000-4000-8000-00000000000e' $$,
  'the owner changes the part');

-- Storage, as the owner.
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values
       ('part-photos', 'e0000000-0000-4000-8000-00000000000e/1733500000000_k3j9x2ab.jpg', 'b0000000-0000-4000-8000-00000000000b'),
       ('part-photos', 'e0000000-0000-4000-8000-00000000000e/1733500000001_aaaa1111.webp', 'b0000000-0000-4000-8000-00000000000b') $$,
  'the owner uploads photos into the part''s folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values
       ('part-photos', 'e0000000-0000-4000-8000-00000000000e/photo.jpg', 'b0000000-0000-4000-8000-00000000000b') $$,
  '42501', null,
  'a file name outside the pattern is refused');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values
       ('part-photos', 'e0000000-0000-4000-8000-00000000000e/x/1733500000002_bbbb2222.jpg', 'b0000000-0000-4000-8000-00000000000b') $$,
  '42501', null,
  'a sub-folder is refused');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values
       ('part-photos', 'f0000000-0000-4000-8000-00000000000f/1733500000003_cccc3333.jpg', 'b0000000-0000-4000-8000-00000000000b') $$,
  '42501', null,
  'a folder that is not one of the user''s parts is refused');
select is(
  (select count(*)::int from storage.objects where bucket_id = 'part-photos'),
  2, 'the owner lists and reads the part''s photos');

-- Another user.
select tests.authenticate_as('c0000000-0000-4000-8000-00000000000c');
select is((select count(*)::int from public.parts), 0, 'another user sees no part');
update public.parts set name = 'Taken';
delete from public.parts;
select is((select count(*)::int from storage.objects where bucket_id = 'part-photos'), 0,
  'another user lists no part photo');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values
       ('part-photos', 'e0000000-0000-4000-8000-00000000000e/1733500000004_dddd4444.jpg', 'c0000000-0000-4000-8000-00000000000c') $$,
  '42501', null,
  'another user cannot upload into the part''s folder');
delete from storage.objects where bucket_id = 'part-photos';

-- The administrator.
select tests.authenticate_as('a0000000-0000-4000-8000-00000000000a');
select ok((select public.is_admin()), 'A is an administrator');
select is((select count(*)::int from public.parts), 0, 'an administrator sees no other user''s part');
update public.parts set name = 'Taken';
delete from public.parts;
select is((select count(*)::int from storage.objects where bucket_id = 'part-photos'), 0,
  'an administrator lists no other user''s part photo');
delete from storage.objects where bucket_id = 'part-photos';

-- Anonymous visitors.
select tests.authenticate_as_anon();
select throws_ok($$ select count(*) from public.parts $$, '42501', null,
  'anonymous visitors cannot read parts');
select is((select count(*)::int from storage.objects where bucket_id = 'part-photos'), 0,
  'anonymous visitors list no part photo');
delete from storage.objects where bucket_id = 'part-photos';

reset role;
select results_eq(
  $$ select name, thickness_mm from public.parts $$,
  $$ values ('Sitka top', 3.2::double precision) $$,
  'other users, the administrator and anonymous visitors changed and deleted nothing');
select is((select count(*)::int from storage.objects where bucket_id = 'part-photos'), 2,
  'nobody but the owner deleted a photo');

-- The owner deletes a photo, then the panel; the link is cleared.
select tests.authenticate_as('b0000000-0000-4000-8000-00000000000b');
delete from storage.objects
 where bucket_id = 'part-photos' and name = 'e0000000-0000-4000-8000-00000000000e/1733500000001_aaaa1111.webp';
select is((select count(*)::int from storage.objects where bucket_id = 'part-photos'), 1,
  'the owner deletes a photo');
delete from public.wood_panels where id = 'd0000000-0000-4000-8000-0000000000b1';
select is(
  (select wood_panel_id from public.parts where id = 'e0000000-0000-4000-8000-00000000000e'),
  null, 'deleting the panel clears the link');

-- Deleting the part: files first, while the part still exists, then the row.
delete from storage.objects where bucket_id = 'part-photos';
select is((select count(*)::int from storage.objects where bucket_id = 'part-photos'), 0,
  'the owner removes the part''s files');
select lives_ok($$ delete from public.parts where id = 'e0000000-0000-4000-8000-00000000000e' $$,
  'the owner deletes the part');
reset role;
select is((select count(*)::int from public.parts), 0, 'the part is gone');

-- The cascade with the user.
insert into public.parts (owner_id, name, category)
values ('c0000000-0000-4000-8000-00000000000c', 'C nut', 'nut');
delete from auth.users where id = 'c0000000-0000-4000-8000-00000000000c';
select is((select count(*)::int from public.parts), 0, 'a user''s parts go with the account');

-- The bucket is not public.
select is((select public from storage.buckets where id = 'part-photos'), false, 'the bucket is private');

select * from finish();
rollback;
