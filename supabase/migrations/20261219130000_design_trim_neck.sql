-- design-trim: the side of the photo the guitar's neck points to (Preparing a Rosette Photo,
-- Preparing a Pickguard Photo, Motif Storage Rules). A part's marks may say which side of
-- the photo the neck is on, "top", "right", "bottom" or "left"; marks without it have the
-- neck at the top. The photo is turned on the model so that side faces the neck.
--
-- The same rule is in packages/geometry/src/motif.ts (readMotif).

-- The marks of a part (null: not prepared), as in 20261219120000_design_trim.sql, with an
-- optional "neck".
create or replace function public.part_motif_is_valid(p_category text, p_photos text[], p_motif jsonb)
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
  keys integer;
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
     or not public.motif_number_is_valid(p_motif -> 'size' -> 1, 1, 20000)
     or (p_motif ? 'neck' and (jsonb_typeof(p_motif -> 'neck') is distinct from 'string'
         or p_motif ->> 'neck' not in ('top', 'right', 'bottom', 'left'))) then
    return false;
  end if;
  -- The keys besides the optional neck side.
  keys := (select count(*) from jsonb_object_keys(p_motif)) - (case when p_motif ? 'neck' then 1 else 0 end);
  width := (p_motif #>> '{size,0}')::double precision;
  height := (p_motif #>> '{size,1}')::double precision;

  if p_category = 'rosette' then
    if keys <> 7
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

  return keys = 5
     and jsonb_typeof(p_motif -> 'outline') = 'array'
     and jsonb_array_length(p_motif -> 'outline') between 3 and 200
     and not exists (
       select 1 from jsonb_array_elements(p_motif -> 'outline') as o (point)
        where not public.motif_point_is_valid(o.point, width, height))
     and (select count(distinct o.point) from jsonb_array_elements(p_motif -> 'outline') as o (point)) >= 3
     and public.motif_number_is_valid(p_motif -> 'length', 30, 400);
end;
$$;
