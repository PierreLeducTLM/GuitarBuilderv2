import { describe, expect, it } from "vitest";
import { bridgeRect, fretboard, headstock, nutPosition, saddleLine } from "./neck.ts";
import { outlinePath } from "./outline.ts";
import {
  bodyTemplate,
  columnLetter,
  markOnTile,
  neckTemplate,
  PAPER_SIZES,
  type Tiling,
  tileSheets,
} from "./templates.ts";
import { classical, dreadnought, orchestra } from "./test-support/designs.ts";

/** Every point of the box is printed on some page. */
function covers(tiling: Tiling, box: { x: number; y: number; width: number; height: number }) {
  const first = tiling.tiles[0]?.area;
  const last = tiling.tiles.at(-1)?.area;
  if (!first || !last) return false;
  return (
    first.x <= box.x &&
    first.y <= box.y &&
    last.x + last.width >= box.x + box.width &&
    last.y + last.height >= box.y + box.height
  );
}

describe("Page Tiling", () => {
  it("prints a drawing that fits the printable area on one page", () => {
    const box = { x: 0, y: 0, width: 190, height: 277 };
    const tiling = tileSheets(box, "a4");
    expect(tiling.orientation).toBe("portrait");
    expect(tiling.tiles).toEqual([
      { column: 0, row: 0, label: "A1", area: { x: 0, y: 0, width: 190, height: 277 } },
    ]);
    expect(tiling.marks).toEqual([]);
  });

  it("adds a page for one millimetre more, and keeps portrait on a tie", () => {
    const tiling = tileSheets({ x: 0, y: 0, width: 191, height: 277 }, "a4");
    expect(tiling.orientation).toBe("portrait");
    expect([tiling.columns, tiling.rows]).toEqual([2, 1]);
  });

  it("chooses the orientation that needs fewer pages", () => {
    const tiling = tileSheets({ x: 0, y: 0, width: 270, height: 150 }, "a4");
    expect(tiling.orientation).toBe("landscape");
    expect(tiling.sheet).toEqual({ width: 297, height: 210 });
    expect(tiling.tiles).toHaveLength(1);
  });

  it("tiles a dreadnought body on A4: 3 columns by 2 rows, centred, overlapping 10 mm", () => {
    const box = bodyTemplate(dreadnought()).box;
    expect(box).toEqual({ x: -208.5, y: -10, width: 417, height: 528 });
    const tiling = tileSheets(box, "a4");
    expect(tiling.orientation).toBe("portrait");
    expect([tiling.columns, tiling.rows]).toEqual([3, 2]);
    expect(tiling.tiles.map((t) => t.label)).toEqual(["A1", "B1", "C1", "A2", "B2", "C2"]);
    expect(tiling.tiles[0]?.area).toEqual({ x: -275, y: -18, width: 190, height: 277 });
    expect(tiling.tiles[1]?.area.x).toBe(-95);
    expect(tiling.tiles[3]?.area.y).toBe(249);
    expect(covers(tiling, box)).toBe(true);
    // 2 overlaps across × 2 rows, 1 overlap down × 3 columns, and 2 crossings.
    expect(tiling.marks).toHaveLength(9);
    expect(tiling.marks[0]).toEqual([-90, 120.5]);
  });

  it("prints every registration cross on at least two pages", () => {
    for (const paper of ["a4", "letter"] as const) {
      const tiling = tileSheets(bodyTemplate(classical()).box, paper);
      for (const mark of tiling.marks) {
        const pages = tiling.tiles.filter((tile) => markOnTile(mark, tile, 4));
        expect(pages.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("tiles a half dreadnought body on Letter in landscape, 1 column by 3 rows", () => {
    const box = bodyTemplate(dreadnought(), { half: true }).box;
    expect(box).toEqual({ x: -10, y: -10, width: 218.5, height: 528 });
    const tiling = tileSheets(box, "letter");
    expect(tiling.orientation).toBe("landscape");
    expect(tiling.sheet).toEqual({ width: 279.4, height: 215.9 });
    expect([tiling.columns, tiling.rows]).toEqual([1, 3]);
    expect(covers(tiling, box)).toBe(true);
  });

  it("tiles the neck on 3 portrait pages of either paper", () => {
    for (const paper of ["a4", "letter"] as const) {
      const tiling = tileSheets(neckTemplate(orchestra()).box, paper);
      expect([tiling.orientation, tiling.columns, tiling.rows]).toEqual(["portrait", 1, 3]);
    }
  });

  it("knows A4 and Letter", () => {
    expect(PAPER_SIZES.a4).toEqual({ width: 210, height: 297 });
    expect(PAPER_SIZES.letter).toEqual({ width: 215.9, height: 279.4 });
  });

  it("letters the columns", () => {
    expect([0, 1, 25, 26, 27].map(columnLetter)).toEqual(["A", "B", "Z", "AA", "AB"]);
  });
});

describe("Body Template", () => {
  const d = orchestra();
  const t = bodyTemplate(d);

  it("draws the outline, soundhole, bridge and saddle from the geometry", () => {
    expect(t.half).toBe(false);
    expect(t.outline).toBe(outlinePath(d));
    expect(t.soundhole).toEqual({ cx: 0, cy: 146, r: 50 });
    expect(t.bridge).toEqual(bridgeRect(d));
    expect(t.saddle).toEqual(saddleLine(d));
    expect(t.centreline).toEqual({ from: [0, 0], to: [0, 492] });
  });

  it("marks the bout and waist widths at their positions", () => {
    expect(t.stations).toEqual([
      { which: "upperBoutWidth", value: 286, line: { from: [-143, 95], to: [143, 95] } },
      { which: "waistWidth", value: 238, line: { from: [-119, 188], to: [119, 188] } },
      { which: "lowerBoutWidth", value: 381, line: { from: [-190.5, 352], to: [190.5, 352] } },
    ]);
  });

  it("draws the fretboard from the neck end to its end", () => {
    const board = fretboard(d);
    const half = board.widthAtNeckEnd / 2;
    expect(t.fretboard).toEqual([[-half, 0], [half, 0], board.corners[2], board.corners[3]]);
  });

  it("pads the drawing by 10 mm, and a half template starts at the centreline", () => {
    expect(t.box).toEqual({ x: -200.5, y: -10, width: 401, height: 512 });
    expect(bodyTemplate(d, { half: true }).box).toEqual({
      x: -10,
      y: -10,
      width: 210.5,
      height: 512,
    });
  });
});

describe("Neck Template", () => {
  const d = classical();
  const t = neckTemplate(d);

  it("draws every fret across the fretboard and the nut at its position", () => {
    expect(t.frets).toHaveLength(d.fretCount);
    const twelfth = t.frets[11];
    expect(twelfth?.n).toBe(12);
    // A 650 mm scale: the 12th fret is 325.00 mm from the nut, at the neck end.
    expect(twelfth?.line.from[1]).toBeCloseTo(0, 9);
    expect(twelfth?.line.to[0] ?? 0).toBeCloseTo(d.fretboardWidth12 / 2, 9);
    expect(t.nut.from[1]).toBe(nutPosition(d));
    expect(t.headstock).toEqual(headstock(d));
  });

  it("spans the headstock tip to the fretboard end, padded by 10 mm", () => {
    const top = Math.min(...headstock(d).map((p) => p[1]));
    const end = fretboard(d).endPosition;
    expect(t.box.y).toBeCloseTo(top - 10, 9);
    expect(t.box.y + t.box.height).toBeCloseTo(end + 10, 9);
    expect(t.box.width).toBe(d.headstockWidth + 20);
    expect(t.centreline).toEqual({ from: [0, top], to: [0, end] });
  });
});
