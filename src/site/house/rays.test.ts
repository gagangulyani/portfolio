import { describe, expect, it } from "vitest";
import { PRESETS, type WindowDef } from "./daylight";
import { shaftFor } from "./rooms/rays";

// a window in the south wall, facing into the room (its normal points north, into the house)
const south: WindowDef = { center: [0, 1.4, 3], width: 1, height: 1.2, normal: [0, 0, -1], floorY: 0 };
const north: WindowDef = { center: [0, 1.4, -5], width: 1, height: 1.2, normal: [0, 0, 1], floorY: 0 };

/** Where the floor patch for `def` sits (the same sums as Daylight.placePatch). */
function patchAt(def: WindowDef, sunDir: [number, number, number]) {
  const n = Math.hypot(...sunDir);
  const [sx, sy0, sz] = sunDir.map((v) => v / n);
  const y = Math.max(0.15, sy0);
  const drop = def.center[1] - def.floorY;
  return [def.center[0] - (sx / y) * drop, def.floorY, def.center[2] - (sz / y) * drop];
}

describe("shaftFor", () => {
  it("lands on the floor where the window's light patch is", () => {
    const sun = PRESETS.morning.sunDir;
    const s = shaftFor(south, sun)!;
    expect(s).not.toBeNull();
    const hit = south.center.map((c, i) => c + s.dir[i] * s.length);
    patchAt(south, sun).forEach((v, i) => expect(Math.abs(hit[i] - v)).toBeLessThan(0.05));
  });

  it("has no shaft where the sun is on the other side of the window", () => {
    expect(shaftFor(north, PRESETS.morning.sunDir)).toBeNull();
    expect(shaftFor(north, PRESETS.golden.sunDir)).toBeNull();
  });

  it("shines through the south windows at golden hour, never longer than 5 m", () => {
    const s = shaftFor(south, PRESETS.golden.sunDir)!;
    expect(s).not.toBeNull();
    expect(s.length).toBeLessThanOrEqual(5);
    expect(s.strength).toBeGreaterThan(0.5);
  });

  it("has no shaft from a moon behind the house", () => {
    expect(shaftFor(south, [0.3, 1, -0.5])).toBeNull();
  });
});
