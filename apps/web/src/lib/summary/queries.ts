import "server-only";
import type { WoodInputs } from "@gb/dsp";
import { WOOD_SLOTS, type WoodSlot } from "@gb/geometry";
import type { BuildDetailData } from "@/lib/builds/types";
import { isUuid } from "@/lib/builds/validation";
import { getDesign } from "@/lib/designs/queries";
import { isSpecies, type Species } from "@/lib/parts/catalog";
import { createClient } from "@/lib/supabase/server";
import type { SummarySource } from "./figures";
import { rowToSummary, SUMMARY_COLUMNS } from "./stored";
import type { StoredSummary } from "./types";

/** A build's summary as its reader may see it; null without one, "failed" when unreadable. */
export async function getSummary(buildId: string): Promise<StoredSummary | null | "failed"> {
  if (!isUuid(buildId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("build_summaries")
    .select(SUMMARY_COLUMNS)
    .eq("build_id", buildId)
    .maybeSingle();
  if (error) return "failed";
  return data ? (rowToSummary(data) ?? "failed") : null;
}

/** The workshop name of the owner's most recently saved summary (Editing a Summary). */
export async function lastWorkshop(userId: string): Promise<string> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("build_summaries")
    .select("workshop")
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false })
    .limit(1);
  return data?.[0]?.workshop ?? "";
}

/** Everything a summary of the user's own build is made from, with the user's own access. */
export async function summarySource(build: BuildDetailData): Promise<SummarySource> {
  const design = build.designId ? await getDesign(build.designId) : null;
  const woods: Partial<Record<WoodSlot, Species>> = {};
  let topPanel: WoodInputs | null = null;
  if (design && Object.values(design.woods).some((part) => part !== null)) {
    const supabase = await createClient();
    const { data: parts } = await supabase
      .from("parts")
      .select("id, species, wood_panel_id")
      .eq("owner_id", build.ownerId);
    const partOf = (slot: WoodSlot) => parts?.find((part) => part.id === design.woods[slot]);
    for (const slot of WOOD_SLOTS) {
      const species = partOf(slot)?.species;
      if (isSpecies(species)) woods[slot] = species;
    }
    const panelId = partOf("top")?.wood_panel_id;
    if (panelId) {
      const { data: panel } = await supabase
        .from("wood_panels")
        .select(
          "sample_length_mm, sample_width_mm, sample_thickness_mm, sample_mass_g, freq_longitudinal_hz, freq_cross_grain_hz, freq_diagonal_hz, plate_length_mm, plate_width_mm, stiffness_parameter",
        )
        .eq("id", panelId)
        .maybeSingle();
      if (panel) {
        topPanel = {
          lengthMm: panel.sample_length_mm,
          widthMm: panel.sample_width_mm,
          thicknessMm: panel.sample_thickness_mm,
          massG: panel.sample_mass_g,
          fLongHz: panel.freq_longitudinal_hz,
          fCrossHz: panel.freq_cross_grain_hz,
          fDiagHz: panel.freq_diagonal_hz,
          plateLengthMm: panel.plate_length_mm,
          plateWidthMm: panel.plate_width_mm,
          stiffness: panel.stiffness_parameter,
        };
      }
    }
  }
  return {
    guitarType: build.guitarType,
    boboNeck: build.boboNeck,
    sequenceState: build.sequenceState,
    design,
    topPanel,
    woods,
  };
}
