import { newDesignValues } from "@gb/geometry";
import { describe, expect, it, vi } from "vitest";
import { designInsert } from "@/lib/designs/columns";
import { readStoryGuitar, storySigningKey } from "./guitar";

const om = newDesignValues("steel_string", "orchestra");
/** The design as get_story_guitar returns it: a row without id, owner, name or part ids. */
const DESIGN = {
  ...designInsert({
    name: "",
    guitarType: "steel_string",
    bodyShape: "orchestra",
    curve: om.curve,
    values: om,
  }),
  no_pickguard: false,
};
delete (DESIGN as Record<string, unknown>).name;

const ROSETTE = {
  kind: "rosette",
  photo: "2.jpg",
  size: [1000, 800],
  centre: [500, 400],
  inner: 300,
  outer: 400,
  diameter: 120,
};
const PICKGUARD = {
  kind: "pickguard",
  photo: "3.jpg",
  size: [600, 900],
  outline: [
    [10, 10],
    [500, 40],
    [550, 800],
  ],
  length: 150,
};
const PARTS = [
  { slot: "top", partId: "t", species: "spruce", pieces: 2, photo: "1.jpg", motif: null },
  { slot: "neck", partId: "n", species: "mahogany", pieces: 1, photo: null, motif: null },
  { slot: "rosette", partId: "r", species: null, pieces: 1, photo: "2.jpg", motif: ROSETTE },
  { slot: "pickguard", partId: "p", species: null, pieces: 1, photo: "3.jpg", motif: PICKGUARD },
];

/** Signs every path as https://signed/<path>. */
const signAll = vi.fn(
  async (paths: readonly string[]) => new Map(paths.map((p) => [p, `https://signed/${p}`])),
);

describe("readStoryGuitar", () => {
  it("maps the design, woods and trim, signing only the photos the model shows", async () => {
    signAll.mockClear();
    const guitar = await readStoryGuitar({ design: DESIGN, parts: PARTS }, signAll);
    expect(signAll).toHaveBeenCalledWith(["t/1.jpg", "r/2.jpg", "p/3.jpg"]);
    expect(guitar?.design.scaleLength).toBe(om.scaleLength);
    expect(guitar?.design.guitarType).toBe("steel_string");
    expect(guitar?.design.bridgeShape).toBe("belly");
    expect(guitar?.design.neckDetails).toBeDefined();
    expect(guitar?.woods).toEqual({
      top: { species: "spruce", pieces: 2, photo: "https://signed/t/1.jpg" },
      neck: { species: "mahogany", pieces: 1, photo: null },
    });
    expect(guitar?.trim.rosette?.photo).toBe("https://signed/r/2.jpg");
    expect(guitar?.trim.rosette?.motif.kind).toBe("rosette");
    expect(guitar?.trim.pickguard?.photo).toBe("https://signed/p/3.jpg");
    expect(guitar?.trim.noPickguard).toBe(false);
  });

  it("shows the species when the photos cannot be signed", async () => {
    const guitar = await readStoryGuitar({ design: DESIGN, parts: PARTS }, async () => {
      throw new Error("no key");
    });
    expect(guitar?.woods.top).toEqual({ species: "spruce", pieces: 2, photo: null });
    expect(guitar?.trim.rosette).toBeNull();
    expect(guitar?.trim.pickguard).toBeNull();
  });

  it("drops a pickguard on a design without one, and marks that do not hold", async () => {
    const guitar = await readStoryGuitar(
      {
        design: { ...DESIGN, no_pickguard: true },
        parts: [
          ...PARTS.slice(0, 2),
          { ...PARTS[2], motif: { ...ROSETTE, kind: "pickguard" } },
          PARTS[3],
        ],
      },
      signAll,
    );
    expect(guitar?.trim.rosette).toBeNull();
    expect(guitar?.trim.pickguard).toBeNull();
  });

  it("refuses an answer that is not a steel-string guitar", async () => {
    expect(await readStoryGuitar(null, signAll)).toBeNull();
    expect(await readStoryGuitar({ design: DESIGN }, signAll)).toBeNull();
    expect(
      await readStoryGuitar(
        { design: { ...DESIGN, guitar_type: "classical" }, parts: [] },
        signAll,
      ),
    ).toBeNull();
    expect(
      await readStoryGuitar({ design: { ...DESIGN, curve: null }, parts: [] }, signAll),
    ).toBeNull();
  });

  it("signs nothing when no part has a photo", async () => {
    signAll.mockClear();
    const guitar = await readStoryGuitar({ design: DESIGN, parts: [PARTS[1]] }, signAll);
    expect(signAll).not.toHaveBeenCalled();
    expect(guitar?.woods).toEqual({ neck: { species: "mahogany", pieces: 1, photo: null } });
  });
});

describe("storySigningKey", () => {
  it("prefers the secret key, accepts the legacy one, and is null without either", () => {
    expect(
      storySigningKey({ SUPABASE_SECRET_KEY: " sb_secret ", SUPABASE_SERVICE_ROLE_KEY: "legacy" }),
    ).toBe("sb_secret");
    expect(storySigningKey({ SUPABASE_SERVICE_ROLE_KEY: "legacy" })).toBe("legacy");
    expect(storySigningKey({ NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" })).toBeNull();
  });
});
