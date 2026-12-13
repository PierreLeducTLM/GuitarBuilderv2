-- no-back-strip: a design may have no back centre strip (design-woods: Back Centre Strip).
--
-- `no_back_strip` is false by default, so every design keeps the strip it had. Covered by
-- supabase/tests/database/31_no_back_strip.test.sql.
alter table public.guitar_designs
  add column no_back_strip boolean not null default false;

comment on column public.guitar_designs.no_back_strip is
  'The 3D model''s two-piece back has no centre strip (design-woods: Back Centre Strip).';

-- Owners write it with the rest of the design.
grant insert (no_back_strip) on table public.guitar_designs to authenticated;
grant update (no_back_strip) on table public.guitar_designs to authenticated;
