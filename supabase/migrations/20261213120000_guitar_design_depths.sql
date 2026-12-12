-- Body depth of a guitar design (guitar-design: Body Inputs, Built-in Body Shapes,
-- Persisted Design Attributes): the depth at the body's neck end and at its tail, in mm.
--
-- The ranges below are also in @gb/geometry's LIMITS; apps/web/src/lib/designs/limits.test.ts
-- compares the two, so change both together. They are written `x >= min and x <= max`, so the
-- upper bound also refuses NaN and infinity.

alter table public.guitar_designs
  add column depth_neck_mm double precision,
  add column depth_tail_mm double precision;

-- Designs stored before depths existed take their shape's defaults. The backfill is not a
-- change by the owner, so it keeps each design's last-change time (and the library's order).
set local gb.keep_updated_at = 'on';
update public.guitar_designs
   set depth_neck_mm = case body_shape when 'classical' then 95 when 'orchestra' then 92 else 100 end,
       depth_tail_mm = case body_shape when 'classical' then 100 when 'orchestra' then 105 else 124 end;
set local gb.keep_updated_at = 'off';

alter table public.guitar_designs
  alter column depth_neck_mm set not null,
  alter column depth_tail_mm set not null,
  add constraint guitar_designs_depth_neck_mm_check check (depth_neck_mm >= 60 and depth_neck_mm <= 130),
  add constraint guitar_designs_depth_tail_mm_check check (depth_tail_mm >= 70 and depth_tail_mm <= 140),
  add constraint guitar_designs_tail_at_least_neck check (depth_tail_mm >= depth_neck_mm);

comment on column public.guitar_designs.depth_neck_mm is
  'Body depth at the neck end, top to back at the edge, in mm.';
comment on column public.guitar_designs.depth_tail_mm is
  'Body depth at the tail, top to back at the edge, in mm.';

-- Owners write the depths like every other value (column grants add to the existing ones).
grant insert (depth_neck_mm, depth_tail_mm) on table public.guitar_designs to authenticated;
grant update (depth_neck_mm, depth_tail_mm) on table public.guitar_designs to authenticated;
