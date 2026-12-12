-- Parts inventory (parts-inventory): the user's wood and hardware, each with a category,
-- an optional species and dimensions in mm, an optional link to one of the user's wood
-- panels, notes, and up to 8 photos in the private part-photos bucket.
--
-- The category and species lists, the ranges and the photo rules are also in
-- apps/web/src/lib/parts/catalog.ts; apps/web/src/lib/parts/catalog.test.ts compares the
-- two, so change both together. Ranges are written `x >= min and x <= max`: Postgres
-- orders NaN above every number, so the upper bound also refuses NaN and infinity.

-- At most 8 photo file names, each <time>_<8 random>.<jpg|png|webp>, none twice and none
-- null (Part Photo Limits, Private Photo Storage).
create function public.part_photos_are_valid(p_photos text[])
returns boolean
language sql immutable set search_path = ''
as $$
  select coalesce(array_ndims(p_photos), 1) = 1
     and cardinality(p_photos) <= 8
     and not exists (
       select 1 from unnest(p_photos) as p (name)
        where p.name is null or p.name !~ '^[0-9]{1,16}_[a-z0-9]{8}\.(jpg|png|webp)$')
     and cardinality(p_photos) = (select count(distinct p.name) from unnest(p_photos) as p (name));
$$;

create table public.parts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (name ~ '\S'),
  category text not null check (category in (
    'top', 'back', 'sides', 'neck', 'fretboard', 'bridge', 'binding',
    'tuners', 'nut', 'saddle', 'pins', 'pickguard', 'rosette', 'strings', 'other')),
  species text check (species in (
    'spruce', 'cedar', 'mahogany', 'rosewood', 'maple', 'koa', 'walnut', 'ebony', 'other')),
  length_mm double precision check (length_mm >= 1 and length_mm <= 1500),
  width_mm double precision check (width_mm >= 1 and width_mm <= 600),
  thickness_mm double precision check (thickness_mm >= 0.1 and thickness_mm <= 150),
  pieces smallint not null default 1 check (pieces in (1, 2)),
  wood_panel_id uuid references public.wood_panels on delete set null,
  notes text check (char_length(notes) <= 2000),
  photos text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Species and the wood panel belong to wood parts only (Part Inputs, Wood Panel Link).
  constraint parts_wood_fields check (
    category in ('top', 'back', 'sides', 'neck', 'fretboard', 'bridge', 'binding')
    or (species is null and wood_panel_id is null)),
  constraint parts_photos_valid check (public.part_photos_are_valid(photos))
);

comment on table public.parts is
  'A user''s inventory of wood and hardware parts (parts-inventory), with photo file names.';

create index parts_owner_updated_idx on public.parts (owner_id, updated_at desc);
create index parts_wood_panel_idx on public.parts (wood_panel_id) where wood_panel_id is not null;

create trigger parts_set_updated_at
  before update on public.parts
  for each row execute function public.set_updated_at();

-- Access: the owner only, administrators included (Part Ownership). A part links only to
-- a wood panel its owner owns; deleting the panel clears the link (referential actions
-- bypass row-level security). Clients never write the id, the owner or the timestamps.
alter table public.parts enable row level security;

create function public.is_own_wood_panel(p_panel_id uuid)
returns boolean
language sql stable set search_path = ''
as $$
  select p_panel_id is null or exists (
    select 1 from public.wood_panels w
     where w.id = p_panel_id and w.owner_id = (select auth.uid()));
$$;

revoke execute on function public.is_own_wood_panel(uuid) from public, anon;
grant execute on function public.is_own_wood_panel(uuid) to authenticated;

create policy "Owners read their parts" on public.parts
  for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners create their parts" on public.parts
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and public.is_own_wood_panel(wood_panel_id));
create policy "Owners change their parts" on public.parts
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and public.is_own_wood_panel(wood_panel_id));
create policy "Owners delete their parts" on public.parts
  for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on table public.parts from public, anon, authenticated, service_role;
grant select on table public.parts to authenticated, service_role;
grant insert (name, category, species, length_mm, width_mm, thickness_mm, pieces,
              wood_panel_id, notes, photos)
  on table public.parts to authenticated;
grant update (name, category, species, length_mm, width_mm, thickness_mm, pieces,
              wood_panel_id, notes, photos)
  on table public.parts to authenticated;
grant delete on table public.parts to authenticated;

-- ---------------------------------------------------------------------------
-- Part photos
-- ---------------------------------------------------------------------------

-- Private bucket: files are read through signed links only (Private Photo Storage).
-- JPEG, PNG or WebP images up to 10 MB (Part Photo Limits).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('part-photos', 'part-photos', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Whether a part-photo object path is <part id>/<time>_<8 random>.<jpg|png|webp> for a
-- part the caller owns. Runs with the caller's rights, so it sees only the caller's parts.
create function public.is_own_part_photo_path(p_name text)
returns boolean
language sql stable set search_path = ''
as $$
  select p_name ~ '^[0-9a-f-]{36}/[0-9]{1,16}_[a-z0-9]{8}\.(jpg|png|webp)$'
     and exists (
       select 1 from public.parts p
        where p.id::text = split_part(p_name, '/', 1)
          and p.owner_id = (select auth.uid()));
$$;

revoke execute on function public.is_own_part_photo_path(text) from public, anon;
grant execute on function public.is_own_part_photo_path(text) to authenticated;

create policy "Owners upload part photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'part-photos' and (select public.is_own_part_photo_path(name)));

create policy "Owners read part photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'part-photos' and (select public.is_own_part_photo_path(name)));

create policy "Owners delete part photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'part-photos' and (select public.is_own_part_photo_path(name)));
