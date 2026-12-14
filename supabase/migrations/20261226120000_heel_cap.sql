-- heel-cap: the heel's cap may be a species of its own (neck-details: Heel Cap).
--
-- Null, the default, is no heel cap: the heel's bottom shows the neck's wood. The species are
-- the veneers' (packages/geometry/src/neck-details.ts: VENEER_SPECIES);
-- apps/web/src/lib/designs/neck-details.test.ts compares the two. Covered by
-- supabase/tests/database/32_heel_cap.test.sql.
alter table public.guitar_designs
  add column heel_cap text
    constraint guitar_designs_heel_cap_valid check (heel_cap in
      ('spruce', 'cedar', 'mahogany', 'rosewood', 'maple', 'koa', 'walnut', 'ebony'));

comment on column public.guitar_designs.heel_cap is
  'The heel cap''s species; null for none (neck-details: Heel Cap).';

-- Owners write it with the rest of the design.
grant insert (heel_cap) on table public.guitar_designs to authenticated;
grant update (heel_cap) on table public.guitar_designs to authenticated;
