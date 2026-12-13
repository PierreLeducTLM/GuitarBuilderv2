// @vitest-environment node
import { guitarModel, newDesignValues } from "@gb/geometry";
import { describe, expect, it } from "vitest";
import { DEFAULT_VIEW, PLAYING_ROLL, presetCamera, VIEW_PRESETS } from "./views";

const model = guitarModel(newDesignValues("steel_string", "orchestra"));
const fov = 28;
const distance = (p: { position: readonly number[]; target: readonly number[] }) =>
  Math.hypot(...p.position.map((v, i) => v - (p.target[i] ?? 0)));

describe("preset views", () => {
  it("offers eight presets and opens on Three-quarter", () => {
    expect(VIEW_PRESETS).toEqual([
      "front",
      "threeQuarter",
      "side",
      "back",
      "headstock",
      "bridge",
      "rosette",
      "playing",
    ]);
    expect(DEFAULT_VIEW).toBe("threeQuarter");
  });

  it("looks at the whole guitar from the front, the side and the back", () => {
    const front = presetCamera(model, "front", fov, 1.5);
    // From the tail (Y = −492) to the end of the headstock, the centre lies between.
    expect(front.target[1]).toBeGreaterThan(-492);
    expect(front.target[1]).toBeLessThan(model.headstockPoint(0, 175, 0)[1] * -1);
    expect(front.position[0]).toBeCloseTo(front.target[0], 9);
    expect(front.position[2]).toBeGreaterThan(1000);
    expect(presetCamera(model, "back", fov, 1.5).position[2]).toBeLessThan(-1000);
    expect(presetCamera(model, "side", fov, 1.5).position[0]).toBeGreaterThan(1000);
  });

  it("frames the headstock and the bridge from the bass side, close up", () => {
    const head = presetCamera(model, "headstock", fov, 1.5);
    const bridge = presetCamera(model, "bridge", fov, 1.5);
    expect(head.position[0]).toBeLessThan(head.target[0]);
    expect(bridge.position[0]).toBeLessThan(bridge.target[0]);
    expect(head.target[1]).toBeGreaterThan(-model.nut.y);
    expect(bridge.target[1]).toBeCloseTo(-(model.bridge.y + model.bridge.depth / 2), 9);
    const whole = distance(presetCamera(model, "front", fov, 1.5));
    expect(distance(head)).toBeLessThan(whole / 2);
    expect(distance(bridge)).toBeLessThan(whole / 2);
  });

  it("frames every headstock shape by its full length", () => {
    const paddle = presetCamera(model, "headstock", fov, 1.5);
    for (const shape of [
      { headstockShape: "crowned" as const },
      {
        headstockShape: "traced" as const,
        headstockOutline: [
          [0.6, 0.01],
          [1, 0.16],
          [0.9, 0.9],
          [0, 1],
        ] as [number, number][],
      },
    ]) {
      const other = guitarModel({ ...newDesignValues("steel_string", "orchestra"), ...shape });
      const camera = presetCamera(other, "headstock", fov, 1.5);
      expect(distance(camera)).toBeCloseTo(distance(paddle), 6);
      expect(camera.target[1]).toBeCloseTo(paddle.target[1], 6);
    }
  });

  it("moves back on a narrow (phone) view so the guitar still fits", () => {
    const wide = distance(presetCamera(model, "front", fov, 1.5));
    const narrow = distance(presetCamera(model, "front", fov, 0.3));
    expect(narrow).toBeGreaterThan(wide);
  });

  it("frames the rosette close up, on the soundhole (view-presets)", () => {
    const rosette = presetCamera(model, "rosette", fov, 0.6);
    expect(rosette.roll).toBe(0);
    expect(rosette.target).toEqual([0, -model.soundhole.cy, 0]);
    // Nearly straight on, from in front of the top.
    expect(rosette.position[2]).toBeGreaterThan(rosette.target[2]);
    const outer = Math.max(...model.rosette.map((ring) => ring.outer));
    // Its outer edge, 1.3 times over, fits the view's width and height.
    const half = Math.tan((fov * Math.PI) / 180 / 2);
    const across = distance(rosette) * half * 0.6;
    expect(across).toBeGreaterThanOrEqual(outer * 1.3 - 1e-6);
    expect(distance(rosette)).toBeLessThan(distance(presetCamera(model, "front", fov, 0.6)) / 2);
  });

  it("frames a larger rosette from a photo further away", () => {
    const photo = { ...model, photoRosette: { inner: model.soundhole.r, outer: 80 } };
    expect(distance(presetCamera(photo, "rosette", fov, 1))).toBeGreaterThan(
      distance(presetCamera(model, "rosette", fov, 1)),
    );
  });

  it("lays the guitar down for the playing position, the neck right and slightly up", () => {
    const playing = presetCamera(model, "playing", fov, 1.5);
    expect(playing.roll).toBeCloseTo((-78 * Math.PI) / 180, 12);
    expect(playing.roll).toBe(PLAYING_ROLL);
    // The neck (+Y) turned by the roll points right and 12° up.
    const neck = [-Math.sin(PLAYING_ROLL), Math.cos(PLAYING_ROLL)];
    expect(neck[0]).toBeGreaterThan(0.97);
    expect((Math.atan2(neck[1] ?? 0, neck[0] ?? 0) * 180) / Math.PI).toBeCloseTo(12, 9);
    // The camera faces the top, and the guitar's middle turned with it.
    expect(playing.position[2]).toBeGreaterThan(1000);
    const front = presetCamera(model, "front", fov, 1.5);
    const [x, y] = front.target;
    expect(playing.target[0]).toBeCloseTo(
      x * Math.cos(PLAYING_ROLL) - y * Math.sin(PLAYING_ROLL),
      9,
    );
    expect(playing.target[1]).toBeCloseTo(
      x * Math.sin(PLAYING_ROLL) + y * Math.cos(PLAYING_ROLL),
      9,
    );
    // Every other preset stands the guitar upright.
    for (const preset of VIEW_PRESETS.filter((p) => p !== "playing")) {
      expect(presetCamera(model, preset, fov, 1.5).roll).toBe(0);
    }
  });

  it("fits the lying guitar across a narrow view's width", () => {
    const wide = distance(presetCamera(model, "playing", fov, 2));
    const narrow = distance(presetCamera(model, "playing", fov, 0.5));
    expect(narrow).toBeGreaterThan(wide * 3);
  });
});
