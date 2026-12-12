-- sketch-tracing: a design's body shape can be "traced", a shape made from a photographed
-- sketch. Additive: existing rows are untouched and any other unknown shape is still refused.
alter table public.guitar_designs drop constraint guitar_designs_body_shape_check;
alter table public.guitar_designs add constraint guitar_designs_body_shape_check
  check (body_shape in ('classical', 'orchestra', 'dreadnought', 'traced'));
