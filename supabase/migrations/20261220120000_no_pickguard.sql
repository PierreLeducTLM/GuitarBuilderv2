-- no-pickguard: a design may have no pickguard at all (design-trim: No Pickguard).
--
-- `no_pickguard` is false by default, so every design keeps the pickguard it had. It
-- cannot be set together with a pickguard part: the slot and "None" never disagree.
alter table public.guitar_designs
  add column no_pickguard boolean not null default false,
  add constraint guitar_designs_no_pickguard_alone
    check (not (no_pickguard and pickguard_part_id is not null));

comment on column public.guitar_designs.no_pickguard is
  'The 3D model shows no pickguard (design-trim: No Pickguard).';

-- Owners write it with the rest of the design.
grant insert (no_pickguard) on table public.guitar_designs to authenticated;
grant update (no_pickguard) on table public.guitar_designs to authenticated;
