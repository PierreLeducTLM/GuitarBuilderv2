import "server-only";
import type { Tables } from "@gb/db";
import { outlinePath } from "@gb/geometry";
import { isUuid } from "@/lib/builds/validation";
import { createClient } from "@/lib/supabase/server";
import { DESIGN_COLUMNS, rowToDesign } from "./columns";
import type { DesignSummary, StoredDesign } from "./types";

type DesignRow = Tables<"guitar_designs">;

/** Room around a card's outline thumbnail, mm. */
const THUMBNAIL_PAD = 10;

/** A library card from a stored design (guitar-design: Designs List). */
export function summarize(design: StoredDesign): DesignSummary {
  const { values } = design;
  const half = Math.max(values.upperBoutWidth, values.lowerBoutWidth) / 2 + THUMBNAIL_PAD;
  return {
    id: design.id,
    name: design.name,
    guitarType: design.guitarType,
    bodyShape: design.bodyShape,
    bodyLength: values.bodyLength,
    lowerBoutWidth: values.lowerBoutWidth,
    scaleLength: values.scaleLength,
    outline: outlinePath({ ...values, curve: design.curve }),
    outlineBox: [-half, -THUMBNAIL_PAD, 2 * half, values.bodyLength + 2 * THUMBNAIL_PAD],
    updatedAt: design.updatedAt,
  };
}

/**
 * The signed-in user's own designs, most recently changed first. The owner filter is
 * explicit: administrators may read every design, but their library shows only their
 * own (guitar-design: Administrator Access to Designs). Returns null when the query fails.
 */
export async function listOwnDesigns(userId: string): Promise<DesignSummary[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guitar_designs")
    .select(DESIGN_COLUMNS)
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false });
  if (error || !data) return null;
  const summaries: DesignSummary[] = [];
  for (const row of data as unknown as DesignRow[]) {
    const design = rowToDesign(row);
    if (design) summaries.push(summarize(design));
  }
  return summaries;
}

/** One design the user may read, or null when it does not exist or is not readable. */
export async function getDesign(id: string): Promise<StoredDesign | null> {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guitar_designs")
    .select(DESIGN_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return rowToDesign(data as unknown as DesignRow);
}
