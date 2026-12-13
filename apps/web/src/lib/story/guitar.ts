// The guitar a shared story shows, read from get_story_guitar (build-story-sharing:
// Anonymous Guitar Access). The design row has no id, owner, name, dates or part ids; each
// part the model shows has its slot, species, pieces, id, marks and one photo name, which
// the server signs (see guitarServer.ts).
import { partPhotoPath, type Tables } from "@gb/db";
import {
  type Design,
  type PickguardMotif,
  type RosetteMotif,
  readMotif,
  WOOD_SLOTS,
  type WoodSlot,
} from "@gb/geometry";
import { rowToDesign } from "@/lib/designs/columns";
import type { ModelTrim, WoodChoice, WoodChoices } from "@/lib/designs/model3d/woods";
import { isSpecies } from "@/lib/parts/catalog";
import { isRecord } from "@/lib/sequence/state";

/** What the story's photos and 3D viewer need: the model's design, woods and trim. */
export interface StoryGuitar {
  design: Design;
  woods: WoodChoices;
  trim: ModelTrim;
}

/** Signs part photo paths; answers a link for each path it could sign. */
export type SignPhotos = (paths: readonly string[]) => Promise<ReadonlyMap<string, string>>;

interface GuitarPart {
  slot: string;
  partId: string;
  species: unknown;
  pieces: unknown;
  photo: string | null;
  motif: unknown;
}

const TRIM = ["rosette", "pickguard"] as const;
type TrimKind = (typeof TRIM)[number];

const isWoodSlot = (slot: string): slot is WoodSlot =>
  (WOOD_SLOTS as readonly string[]).includes(slot);
const isTrimKind = (slot: string): slot is TrimKind => (TRIM as readonly string[]).includes(slot);

function readPart(value: unknown): GuitarPart | null {
  if (!isRecord(value) || typeof value.slot !== "string" || typeof value.partId !== "string") {
    return null;
  }
  return {
    slot: value.slot,
    partId: value.partId,
    species: value.species,
    pieces: value.pieces,
    photo: typeof value.photo === "string" ? value.photo : null,
    motif: value.motif,
  };
}

const pathOf = (part: GuitarPart) => (part.photo ? partPhotoPath(part.partId, part.photo) : null);

/**
 * The guitar in get_story_guitar's answer, its photos signed by `sign`; null when the
 * answer is not a valid guitar. A photo that could not be signed is left out, so the
 * model shows the species (design-woods: Part Photos on the Model).
 */
export async function readStoryGuitar(
  data: unknown,
  sign: SignPhotos,
): Promise<StoryGuitar | null> {
  if (!isRecord(data) || !isRecord(data.design) || !Array.isArray(data.parts)) return null;
  const row = {
    ...data.design,
    id: "story",
    owner_id: "",
    name: "",
    created_at: "",
    updated_at: "",
  } as unknown as Tables<"guitar_designs">;
  const stored = rowToDesign(row);
  if (!stored || stored.guitarType !== "steel_string") return null;

  const parts = data.parts.flatMap((value) => readPart(value) ?? []);
  const paths = parts.flatMap((part) => pathOf(part) ?? []);
  let links: ReadonlyMap<string, string> = new Map();
  if (paths.length > 0) {
    try {
      links = await sign(paths);
    } catch {
      links = new Map();
    }
  }
  const link = (part: GuitarPart) => {
    const path = pathOf(part);
    return path ? (links.get(path) ?? null) : null;
  };

  const woods: Partial<Record<WoodSlot, WoodChoice>> = {};
  let rosette: ModelTrim["rosette"] = null;
  let pickguard: ModelTrim["pickguard"] = null;
  for (const part of parts) {
    if (isWoodSlot(part.slot)) {
      woods[part.slot] = {
        species: typeof part.species === "string" && isSpecies(part.species) ? part.species : null,
        pieces: part.pieces === 2 ? 2 : 1,
        photo: link(part),
      };
    } else if (isTrimKind(part.slot) && part.photo) {
      const motif = readMotif(part.slot, [part.photo], part.motif);
      const photo = link(part);
      if (!motif || !photo) continue;
      if (part.slot === "rosette") rosette = { motif: motif as RosetteMotif, photo };
      else pickguard = { motif: motif as PickguardMotif, photo };
    }
  }
  const { noPickguard, noBackStrip, position } = stored.trim;
  return {
    design: {
      ...stored.values,
      guitarType: stored.guitarType,
      curve: stored.curve,
      ...stored.shapes,
      neckDetails: stored.neck,
    },
    woods,
    trim: {
      rosette,
      pickguard: noPickguard ? null : pickguard,
      position,
      noPickguard,
      noBackStrip,
    },
  };
}

/**
 * The server-only key that signs a shared guitar's part photos (story-guitar design 3):
 * Supabase's secret key, or the legacy service role key. Never NEXT_PUBLIC_.
 */
export function storySigningKey(
  env: Record<string, string | undefined> = process.env,
): string | null {
  return env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;
}
