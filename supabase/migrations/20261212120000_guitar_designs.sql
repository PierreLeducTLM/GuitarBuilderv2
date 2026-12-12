-- Guitar designs (guitar-design): the user's library of instrument designs, each a body
-- outline from a built-in shape with its own copy of the curve constants, and the body,
-- soundhole, neck, bridge and headstock values in mm.
--
-- The ranges below are also in @gb/geometry's LIMITS; apps/web/src/lib/designs/limits.test.ts
-- compares the two, so change both together. Every range is written `x >= min and x <= max`:
-- Postgres orders NaN above every number, so the upper bound also refuses NaN and infinity.

-- The curve: exactly the four spans, each a list of two numbers from 0.05 to 0.95.
create function public.design_curve_is_valid(p_curve jsonb)
returns boolean
language sql immutable set search_path = ''
as $$
  select case when jsonb_typeof(p_curve) <> 'object' then false else
    (select coalesce(array_agg(k order by k collate "C"), '{}') from jsonb_object_keys(p_curve) as k)
      = array['lowerWaist', 'shoulder', 'tail', 'upperWaist']
    and not exists (
      select 1 from jsonb_each(p_curve) as s (key, value)
       where case when jsonb_typeof(s.value) <> 'array' or jsonb_array_length(s.value) <> 2 then true
             else exists (
               select 1 from jsonb_array_elements(s.value) as e (v)
                where case when jsonb_typeof(e.v) <> 'number' then true
                      else not ((e.v #>> '{}')::double precision >= 0.05
                                and (e.v #>> '{}')::double precision <= 0.95) end
             ) end
    )
  end
$$;

create table public.guitar_designs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (name ~ '\S'),
  guitar_type text not null check (guitar_type in ('classical', 'steel_string')),
  body_shape text not null check (body_shape in ('classical', 'orchestra', 'dreadnought')),
  curve jsonb not null check (public.design_curve_is_valid(curve)),
  body_length_mm double precision not null check (body_length_mm >= 300 and body_length_mm <= 600),
  upper_bout_width_mm double precision not null check (upper_bout_width_mm >= 180 and upper_bout_width_mm <= 360),
  waist_width_mm double precision not null check (waist_width_mm >= 150 and waist_width_mm <= 320),
  lower_bout_width_mm double precision not null check (lower_bout_width_mm >= 250 and lower_bout_width_mm <= 460),
  upper_bout_position_mm double precision not null check (upper_bout_position_mm >= 20 and upper_bout_position_mm <= 540),
  waist_position_mm double precision not null check (waist_position_mm >= 40 and waist_position_mm <= 560),
  lower_bout_position_mm double precision not null check (lower_bout_position_mm >= 60 and lower_bout_position_mm <= 580),
  soundhole_diameter_mm double precision not null check (soundhole_diameter_mm >= 50 and soundhole_diameter_mm <= 130),
  soundhole_position_mm double precision not null check (soundhole_position_mm >= 25 and soundhole_position_mm <= 575),
  scale_length_mm double precision not null check (scale_length_mm >= 500 and scale_length_mm <= 700),
  body_join_fret smallint not null check (body_join_fret >= 12 and body_join_fret <= 14),
  fret_count smallint not null check (fret_count >= 17 and fret_count <= 24),
  nut_width_mm double precision not null check (nut_width_mm >= 38 and nut_width_mm <= 60),
  fretboard_width_12_mm double precision not null check (fretboard_width_12_mm >= 45 and fretboard_width_12_mm <= 75),
  comp_treble_mm double precision not null check (comp_treble_mm >= 0 and comp_treble_mm <= 10),
  comp_bass_mm double precision not null check (comp_bass_mm >= 0 and comp_bass_mm <= 10),
  saddle_spacing_mm double precision not null check (saddle_spacing_mm >= 45 and saddle_spacing_mm <= 70),
  headstock_length_mm double precision not null check (headstock_length_mm >= 120 and headstock_length_mm <= 250),
  headstock_width_mm double precision not null check (headstock_width_mm >= 55 and headstock_width_mm <= 110),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Rules between fields (Body, Soundhole, Neck, Bridge and Headstock Inputs).
  constraint guitar_designs_waist_narrower check (
    waist_width_mm < upper_bout_width_mm and waist_width_mm < lower_bout_width_mm),
  constraint guitar_designs_positions_in_order check (
    upper_bout_position_mm >= 20
    and waist_position_mm - upper_bout_position_mm >= 20
    and lower_bout_position_mm - waist_position_mm >= 20
    and body_length_mm - lower_bout_position_mm >= 20),
  constraint guitar_designs_soundhole_on_body check (
    soundhole_position_mm - soundhole_diameter_mm / 2 > 0
    and soundhole_position_mm + soundhole_diameter_mm / 2 < body_length_mm),
  constraint guitar_designs_fret_count_above_join check (fret_count > body_join_fret),
  constraint guitar_designs_fretboard_at_least_nut check (fretboard_width_12_mm >= nut_width_mm),
  constraint guitar_designs_headstock_at_least_nut check (headstock_width_mm >= nut_width_mm)
);

comment on table public.guitar_designs is
  'A user''s guitar designs (guitar-design): built-in shape, curve constants and dimensions in mm.';

create index guitar_designs_owner_updated_idx on public.guitar_designs (owner_id, updated_at desc);

create trigger guitar_designs_set_updated_at
  before update on public.guitar_designs
  for each row execute function public.set_updated_at();

-- Access: owners do everything with their designs; administrators read every design but
-- change none (Design Ownership, Administrator Access to Designs). Clients write only the
-- name, shape, curve and values; the guitar type only when creating. The owner and the
-- timestamps stay server-controlled.
alter table public.guitar_designs enable row level security;

create policy "Owners and administrators read designs" on public.guitar_designs
  for select to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy "Owners create their designs" on public.guitar_designs
  for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners change their designs" on public.guitar_designs
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "Owners delete their designs" on public.guitar_designs
  for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on table public.guitar_designs from public, anon, authenticated, service_role;
grant select on table public.guitar_designs to authenticated, service_role;
grant insert (name, guitar_type, body_shape, curve,
              body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
              upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
              soundhole_diameter_mm, soundhole_position_mm,
              scale_length_mm, body_join_fret, fret_count, nut_width_mm, fretboard_width_12_mm,
              comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
              headstock_length_mm, headstock_width_mm)
  on table public.guitar_designs to authenticated;
grant update (name, body_shape, curve,
              body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
              upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
              soundhole_diameter_mm, soundhole_position_mm,
              scale_length_mm, body_join_fret, fret_count, nut_width_mm, fretboard_width_12_mm,
              comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
              headstock_length_mm, headstock_width_mm)
  on table public.guitar_designs to authenticated;
grant delete on table public.guitar_designs to authenticated;
