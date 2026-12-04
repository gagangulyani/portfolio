import { beforeAll, describe, expect, it } from "vitest";
import { outdoorFloor, setTerrain, addObstacles, WORLD_R, PLOT } from "./outdoor";
import { northHeight } from "./rooms/mountains";
import { southHill } from "./rooms/calm";
import { FLIGHTS, TRAIL_HALF } from "./trail";

// the scene's ground, as the mountains set it (the far ring left out: its heights load from a file)
beforeAll(() => setTerrain((x, z) => Math.max(northHeight(x, z), southHill(x, z))));

describe("an open world: you can walk wherever the ground lets you", () => {
  it("runs on past the meadow into the hills, at their own height", () => {
    for (const [x, z] of [[0, 50], [20, 60], [-40, 45], [60, 30]]) {
      const h = southHill(x, z);
      expect(outdoorFloor(x, z, h, false), `${x},${z}`).toBeCloseTo(h, 5);
    }
  });
  it("lets you walk round the outside of the plot's hedge, past its corners", () => {
    expect(outdoorFloor(PLOT.x1 + 3, 0, 0, false)).toBe(0);
    expect(outdoorFloor(PLOT.x0 - 3, -8, 0, false)).toBe(0);
    // along the line of the front and back hedges, beyond the plot, there is no wall
    expect(outdoorFloor(PLOT.x1 + 5, PLOT.z0, 0, false)).toBe(0);
    expect(outdoorFloor(PLOT.x0 - 5, PLOT.z1, 0, false)).toBe(0);
  });
  it("lets you walk the valley north of the river, east and west, far beyond the trail", () => {
    expect(outdoorFloor(60, -41, 0, false)).toBe(0);
    expect(outdoorFloor(-90, -41, 0, false)).toBe(0);
  });
  it("stops you at ground too steep to climb: the mountain's face", () => {
    const x = 18, z = -56, h = northHeight(x, z);
    expect(outdoorFloor(x, z, h, false)).toBeNull();
  });
  it("does not let you climb over the trail's walls from beside it", () => {
    const f = FLIGHTS[0], s = 6, lat = TRAIL_HALF + 0.2;
    const x = f.a[0] + f.dir[0] * s + f.side[0] * lat, z = f.a[2] + f.dir[1] * s + f.side[1] * lat;
    for (const feet of [0, 1, 2, 3]) expect(outdoorFloor(x, z, feet, false)).toBeNull();
  });
  it("still keeps you out of the lake and the river (but for its crossing)", () => {
    expect(outdoorFloor(-4, 24, 0, false)).toBeNull();
    expect(outdoorFloor(30, -32, 0, false)).toBeNull();
  });
  it("has an edge far out, past where anyone walks, and things you bump into", () => {
    expect(outdoorFloor(WORLD_R + 5, 0, 0, false)).toBeNull();
    addObstacles([[70, 70, 0.6]]);
    expect(outdoorFloor(70, 70, southHill(70, 70), false)).toBeNull();
  });
  it("keeps the windmill solid", () => {
    expect(outdoorFloor(-26, 50, southHill(-26, 50), false)).toBeNull();
  });
});
