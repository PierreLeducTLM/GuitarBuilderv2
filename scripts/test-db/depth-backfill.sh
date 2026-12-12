#!/usr/bin/env bash
# Body depth backfill (guitar-design: Persisted Design Attributes, "Designs stored before
# depths existed"). A pgTAP file only sees the migrated schema, so this replays the real
# migration on designs stored without depths: in one transaction that is rolled back, it
# removes the depth columns, stores one design per shape with an old last-change time,
# runs the migration file, and checks each design's depths and timestamps.
#
# Usage: depth-backfill.sh <postgres connection URL>
set -euo pipefail

URL="${1:?usage: depth-backfill.sh <postgres connection URL>}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION="$(ls "$ROOT"/supabase/migrations/*_guitar_design_depths.sql)"
OWNER="e0000000-0000-4000-8000-00000000000e"

result="$(psql -X -q -t -A -v ON_ERROR_STOP=1 "$URL" <<SQL
begin;
alter table public.guitar_designs drop column depth_neck_mm, drop column depth_tail_mm;
insert into auth.users (id, email) values ('$OWNER', 'depth-backfill@test.invalid');
insert into public.guitar_designs (owner_id, name, guitar_type, body_shape, curve,
  body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
  upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
  soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
  nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
  headstock_length_mm, headstock_width_mm, created_at, updated_at)
select '$OWNER', 'backfill-' || shape, 'steel_string', shape,
  '{"shoulder": [0.78, 0.62], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}',
  492, 286, 238, 381, 95, 188, 352, 100, 146, 645.2, 14, 20, 44.5, 57, 2.0, 4.5, 57, 175, 76,
  '2025-01-01T00:00:00Z', '2025-01-02T00:00:00Z'
  from unnest(array['classical', 'orchestra', 'dreadnought']) as shape;
\i $MIGRATION
select string_agg(format('%s %s/%s %s', body_shape, depth_neck_mm, depth_tail_mm,
                         updated_at = '2025-01-02T00:00:00Z'), ', ' order by depth_tail_mm)
  from public.guitar_designs where owner_id = '$OWNER';
rollback;
SQL
)"
expected="classical 95/100 t, orchestra 92/105 t, dreadnought 100/124 t"
if [[ "$result" != "$expected" ]]; then
  echo "depth backfill: expected '$expected', got '$result'" >&2
  exit 1
fi
echo "depth backfill: ok ($result)"
