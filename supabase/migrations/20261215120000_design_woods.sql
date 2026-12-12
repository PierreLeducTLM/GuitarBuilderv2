-- design-woods: the wood slots of a design (Wood Slots, Saving Wood Choices, Wood Choice
-- Rules). Each slot holds nothing (the default wood) or one of the design owner's parts
-- of the slot's category. Deleting a part empties its slots (on delete set null); moving
-- a part to another category empties the slots it no longer fits.

alter table public.guitar_designs
  add column top_part_id uuid references public.parts on delete set null,
  add column back_part_id uuid references public.parts on delete set null,
  add column sides_part_id uuid references public.parts on delete set null,
  add column neck_part_id uuid references public.parts on delete set null,
  add column fretboard_part_id uuid references public.parts on delete set null,
  add column bridge_part_id uuid references public.parts on delete set null,
  add column binding_part_id uuid references public.parts on delete set null;

create index guitar_designs_top_part_idx on public.guitar_designs (top_part_id);
create index guitar_designs_back_part_idx on public.guitar_designs (back_part_id);
create index guitar_designs_sides_part_idx on public.guitar_designs (sides_part_id);
create index guitar_designs_neck_part_idx on public.guitar_designs (neck_part_id);
create index guitar_designs_fretboard_part_idx on public.guitar_designs (fretboard_part_id);
create index guitar_designs_bridge_part_idx on public.guitar_designs (bridge_part_id);
create index guitar_designs_binding_part_idx on public.guitar_designs (binding_part_id);

-- A slot holds a part that exists, belongs to the design's owner and is in the slot's
-- category. A check constraint cannot read public.parts, and a policy would not cover
-- writes by the service role, so a trigger checks every write. It runs as its owner to
-- read parts the caller may not see; it reveals nothing but a refusal.
create function public.check_design_woods() returns trigger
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
  foreach slot in array array['top', 'back', 'sides', 'neck', 'fretboard', 'bridge', 'binding'] loop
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

create trigger guitar_designs_check_woods
  before insert or update on public.guitar_designs
  for each row execute function public.check_design_woods();

-- A part moved to another category leaves the slots of the category it left.
create function public.clear_moved_part() returns trigger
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
  return new;
end;
$$;
revoke all on function public.clear_moved_part() from public, anon, authenticated;

create trigger parts_clear_moved
  after update of category on public.parts
  for each row
  when (new.category is distinct from old.category)
  execute function public.clear_moved_part();

-- Owners write the slots with the rest of the design (one update per "Save").
grant insert (top_part_id, back_part_id, sides_part_id, neck_part_id,
              fretboard_part_id, bridge_part_id, binding_part_id)
  on table public.guitar_designs to authenticated;
grant update (top_part_id, back_part_id, sides_part_id, neck_part_id,
              fretboard_part_id, bridge_part_id, binding_part_id)
  on table public.guitar_designs to authenticated;
