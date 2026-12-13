import "server-only";
import { PART_PHOTOS_BUCKET, partPhotoPath, type Tables } from "@gb/db";
import { TRIM_SLOTS, type TrimSlot } from "@gb/geometry";
import { isUuid } from "@/lib/builds/validation";
import { createClient } from "@/lib/supabase/server";
import { isWoodCategory, WOOD_CATEGORIES } from "./catalog";
import { PART_COLUMNS, rowToPart, type StoredPart } from "./form";
import type { PanelOption, PartPhoto, PartSummary, TrimPart, WoodPart } from "./types";

type PartRow = Tables<"parts">;

/** How long a signed photo link stays valid (parts-inventory: Private Photo Storage). */
export const SIGNED_LINK_SECONDS = 3600;

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Signed links for stored photo paths; a path that cannot be signed maps to nothing. */
async function signedLinks(supabase: Supabase, paths: string[]): Promise<Map<string, string>> {
  const links = new Map<string, string>();
  if (paths.length === 0) return links;
  const { data } = await supabase.storage
    .from(PART_PHOTOS_BUCKET)
    .createSignedUrls(paths, SIGNED_LINK_SECONDS);
  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) links.set(entry.path, entry.signedUrl);
  }
  return links;
}

/**
 * The signed-in user's parts, most recently changed first, each with a signed link to
 * its cover (its first photo). Returns null when the query fails (Parts List Loading).
 */
export async function listOwnParts(userId: string): Promise<PartSummary[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("parts")
    .select(PART_COLUMNS)
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false });
  if (error || !data) return null;
  const stored = (data as unknown as PartRow[])
    .map(rowToPart)
    .filter((part): part is StoredPart => part !== null);
  const covers = stored.flatMap((part) =>
    part.photos[0] ? [partPhotoPath(part.id, part.photos[0])] : [],
  );
  const links = await signedLinks(supabase, covers);
  return stored.map((part) => ({
    ...part,
    coverUrl: part.photos[0] ? (links.get(partPhotoPath(part.id, part.photos[0])) ?? null) : null,
  }));
}

/** One of the user's parts with signed links to its photos, or null when it is not readable. */
export async function getPart(
  id: string,
): Promise<{ part: StoredPart; photos: PartPhoto[] } | null> {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("parts")
    .select(PART_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  const part = rowToPart(data as unknown as PartRow);
  if (!part) return null;
  const links = await signedLinks(
    supabase,
    part.photos.map((name) => partPhotoPath(part.id, name)),
  );
  return {
    part,
    photos: part.photos.map((name) => ({
      name,
      url: links.get(partPhotoPath(part.id, name)) ?? null,
    })),
  };
}

/** The user's own wood panels, newest first, for the panel picker (Wood Panel Link). */
export async function listPanelOptions(userId: string): Promise<PanelOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wood_panels")
    .select("id, name, target_thickness_mm")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    targetThickness: row.target_thickness_mm,
  }));
}

/**
 * The user's own wood parts, by name, for the designer's Woods group (design-woods), each
 * with a signed link to its cover photo.
 */
export async function listWoodParts(userId: string): Promise<WoodPart[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("parts")
    .select(PART_COLUMNS)
    .eq("owner_id", userId)
    .in("category", [...WOOD_CATEGORIES])
    .order("name", { ascending: true });
  if (error || !data) return [];
  const parts = (data as unknown as PartRow[]).flatMap((row) => {
    const part = rowToPart(row);
    return part && isWoodCategory(part.category) ? [{ ...part, category: part.category }] : [];
  });
  // The cover photo of each part, for the 3D view (design-woods: Part Photos on the Model).
  const cover = (part: StoredPart) =>
    part.photos[0] ? partPhotoPath(part.id, part.photos[0]) : null;
  const links = await signedLinks(
    supabase,
    parts.flatMap((part) => cover(part) ?? []),
  );
  return parts.map((part) => {
    const path = cover(part);
    return {
      id: part.id,
      name: part.name,
      category: part.category,
      species: part.species,
      length: part.length,
      width: part.width,
      thickness: part.thickness,
      pieces: part.pieces,
      photoUrl: path ? (links.get(path) ?? null) : null,
    };
  });
}

/**
 * The user's own Rosette and Pickguard parts, by name, for the designer's "Rosette and
 * pickguard" group (design-trim), each prepared one with a signed link to its marked photo.
 */
export async function listTrimParts(userId: string): Promise<TrimPart[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("parts")
    .select(PART_COLUMNS)
    .eq("owner_id", userId)
    .in("category", [...TRIM_SLOTS])
    .order("name", { ascending: true });
  if (error || !data) return [];
  const parts = (data as unknown as PartRow[]).flatMap((row) => {
    const part = rowToPart(row);
    return part && (TRIM_SLOTS as readonly string[]).includes(part.category) ? [part] : [];
  });
  const marked = (part: StoredPart) =>
    part.motif ? partPhotoPath(part.id, part.motif.photo) : null;
  const links = await signedLinks(
    supabase,
    parts.flatMap((part) => marked(part) ?? []),
  );
  return parts.map((part) => {
    const path = marked(part);
    return {
      id: part.id,
      name: part.name,
      category: part.category as TrimSlot,
      motif: part.motif,
      photoUrl: path ? (links.get(path) ?? null) : null,
    };
  });
}
