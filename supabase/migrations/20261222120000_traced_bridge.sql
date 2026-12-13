-- traced-bridge: a design's bridge may be traced from a photo. A traced bridge keeps its
-- width, depth and half outline (guitar-design: Traced Bridge Storage).

-- {"width": 100..220, "depth": 15..80, "points": 3 to 96 [x, u] pairs from 0 to 1, the first
-- and the last with x = 0}. Ranges are written `v >= a and v <= b` so that NaN and infinity
-- are refused too.
create function public.bridge_outline_is_valid(p_outline jsonb)
returns boolean
language sql immutable set search_path = ''
as $$
  select case
    when jsonb_typeof(p_outline) <> 'object'
      or jsonb_typeof(p_outline -> 'width') is distinct from 'number'
      or jsonb_typeof(p_outline -> 'depth') is distinct from 'number'
      or jsonb_typeof(p_outline -> 'points') is distinct from 'array' then false
    else
      (p_outline ->> 'width')::double precision >= 100
      and (p_outline ->> 'width')::double precision <= 220
      and (p_outline ->> 'depth')::double precision >= 15
      and (p_outline ->> 'depth')::double precision <= 80
      and jsonb_array_length(p_outline -> 'points') between 3 and 96
      and not exists (
        select 1 from jsonb_array_elements(p_outline -> 'points') as p (point)
         where case when jsonb_typeof(p.point) <> 'array' or jsonb_array_length(p.point) <> 2 then true
               else exists (
                 select 1 from jsonb_array_elements(p.point) as e (v)
                  where case when jsonb_typeof(e.v) <> 'number' then true
                        else not ((e.v #>> '{}')::double precision >= 0
                                  and (e.v #>> '{}')::double precision <= 1) end
               ) end
      )
      -- The ends on the centreline. Only checked once every point is two numbers.
      and case when exists (
            select 1 from jsonb_array_elements(p_outline -> 'points') as p (point)
             where jsonb_typeof(p.point) <> 'array' or jsonb_typeof(p.point -> 0) <> 'number')
          then false
          else (p_outline #>> '{points,0,0}')::double precision = 0
           and (p_outline -> 'points' -> (jsonb_array_length(p_outline -> 'points') - 1) ->> 0)
                 ::double precision = 0
          end
  end
$$;

alter table public.guitar_designs
  drop constraint guitar_designs_bridge_shape_check,
  add constraint guitar_designs_bridge_shape_check
    check (bridge_shape in ('belly', 'rectangle', 'pyramid', 'traced')),
  add column bridge_outline jsonb
    check (bridge_outline is null or public.bridge_outline_is_valid(bridge_outline)),
  add constraint guitar_designs_traced_bridge_outline
    check ((bridge_shape = 'traced') = (bridge_outline is not null));

comment on column public.guitar_designs.bridge_outline is
  'A traced bridge: {"width", "depth"} in mm and "points", [x, u] fractions of half the width and of the depth.';

-- Owners write the outline like every other value (column grants add to the existing ones).
grant insert (bridge_outline) on table public.guitar_designs to authenticated;
grant update (bridge_outline) on table public.guitar_designs to authenticated;
