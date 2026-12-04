import { describe, expect, it } from "vitest";
import { EYE, floorAt, reachable, roomAt, setRiverOpen } from "./plan";
import { LEDGE, LEDGE_Y, RIVER, TRAIL, TREES, inHouse, outdoorFloor, partLevel, spineRoute, trailHeight, wallHeight } from "./outdoor";

const walkable = (pts: [number, number, number][], open: boolean) => {
  // every 10 cm along the route there is ground within a step of the last
  let feet = pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [ax, , az] = pts[i - 1], [bx, , bz] = pts[i];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1);
    for (let k = 1; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
      const f = outdoorFloor(x, z, feet, open);
      if (f === null) return `blocked at ${x.toFixed(2)}, ${z.toFixed(2)} (feet ${feet.toFixed(2)})`;
      feet = f;
    }
  }
  return "ok";
};

describe("outside", () => {
  it("knows the house from the garden", () => {
    expect(inHouse(0, 0)).toBe(true);
    expect(inHouse(0, -7)).toBe(true); // the garden room
    expect(inHouse(0, 6)).toBe(false); // the porch
    expect(inHouse(-11, -2)).toBe(false);
  });

  it("the lawn goes all round the house", () => {
    for (const [x, z] of [[0, 6], [-11, 0], [11, 0], [-6, -11.8], [6, -11.8], [-11, 9], [12, -14]]) expect(outdoorFloor(x, z, 0, false), `${x},${z}`).toBe(0);
  });

  it("the hedge closes the plot except at the gates", () => {
    expect(outdoorFloor(-15, 0, 0, false)).toBeNull();
    expect(outdoorFloor(15, 0, 0, false)).toBeNull();
    expect(outdoorFloor(6, 11.6, 0, false)).toBeNull();
    expect(outdoorFloor(6, -16, 0, false)).toBeNull();
    expect(outdoorFloor(0, 11.6, 0, false)).toBe(0); // the front gate
    expect(outdoorFloor(0, -16, 0, false)).toBe(0); // the back gate
  });

  it("trees and the basin stand in the way", () => {
    for (const [x, z] of TREES) expect(outdoorFloor(x, z, 0, false), `${x},${z}`).toBeNull();
    expect(outdoorFloor(-1.25, -10.95, 0, false)).toBeNull();
  });

  it("the river can be crossed only while it is parted", () => {
    expect(outdoorFloor(0, RIVER.mid, -0.9, false)).toBeNull();
    expect(outdoorFloor(0, RIVER.mid, -0.9, true)).toBeCloseTo(RIVER.bed);
    expect(outdoorFloor(6, RIVER.mid, -0.9, true)).toBeNull(); // only through the gap
  });

  it("the trail climbs the slope evenly to the ledge", () => {
    expect(trailHeight(TRAIL[0][2])).toBeCloseTo(0);
    expect(trailHeight(TRAIL[TRAIL.length - 1][2])).toBeCloseTo(LEDGE_Y);
    for (const [x, y, z] of TRAIL) expect(outdoorFloor(x, z, y, false), `${x},${z}`).toBeCloseTo(y);
    // walking it takes about 40 s
    let len = 0;
    for (let i = 1; i < TRAIL.length; i++) len += Math.hypot(TRAIL[i][0] - TRAIL[i - 1][0], TRAIL[i][1] - TRAIL[i - 1][1], TRAIL[i][2] - TRAIL[i - 1][2]);
    expect(len / 2.08).toBeGreaterThan(30);
    expect(len / 2.08).toBeLessThan(55);
  });

  it("each turn of the trail is a flat landing, level with the turn", () => {
    for (const [x, y, z] of TRAIL.slice(1, -1))
      for (const [dx, dz] of [[0.9, 0.6], [-0.7, -0.7], [0.5, -0.8], [-0.9, 0.7]]) expect(outdoorFloor(x + dx, z + dz, y, false), `${x + dx},${z + dz}`).toBe(y);
  });

  it("the mountain off the trail cannot be walked", () => {
    expect(outdoorFloor(0, -49, 7.5, false)).toBeNull(); // between two legs
    expect(outdoorFloor(-25, -55, 0, false)).toBeNull();
  });

  it("the ledge is flat", () => {
    for (const x of [LEDGE.x0 + 1, 0, LEDGE.x1 - 1]) for (const z of [LEDGE.z0 - 1, LEDGE.z1 + 1]) expect(outdoorFloor(x, z, LEDGE_Y, false)).toBe(LEDGE_Y);
  });

  it("the walk from the porch to the Stoa has no gaps, with the river parted", () => {
    const route = spineRoute([0, 0, 6], [0, LEDGE_Y, -68.5]);
    expect(walkable(route, true)).toBe("ok");
    expect(route[route.length - 1]).toEqual([0, LEDGE_Y, -68.5]);
  });

  it("and back again, from anywhere on the lawn", () => {
    expect(walkable(spineRoute([0, LEDGE_Y, -68.5], [11, 0, -2]), true)).toBe("ok");
    expect(walkable(spineRoute([-6, 0, -11.8], [0, 0, 6]), true)).toBe("ok");
    expect(walkable(spineRoute([12, 0, 20], [0, 0, 6]), true)).toBe("ok");
  });

  it("the plan's floor and room know the outdoors", () => {
    setRiverOpen(true);
    expect(floorAt(0, -68.5, LEDGE_Y)).toBe(LEDGE_Y);
    expect(roomAt(0, LEDGE_Y + EYE, -68.5)).toBe("stoa");
    expect(roomAt(-11, EYE, 0)).toBe("hall");
    expect(reachable([0, EYE, 6], [0, LEDGE_Y + EYE, -68.5], 0.25)).toBe(true);
    setRiverOpen(false);
    expect(reachable([0, EYE, 6], [0, LEDGE_Y + EYE, -68.5], 0.25)).toBe(false);
  });
});

describe("the river parting", () => {
  it("parts as you come within 9 m (at the back gate) and closes once you are clear", () => {
    expect(partLevel(0, 25, 1)).toBe(0);
    expect(partLevel(0, 5, 1)).toBeCloseTo(1 / 3);
    expect(partLevel(0.5, 5, 3)).toBe(1);
    expect(partLevel(1, 30, 1.5)).toBeCloseTo(0.5);
  });
  it("stays whole seen from the house: the garden room is 17.5 m from the bank", () => {
    expect(partLevel(0, 17.5, 1)).toBe(0);
    expect(partLevel(0, -16 - RIVER.south - 1, 1)).toBeGreaterThan(0); // a step past the back gate
  });
  it("its walls rise smoothly to full height", () => {
    expect(wallHeight(0)).toBe(0);
    expect(wallHeight(1)).toBeCloseTo(RIVER.wall);
    expect(wallHeight(0.5)).toBeGreaterThan(0);
    expect(wallHeight(0.5)).toBeLessThan(RIVER.wall);
  });
});
