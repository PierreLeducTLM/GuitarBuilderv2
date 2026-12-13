-- neck-details: the heel's style and sizes, the volute and the headstock veneers.
--
-- The defaults keep the model as it was: a rounded heel 80 mm long stopping 2 mm above the
-- back, no volute, the default face veneer and no back veneer. The ranges and species are
-- also in packages/geometry/src/neck-details.ts; apps/web/src/lib/designs/neck-details.test.ts
-- compares the two, so change both together. Ranges are written `x >= min and x <= max`, so
-- the upper bound also refuses NaN and infinity.
alter table public.guitar_designs
  add column heel_style text not null default 'rounded'
    constraint guitar_designs_heel_style_valid check (heel_style in ('rounded', 'pointed', 'square')),
  add column heel_length_mm double precision not null default 80
    constraint guitar_designs_heel_length_range check (heel_length_mm >= 40 and heel_length_mm <= 120),
  add column heel_gap_mm double precision not null default 2
    constraint guitar_designs_heel_gap_range check (heel_gap_mm >= 0 and heel_gap_mm <= 40),
  add column volute boolean not null default false,
  add column volute_length_mm double precision not null default 45
    constraint guitar_designs_volute_length_range check (volute_length_mm >= 20 and volute_length_mm <= 80),
  add column headstock_face_veneer text
    constraint guitar_designs_face_veneer_valid check (headstock_face_veneer in
      ('spruce', 'cedar', 'mahogany', 'rosewood', 'maple', 'koa', 'walnut', 'ebony')),
  add column headstock_back_veneer text
    constraint guitar_designs_back_veneer_valid check (headstock_back_veneer in
      ('spruce', 'cedar', 'mahogany', 'rosewood', 'maple', 'koa', 'walnut', 'ebony'));

comment on column public.guitar_designs.heel_style is 'The heel''s style on the 3D model (neck-details).';
comment on column public.guitar_designs.heel_gap_mm is
  'How far the heel''s cap stops above the back, in mm (neck-details).';
comment on column public.guitar_designs.headstock_face_veneer is
  'The headstock face veneer''s species; null for the default (neck-details).';
comment on column public.guitar_designs.headstock_back_veneer is
  'The headstock back veneer''s species; null for none (neck-details).';

-- Owners write them with the rest of the design.
grant insert (heel_style, heel_length_mm, heel_gap_mm, volute, volute_length_mm,
              headstock_face_veneer, headstock_back_veneer)
  on table public.guitar_designs to authenticated;
grant update (heel_style, heel_length_mm, heel_gap_mm, volute, volute_length_mm,
              headstock_face_veneer, headstock_back_veneer)
  on table public.guitar_designs to authenticated;
