-- build-design-link (guitar-builds: Build Design, Build Design Rules): a build points to
-- one of its owner's designs, or to none. Deleting the design empties the link.

alter table public.builds
  add column design_id uuid references public.guitar_designs on delete set null;

create index builds_design_idx on public.builds (design_id);

-- The design exists and belongs to the build's owner. A check constraint cannot read
-- public.guitar_designs, and a policy would not cover writes by the service role, so a
-- trigger checks every write that sets the link. It runs as its owner to read designs
-- the caller may not see; it reveals nothing but a refusal.
create function public.check_build_design() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_owner uuid;
begin
  if new.design_id is null then
    return new;
  end if;
  select d.owner_id into found_owner
  from public.guitar_designs d
  where d.id = new.design_id;
  if not found or found_owner is distinct from new.owner_id then
    raise exception 'builds.design_id must be one of the build owner''s designs'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.check_build_design() from public, anon, authenticated;

create trigger builds_check_design
  before insert or update of design_id, owner_id on public.builds
  for each row execute function public.check_build_design();

-- The owner reads and changes the link; the update policy already limits writes to the
-- owner, so an administrator reads it but cannot change it.
grant select (design_id) on table public.builds to authenticated;
grant update (design_id) on table public.builds to authenticated;
