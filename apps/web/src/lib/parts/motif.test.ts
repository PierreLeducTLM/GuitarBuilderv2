import { describe, expect, it } from "vitest";
import {
  isTrimCategory,
  keyboardOutlinePoint,
  keyboardRosetteMark,
  motifJson,
  NO_ROSETTE_MARKS,
  nextRosetteMark,
  nudge,
  pickguardMotif,
  rosetteMarksOf,
  rosetteMotif,
  rosetteRadii,
} from "./motif";

const PHOTOS = ["1700000000000_abcdefgh.jpg"];
const PHOTO = PHOTOS[0] as string;

describe("rosette marks", () => {
  const marks = {
    centre: [500, 400] as const,
    inner: [800, 400] as const,
    outer: [500, 0] as const,
  };

  it("are placed in order", () => {
    expect(nextRosetteMark(NO_ROSETTE_MARKS)).toBe("centre");
    expect(nextRosetteMark({ ...NO_ROSETTE_MARKS, centre: [1, 1] })).toBe("inner");
    expect(nextRosetteMark(marks)).toBeNull();
  });

  it("give the radii as distances from the centre", () => {
    expect(rosetteRadii(marks)).toEqual({ inner: 300, outer: 400 });
    expect(rosetteRadii(NO_ROSETTE_MARKS)).toBeNull();
  });

  it("make a motif only when it would be stored", () => {
    expect(rosetteMotif(PHOTO, PHOTOS, [1000, 800], marks, 120)).toEqual({
      kind: "rosette",
      photo: PHOTO,
      size: [1000, 800],
      neck: "top",
      centre: [500, 400],
      inner: 300,
      outer: 400,
      diameter: 120,
    });
    expect(rosetteMotif(PHOTO, PHOTOS, [1000, 800], marks, 120, "right")?.neck).toBe("right");
    expect(rosetteMotif(PHOTO, PHOTOS, [1000, 800], marks, null)).toBeNull();
    expect(rosetteMotif(PHOTO, PHOTOS, [1000, 800], marks, 300)).toBeNull();
    expect(rosetteMotif("other.jpg", PHOTOS, [1000, 800], marks, 120)).toBeNull();
  });

  it("come back from a stored motif", () => {
    const motif = rosetteMotif(PHOTO, PHOTOS, [1000, 800], marks, 120);
    expect(motif && rosetteMarksOf(motif)).toEqual({
      centre: [500, 400],
      inner: [800, 400],
      outer: [900, 400],
    });
  });

  it("are placed by keyboard in the middle, then to the right", () => {
    expect(keyboardRosetteMark(NO_ROSETTE_MARKS, [1000, 800])).toEqual([500, 400]);
    const centred = { ...NO_ROSETTE_MARKS, centre: [500, 400] as const };
    expect(keyboardRosetteMark(centred, [1000, 800])).toEqual([580, 400]);
    expect(keyboardRosetteMark({ ...centred, inner: [580, 400] }, [1000, 800])).toEqual([660, 400]);
  });
});

describe("pickguard points", () => {
  it("make a motif from 3 points or more", () => {
    const points = [
      [10, 10],
      [500, 40],
      [550, 800],
    ] as const;
    expect(pickguardMotif(PHOTO, PHOTOS, [600, 900], points, 150)?.outline).toEqual(points);
    expect(pickguardMotif(PHOTO, PHOTOS, [600, 900], points.slice(0, 2), 150)).toBeNull();
    expect(pickguardMotif(PHOTO, PHOTOS, [600, 900], points, 29)).toBeNull();
  });

  it("are placed by keyboard around the middle", () => {
    expect(keyboardOutlinePoint(0, [800, 800])).toEqual([400, 200]);
    expect(keyboardOutlinePoint(2, [800, 800])).toEqual([600, 400]);
  });
});

describe("helpers", () => {
  it("nudges a point on the photo", () => {
    expect(nudge([5, 5], "ArrowLeft", false, [10, 10])).toEqual([4, 5]);
    expect(nudge([5, 5], "ArrowDown", true, [10, 10])).toEqual([5, 10]);
    expect(nudge([5, 5], "a", false, [10, 10])).toBeNull();
  });

  it("knows the trim categories", () => {
    expect(isTrimCategory("rosette")).toBe(true);
    expect(isTrimCategory("pickguard")).toBe(true);
    expect(isTrimCategory("top")).toBe(false);
  });

  it("writes plain JSON", () => {
    const motif = pickguardMotif(
      PHOTO,
      PHOTOS,
      [600, 900],
      [
        [1, 2],
        [300, 4],
        [5, 600],
      ],
      100,
    );
    expect(motif && JSON.parse(JSON.stringify(motifJson(motif)))).toEqual(motif);
  });
});
