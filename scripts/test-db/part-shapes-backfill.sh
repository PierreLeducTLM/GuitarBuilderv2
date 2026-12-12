#!/usr/bin/env bash
# Part shapes backfill (guitar-design: Persisted Design Attributes, "Designs stored before
# part shapes existed"). A pgTAP file only sees the migrated schema, so this replays the real
# migration on designs stored without part shapes: in one transaction that is rolled back,
# it removes the new columns, stores a steel-string and a classical design with an old
# last-change time, runs the migration file, and checks each design's shapes and timestamps.
#
# Usage: part-shapes-backfill.sh <postgres connection URL>
set -euo pipefail

URL="${1:?usage: part-shapes-backfill.sh <postgres connection URL>}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION="$(ls "$ROOT"/supabase/migrations/*_part_shapes.sql)"
OWNER="e0000000-0000-4000-8000-00000000000f"

result="$(psql -X -q -t -A -v ON_ERROR_STOP=1 "$URL" <<SQL
begin;
alter table public.guitar_designs
  drop column headstock_shape, drop column headstock_outline, drop column bridge_shape;
drop function public.headstock_outline_is_valid(jsonb);
insert into auth.users (id, email) values ('$OWNER', 'part-shapes-backfill@test.invalid');
insert into public.guitar_designs (owner_id, name, guitar_type, body_shape, curve,
  body_length_mm, upper_bout_width_mm, waist_width_mm, lower_bout_width_mm,
  upper_bout_position_mm, waist_position_mm, lower_bout_position_mm,
  soundhole_diameter_mm, soundhole_position_mm, scale_length_mm, body_join_fret, fret_count,
  nut_width_mm, fretboard_width_12_mm, comp_treble_mm, comp_bass_mm, saddle_spacing_mm,
  headstock_length_mm, headstock_width_mm, depth_neck_mm, depth_tail_mm, created_at, updated_at)
select '$OWNER', 'backfill-' || kind, kind, 'orchestra',
  '{"shoulder": [0.78, 0.62], "upperWaist": [0.55, 0.45], "lowerWaist": [0.46, 0.6], "tail": [0.64, 0.72]}',
  492, 286, 238, 381, 95, 188, 352, 100, 146, 645.2, 14, 20, 44.5, 57, 2.0, 4.5, 57, 175, 76, 92, 105,
  '2025-01-01T00:00:00Z', '2025-01-02T00:00:00Z'
  from unnest(array['classical', 'steel_string']) as kind;
\i $MIGRATION
select string_agg(format('%s %s/%s/%s %s', guitar_type, headstock_shape, bridge_shape,
                         coalesce(headstock_outline::text, 'none'),
                         updated_at = '2025-01-02T00:00:00Z'), ', ' order by guitar_type)
  from public.guitar_designs where owner_id = '$OWNER';
rollback;
SQL
)"
expected="classical paddle/rectangle/none t, steel_string paddle/belly/none t"
if [[ "$result" != "$expected" ]]; then
  echo "part shapes backfill: expected '$expected', got '$result'" >&2
  exit 1
fi
echo "part shapes backfill: ok ($result)"
