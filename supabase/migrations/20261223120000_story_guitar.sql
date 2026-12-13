-- story-guitar (build-story-sharing: Show the Guitar Switch, Anonymous Guitar Access).
--
-- Rules enforced here, all covered by supabase/tests/database/29_story_guitar.test.sql:
-- * only a build's owner turns "Show the guitar" on or off, through the builds update
--   policy; administrators and other users read it at most;
-- * get_story_guitar(token) answers only for a shared build whose switch is on and whose
--   linked design is steel-string, and gives the design without its id, owner, name,
--   dates or part ids, and for each part the model shows only its slot, species, pieces,
--   id, marks and the one photo name the model uses. Signing that photo is the app
--   server's job (apps/web/src/lib/story/guitar.ts).

alter table public.builds
  add column share_design boolean not null default false;

comment on column public.builds.share_design is
  'Whether the shared story shows the linked design (build-story-sharing: Show the Guitar Switch).';

grant select (share_design) on table public.builds to authenticated;
grant update (share_design) on table public.builds to authenticated;

-- The guitar of the shared build that a token opens, or null.
create function public.get_story_guitar(p_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'design', to_jsonb(d) - array[
             'id', 'owner_id', 'name', 'created_at', 'updated_at',
             'top_part_id', 'back_part_id', 'sides_part_id', 'neck_part_id',
             'fretboard_part_id', 'bridge_part_id', 'binding_part_id',
             'rosette_part_id', 'pickguard_part_id'],
           'parts', coalesce((
             select jsonb_agg(jsonb_build_object(
                      'slot', s.slot,
                      'partId', p.id,
                      'species', case when s.trim then null else p.species end,
                      'pieces', p.pieces,
                      'photo', case
                                 when s.trim then p.motif ->> 'photo'
                                 when s.slot in ('top', 'back', 'sides') then p.photos[1]
                               end,
                      'motif', case when s.trim then p.motif end)
                    order by s.ord)
               from (values
                       (1, 'top', d.top_part_id, false),
                       (2, 'back', d.back_part_id, false),
                       (3, 'sides', d.sides_part_id, false),
                       (4, 'neck', d.neck_part_id, false),
                       (5, 'fretboard', d.fretboard_part_id, false),
                       (6, 'bridge', d.bridge_part_id, false),
                       (7, 'binding', d.binding_part_id, false),
                       (8, 'rosette', d.rosette_part_id, true),
                       (9, 'pickguard', d.pickguard_part_id, true)
                    ) as s (ord, slot, part_id, trim)
               join public.parts p
                 on p.id = s.part_id
                and p.owner_id = d.owner_id
                and p.category = s.slot
              where not s.trim or p.motif is not null
           ), '[]'::jsonb))
    from public.builds b
    join public.guitar_designs d
      on d.id = b.design_id
     and d.owner_id = b.owner_id
   where b.share_enabled
     and b.share_token = p_token
     and b.share_design
     and d.guitar_type = 'steel_string';
$$;

comment on function public.get_story_guitar(uuid) is
  'The guitar a shared story shows, or null (build-story-sharing: Anonymous Guitar Access).';

revoke execute on function public.get_story_guitar(uuid) from public;
grant execute on function public.get_story_guitar(uuid) to anon, authenticated;
