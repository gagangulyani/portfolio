import { describe, expect, it } from "vitest";
import { EYE, UP, STAIRS, ROOMS, GROUND, UPPER, floorAt, ramp, reachable, safeStart, inRect, setRiverOpen, type Rect } from "./plan";
import { LEDGE_Y } from "./outdoor";
import { entry, spots } from "./rooms";

describe("walk map", () => {
  it("climbs and descends the stairs", () => {
    let y = 0;
    for (let z = 2; z >= -4.2; z -= 0.017) {
      const f = floorAt(1.62, z, y);
      expect(f, `z=${z.toFixed(3)} y=${y}`).not.toBeNull();
      y = f!;
    }
    expect(y).toBe(UP);
    for (let z = -4.2; z <= 2; z += 0.017) {
      const f = floorAt(1.62, z, y);
      expect(f, `down z=${z.toFixed(3)} y=${y}`).not.toBeNull();
      y = f!;
    }
    expect(y).toBe(0);
  });

  it("can't step off the stairs sideways", () => {
    for (const z of [0.5, 0, -1, -2, -3]) expect(floorAt(0.85, z, ramp(z)), `z=${z}`).toBeNull();
    expect(STAIRS[0]).toBeGreaterThan(0.85);
  });

  it("every tour spot is walkable", () => {
    for (const s of spots) {
      const level = s.room === "stoa" ? LEDGE_Y : s.pos[1] > UP ? UP : 0;
      expect(floorAt(s.pos[0], s.pos[2], level), s.id).toBe(level);
    }
  });

  it("every tour spot is reachable from the porch", () => {
    // the Stoa: across the river (parted as you come to it) and up the trail, on a coarser grid for the distance
    setRiverOpen(true);
    for (const s of spots) expect(s.room === "stoa" ? reachable(entry, s.pos, 0.25) : reachable(entry, s.pos), s.id).toBe(true);
    setRiverOpen(false);
  });

  it("EYE is standing height", () => expect(EYE).toBe(1.62));

  it("walk areas keep 0.35 m off walls", () => {
    // every walk rect sits inside some room box by at least 0.35, unless it crosses a door or arch
    const crossings = Object.values(ROOMS).flatMap((r) => r.openings.filter((o) => o.kind === "door" || o.kind === "arch").map((o) => ({ r, o })));
    const crosses = (w: Rect) =>
      crossings.some(({ r, o }) => {
        const along = o.wall === "n" || o.wall === "s" ? [w[0], w[1]] : [w[2], w[3]];
        return along[0] >= o.at - o.width / 2 && along[1] <= o.at + o.width / 2 && (o.wall === "n" ? w[2] < r.z0 && w[3] > r.z0 : o.wall === "s" ? w[2] < r.z1 && w[3] > r.z1 : o.wall === "w" ? w[0] < r.x0 && w[1] > r.x0 : w[0] < r.x1 && w[1] > r.x1);
      });
    for (const w of [...GROUND, ...UPPER]) {
      if (crosses(w)) continue;
      const inside = Object.values(ROOMS).some((r) => w[0] >= r.x0 + 0.349 && w[1] <= r.x1 - 0.349 && w[2] >= r.z0 + 0.349 && w[3] <= r.z1 - 0.349);
      const porch = w[2] >= 3.0; // outside the front door
      expect(inside || porch, JSON.stringify(w)).toBe(true);
    }
  });

  it("arches connect the hall to the living room and workroom without doors", () => {
    const hall = spots.find((s) => s.id === "hall")!.pos;
    const living = spots.find((s) => s.id === "living")!.pos;
    const work = spots.find((s) => s.id === "work")!.pos;
    expect(reachable(hall, living)).toBe(true);
    expect(reachable(hall, work)).toBe(true);
    // the arches are wide: you can cross at their edges, not only through a door-wide gap
    expect(floorAt(-2.5, -0.3, 0)).toBe(0);
    expect(floorAt(-2.5, 1.3, 0)).toBe(0);
    expect(floorAt(2.5, 1.6, 0)).toBe(0);
    expect(floorAt(2.5, 2.4, 0)).toBe(0);
    expect(ROOMS.living.openings.some((o) => o.kind === "door")).toBe(false);
    expect(ROOMS.work.openings.some((o) => o.kind === "door")).toBe(false);
  });

  it("the rooftop parapet holds", () => {
    expect(floorAt(8.8, 0, UP)).toBeNull();
    expect(floorAt(5.75, 2.9, UP)).toBeNull();
    expect(floorAt(5.75, -4.8, UP)).toBeNull();
    expect(floorAt(5.75, 0, UP)).toBe(UP);
  });

  it("can't walk through glass", () => {
    expect(floorAt(-2.6, -7, 0)).toBeNull();
    expect(floorAt(2.6, -7, 0)).toBeNull();
    expect(floorAt(-1.5, -9.1, 0)).toBeNull(); // the fixed pane beside the back door
    // or through a window
    expect(floorAt(-5.75, 3.1, 0)).toBeNull();
  });

  it("an old saved view in a wall falls back to the hall", () => {
    const hall = spots.find((s) => s.id === "hall")!.pos;
    expect(safeStart([-2.5, EYE, -2.5], hall)).toEqual(hall); // in the old living-room wall, away from the arch
    expect(safeStart([-5.75, EYE, 0.5], hall)).toEqual([-5.75, EYE, 0.5]);
    expect(safeStart([5.75, UP + EYE, 0], hall)).toEqual([5.75, UP + EYE, 0]);
    expect(safeStart([0, 2.4 + EYE, 0], hall)).toEqual(hall); // floating mid-air
  });

  it("every tour stop, and its phone step-back, survives a page visit", async () => {
    const { phoneSpot } = await import("./view");
    const { standsIn } = await import("./plan");
    const hall = spots.find((s) => s.id === "hall")!.pos;
    for (const s of spots) {
      expect(safeStart(s.pos, hall), s.id).toEqual(s.pos);
      const back = phoneSpot(s.pos, s.yaw, 390 / 844, standsIn(s.room, s.pos[1] < UP ? 0 : UP));
      expect(safeStart(back, hall), `${s.id} on a phone`).toEqual(back);
    }
  });

  it("a walk up or down the stairs never leaves you floating if you take over mid-way", async () => {
    const { stairs } = await import("./rooms/shared");
    const [a, b] = [stairs.bottom, stairs.top];
    for (let k = 0; k <= 1; k += 0.01) {
      const p = a.map((v, i) => v + (b[i] - v) * k);
      expect(floorAt(p[0], p[2], p[1] - EYE), `at ${p.map((v) => v.toFixed(2))}`).not.toBeNull();
    }
  });

  it("walk rects stay inside the plot (the back door's step reaches onto the deck)", () => {
    for (const w of [...GROUND, ...UPPER]) expect(inRect(w[0], w[2], [-9, 9, -9.6, 8.6]) && inRect(w[1], w[3], [-9, 9, -9.6, 8.6]), JSON.stringify(w)).toBe(true);
  });

  it("the garden room has a door out the back, onto the deck", () => {
    // across the threshold, from inside the glass to the deck outside
    for (let z = -8.4; z >= -9.9; z -= 0.05) expect(floorAt(0, z, 0), `z ${z.toFixed(2)}`).toBe(0);
  });
});

describe("phone step-back", () => {
  it("never steps a tour stop out of its own room", async () => {
    const { phoneSpot } = await import("./view");
    const { roomAt, standsIn } = await import("./plan");
    for (const s of spots) {
      const feet = s.pos[1] > UP ? UP : 0;
      for (const aspect of [0.46, 0.75, 1.0]) {
        const p = phoneSpot(s.pos, s.yaw, aspect, standsIn(s.room, feet));
        expect(roomAt(p[0], p[1], p[2]), `${s.id} @${aspect}`).toBe(s.room);
      }
    }
  });
});
