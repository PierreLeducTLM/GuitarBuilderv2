-- headstocks-bridges: each design has a headstock shape and a bridge shape, and a traced
-- headstock keeps its outline (guitar-design: Bridge and Headstock Shapes, Persisted Design
-- Attributes). Existing designs keep their look: a paddle headstock, and a belly bridge on
-- steel strings or a rectangle on a classical.

-- A traced headstock's half outline: 2 to 64 points [x, u], each number from 0 to 1. The
-- range is written `v >= 0 and v <= 1` so that NaN and infinity are refused too.
create function public.headstock_outline_is_valid(p_outline jsonb)
returns boolean
language sql immutable set search_path = ''
as $$
  select case when jsonb_typeof(p_outline) <> 'array' then false else
    jsonb_array_length(p_outline) between 2 and 64
    and not exists (
      select 1 from jsonb_array_elements(p_outline) as p (point)
       where case when jsonb_typeof(p.point) <> 'array' or jsonb_array_length(p.point) <> 2 then true
             else exists (
               select 1 from jsonb_array_elements(p.point) as e (v)
                where case when jsonb_typeof(e.v) <> 'number' then true
                      else not ((e.v #>> '{}')::double precision >= 0
                                and (e.v #>> '{}')::double precision <= 1) end
             ) end
    )
  end
$$;

alter table public.guitar_designs
  add column headstock_shape text not null default 'paddle'
    check (headstock_shape in ('paddle', 'tapered', 'crowned', 'traced')),
  add column headstock_outline jsonb
    check (headstock_outline is null or public.headstock_outline_is_valid(headstock_outline)),
  add column bridge_shape text not null default 'belly'
    check (bridge_shape in ('belly', 'rectangle', 'pyramid')),
  add constraint guitar_designs_traced_headstock_outline
    check ((headstock_shape = 'traced') = (headstock_outline is not null));

-- A classical design's bridge has always been drawn as a rectangle. The backfill is not a
-- change by the owner, so it keeps each design's last-change time (and the library's order).
set local gb.keep_updated_at = 'on';
update public.guitar_designs set bridge_shape = 'rectangle' where guitar_type = 'classical';
set local gb.keep_updated_at = 'off';

comment on column public.guitar_designs.headstock_outline is
  'A traced headstock''s half outline: [x, u] pairs, fractions of half the width and of the length.';

-- Owners write the shapes like every other value (column grants add to the existing ones).
grant insert (headstock_shape, headstock_outline, bridge_shape)
  on table public.guitar_designs to authenticated;
grant update (headstock_shape, headstock_outline, bridge_shape)
  on table public.guitar_designs to authenticated;
