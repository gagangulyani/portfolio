import { describe, expect, it } from "vitest";
import { PRESETS, type WindowDef } from "./daylight";
import { lightVolume, roomBoxFor } from "./shaft";

// a hall window in the south wall, facing into the room (its normal points north, into the house)
const hallSouth: WindowDef = { center: [-1.75, 1.7, 3], width: 0.7, height: 1.6, normal: [0, 0, -1], floorY: 0 };
const landingNorth: WindowDef = { center: [1.65, 3.2 + 0.9 + 0.7, -5], width: 1.2, height: 1.4, normal: [0, 0, 1], floorY: 3.2 };
const box = roomBoxFor(hallSouth)!;
const len = (v: number[]) => Math.hypot(...v);

describe("roomBoxFor", () => {
  it("finds the room a window lets light into", () => {
    expect(box).toEqual({ x0: -2.5, x1: 2.5, z0: -5, z1: 3 });
    expect(roomBoxFor(landingNorth)).toEqual({ x0: -2.5, x1: 2.5, z0: -5, z1: -1.62 });
  });
});

describe("lightVolume", () => {
  it("has no light where the sun is on the other side of the window", () => {
    expect(lightVolume(landingNorth, PRESETS.golden.sunDir, null)).toBeNull();
    expect(lightVolume(hallSouth, [0.3, 1, -0.5], box)).toBeNull();
  });

  it("starts at the window's four corners", () => {
    const v = lightVolume(hallSouth, PRESETS.morning.sunDir, box)!;
    const xs = v.win.map((p) => p[0]).sort((a, b) => a - b);
    const ys = v.win.map((p) => p[1]).sort((a, b) => a - b);
    expect(xs[0]).toBeCloseTo(-2.1);
    expect(xs[3]).toBeCloseTo(-1.4);
    expect(ys[0]).toBeCloseTo(0.9);
    expect(ys[3]).toBeCloseTo(2.5);
    v.win.forEach((p) => expect(p[2]).toBeCloseTo(3));
  });

  it("carries each corner straight along the light", () => {
    const v = lightVolume(hallSouth, PRESETS.morning.sunDir, box)!;
    v.win.forEach((w, i) => {
      const step = v.end[i].map((e, k) => e - w[k]);
      const t = len(step);
      step.forEach((s, k) => expect(s / t).toBeCloseTo(v.dir[k]));
    });
  });

  it("stops each corner on the floor or at the room's walls, never past them (low golden sun)", () => {
    const v = lightVolume(hallSouth, PRESETS.golden.sunDir, box)!;
    v.end.forEach((e, i) => {
      expect(e[0]).toBeGreaterThanOrEqual(-2.5 - 1e-6);
      expect(e[0]).toBeLessThanOrEqual(2.5 + 1e-6);
      expect(e[2]).toBeGreaterThanOrEqual(-5 - 1e-6);
      expect(e[2]).toBeLessThanOrEqual(3 + 1e-6);
      if (v.floor[i]) expect(e[1]).toBeCloseTo(0);
      else expect(e[1]).toBeGreaterThan(0);
    });
    // the sill's corners reach the floor; the top corners, travelling further, meet the far wall first
    expect(v.floor.filter(Boolean).length).toBeGreaterThan(0);
    expect(v.floor.every(Boolean)).toBe(false);
  });

  it("lands the whole window on the floor when the sun is high", () => {
    const v = lightVolume(hallSouth, [0, 1, 0.5], box)!;
    expect(v.floor.every(Boolean)).toBe(true);
    v.end.forEach((e) => expect(e[1]).toBeCloseTo(0));
  });

  it("gives the floor patch as the corners' ends at floor height (inside the room)", () => {
    const v = lightVolume(hallSouth, PRESETS.golden.sunDir, box)!;
    expect(v.patch).toHaveLength(4);
    v.patch.forEach((p, i) => {
      expect(p[1]).toBeCloseTo(0);
      expect(p[0]).toBeCloseTo(v.end[i][0]);
      expect(p[2]).toBeCloseTo(v.end[i][2]);
    });
  });

  it("is strongest when the sun shines straight in", () => {
    const head = lightVolume(hallSouth, [0, 0.5, 1], box)!;
    const slant = lightVolume(hallSouth, [0.9, 0.5, 0.3], box)!;
    expect(head.strength).toBeGreaterThan(slant.strength);
  });
});

describe("volumeGeometry", () => {
  it("draws the volume's four sides, each from the window (along 0) to where the light ends (along 1)", async () => {
    const { volumeGeometry } = await import("./rooms/rays");
    const v = lightVolume(hallSouth, PRESETS.golden.sunDir, box)!;
    const g = volumeGeometry(v);
    expect(g.index!.count).toBe(4 * 6);
    const pos = g.getAttribute("position"), sh = g.getAttribute("shaft");
    for (let i = 0; i < pos.count; i++) {
      const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      const target = sh.getY(i) === 0 ? v.win : v.end;
      expect(target.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-5)).toBe(true);
    }
  });
});
