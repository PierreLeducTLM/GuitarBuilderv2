-- design-trim: a rosette and a pickguard from the parts inventory on the 3D model.
--
-- A Rosette or Pickguard part keeps the marks made on one of its photos (Preparing a
-- Rosette Photo, Preparing a Pickguard Photo, Motif Storage Rules). A design gets a Rosette
-- and a Pickguard slot, checked like the wood slots, and the pickguard's position (Trim
-- Slots, Pickguard Position, Saving Trim Choices, Trim Choice Rules).
--
-- The ranges are also in packages/geometry/src/trim.ts; apps/web/src/lib/designs/trim.test.ts
-- compares the two, so change both together. Ranges are written `x >= min and x <= max`:
-- Postgres orders NaN above every number, so the upper bound also refuses NaN and infinity.

-- A JSON number from min to max.
create function public.motif_number_is_valid(p_value jsonb, p_min double precision, p_max double precision)
returns boolean
language sql immutable set search_path = ''
as $$
  select case when p_value is null or jsonb_typeof(p_value) <> 'number' then false
         else (p_value #>> '{}')::double precision >= p_min
          and (p_value #>> '{}')::double precision <= p_max end
$$;

-- A point [x, y] on a photo of w × h pixels.
create function public.motif_point_is_valid(p_point jsonb, p_width double precision, p_height double precision)
returns boolean
language sql immutable set search_path = ''
as $$
  select case when p_point is null or jsonb_typeof(p_point) <> 'array' or jsonb_array_length(p_point) <> 2
         then false
         else public.motif_number_is_valid(p_point -> 0, 0, p_width)
          and public.motif_number_is_valid(p_point -> 1, 0, p_height) end
$$;

-- The marks of a part (null: not prepared). In photo pixels, with the photo's size:
--   {"kind": "rosette", "photo", "size": [w, h], "centre": [x, y], "inner", "outer", "diameter"}
--   {"kind": "pickguard", "photo", "size": [w, h], "outline": [[x, y], …], "length"}
-- The kind is the part's category, the photo one of its photos, the marks on the photo (a
-- rosette's outer circle within 5 % of its edges), the diameter 40 to 250 mm, the outline
-- 3 to 200 points, at least 3 of them different, and the length 30 to 400 mm.
create function public.part_motif_is_valid(p_category text, p_photos text[], p_motif jsonb)
returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  width double precision;
  height double precision;
  cx double precision;
  cy double precision;
  inner_radius double precision;
  outer_radius double precision;
begin
  if p_motif is null then
    return true;
  end if;
  if jsonb_typeof(p_motif) <> 'object'
     or p_category not in ('rosette', 'pickguard')
     or p_motif ->> 'kind' is distinct from p_category
     or jsonb_typeof(p_motif -> 'photo') is distinct from 'string'
     or not ((p_motif ->> 'photo') = any (p_photos))
     or jsonb_typeof(p_motif -> 'size') is distinct from 'array'
     or jsonb_array_length(p_motif -> 'size') <> 2
     or not public.motif_number_is_valid(p_motif -> 'size' -> 0, 1, 20000)
     or not public.motif_number_is_valid(p_motif -> 'size' -> 1, 1, 20000) then
    return false;
  end if;
  width := (p_motif #>> '{size,0}')::double precision;
  height := (p_motif #>> '{size,1}')::double precision;

  if p_category = 'rosette' then
    if (select count(*) from jsonb_object_keys(p_motif)) <> 7
       or not public.motif_point_is_valid(p_motif -> 'centre', width, height)
       or not public.motif_number_is_valid(p_motif -> 'inner', 0, 20000)
       or not public.motif_number_is_valid(p_motif -> 'outer', 0, 20000)
       or not public.motif_number_is_valid(p_motif -> 'diameter', 40, 250) then
      return false;
    end if;
    cx := (p_motif #>> '{centre,0}')::double precision;
    cy := (p_motif #>> '{centre,1}')::double precision;
    inner_radius := (p_motif ->> 'inner')::double precision;
    outer_radius := (p_motif ->> 'outer')::double precision;
    return inner_radius > 0 and inner_radius < outer_radius
       and cx - outer_radius >= -0.05 * width and cx + outer_radius <= 1.05 * width
       and cy - outer_radius >= -0.05 * height and cy + outer_radius <= 1.05 * height;
  end if;

  return (select count(*) from jsonb_object_keys(p_motif)) = 5
     and jsonb_typeof(p_motif -> 'outline') = 'array'
     and jsonb_array_length(p_motif -> 'outline') between 3 and 200
     and not exists (
       select 1 from jsonb_array_elements(p_motif -> 'outline') as o (point)
        where not public.motif_point_is_valid(o.point, width, height))
     and (select count(distinct o.point) from jsonb_array_elements(p_motif -> 'outline') as o (point)) >= 3
     and public.motif_number_is_valid(p_motif -> 'length', 30, 400);
end;
$$;

alter table public.parts
  add column motif jsonb,
  add constraint parts_motif_valid check (public.part_motif_is_valid(category, photos, motif));

comment on column public.parts.motif is
  'A Rosette or Pickguard part''s marks on one of its photos, for the 3D model (design-trim).';

-- Changing the category, or removing the photo the marks were made on, clears the marks
-- (Motif Storage Rules), so neither edit is refused by the check. Marks written in the same
-- request are checked as they are.
create function public.clear_stale_motif() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.motif is not null and new.motif is not distinct from old.motif
     and (new.category is distinct from old.category
          or not ((new.motif ->> 'photo') = any (new.photos))) then
    new.motif := null;
  end if;
  return new;
end;
$$;
revoke all on function public.clear_stale_motif() from public, anon, authenticated;

create trigger parts_clear_stale_motif
  before update of category, photos on public.parts
  for each row execute function public.clear_stale_motif();

-- Owners write the marks like the rest of the part (the update policy limits it to them).
grant update (motif) on table public.parts to authenticated;

-- The trim slots and the pickguard's position.
alter table public.guitar_designs
  add column rosette_part_id uuid references public.parts on delete set null,
  add column pickguard_part_id uuid references public.parts on delete set null,
  add column pickguard_offset_x_mm double precision not null default 0
    check (pickguard_offset_x_mm >= -150 and pickguard_offset_x_mm <= 150),
  add column pickguard_offset_y_mm double precision not null default 0
    check (pickguard_offset_y_mm >= -150 and pickguard_offset_y_mm <= 150),
  add column pickguard_rotation_deg double precision not null default 0
    check (pickguard_rotation_deg >= -180 and pickguard_rotation_deg <= 180);

create index guitar_designs_rosette_part_idx on public.guitar_designs (rosette_part_id);
create index guitar_designs_pickguard_part_idx on public.guitar_designs (pickguard_part_id);

-- The slot check of design-woods, now over the nine slots (Trim Choice Rules). Each slot's
-- name is its category.
create or replace function public.check_design_woods() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  slot text;
  chosen uuid;
  found_category text;
  found_owner uuid;
begin
  foreach slot in array array['top', 'back', 'sides', 'neck', 'fretboard', 'bridge', 'binding',
                              'rosette', 'pickguard'] loop
    chosen := (to_jsonb(new) ->> (slot || '_part_id'))::uuid;
    continue when chosen is null;
    select p.category, p.owner_id into found_category, found_owner
    from public.parts p
    where p.id = chosen;
    if not found or found_owner is distinct from new.owner_id or found_category <> slot then
      raise exception 'guitar_designs.%_part_id must be one of the owner''s % parts', slot, slot
        using errcode = '23514';
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function public.check_design_woods() from public, anon, authenticated;

-- A part moved to another category leaves the slots of the category it left, the trim
-- slots included.
create or replace function public.clear_moved_part() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.category <> 'top' then
    update public.guitar_designs set top_part_id = null where top_part_id = new.id;
  end if;
  if new.category <> 'back' then
    update public.guitar_designs set back_part_id = null where back_part_id = new.id;
  end if;
  if new.category <> 'sides' then
    update public.guitar_designs set sides_part_id = null where sides_part_id = new.id;
  end if;
  if new.category <> 'neck' then
    update public.guitar_designs set neck_part_id = null where neck_part_id = new.id;
  end if;
  if new.category <> 'fretboard' then
    update public.guitar_designs set fretboard_part_id = null where fretboard_part_id = new.id;
  end if;
  if new.category <> 'bridge' then
    update public.guitar_designs set bridge_part_id = null where bridge_part_id = new.id;
  end if;
  if new.category <> 'binding' then
    update public.guitar_designs set binding_part_id = null where binding_part_id = new.id;
  end if;
  if new.category <> 'rosette' then
    update public.guitar_designs set rosette_part_id = null where rosette_part_id = new.id;
  end if;
  if new.category <> 'pickguard' then
    update public.guitar_designs set pickguard_part_id = null where pickguard_part_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.clear_moved_part() from public, anon, authenticated;

-- Owners write the slots and the position with the rest of the design.
grant insert (rosette_part_id, pickguard_part_id,
              pickguard_offset_x_mm, pickguard_offset_y_mm, pickguard_rotation_deg)
  on table public.guitar_designs to authenticated;
grant update (rosette_part_id, pickguard_part_id,
              pickguard_offset_x_mm, pickguard_offset_y_mm, pickguard_rotation_deg)
  on table public.guitar_designs to authenticated;
