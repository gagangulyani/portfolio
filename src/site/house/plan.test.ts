import { describe, expect, it } from "vitest";
import { EYE, UP, STAIRS, floorAt, ramp, reachable } from "./plan";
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
      const level = s.pos[1] > UP ? UP : 0;
      expect(floorAt(s.pos[0], s.pos[2], level), s.id).toBe(level);
    }
  });

  it("every tour spot is reachable from the porch", () => {
    for (const s of spots) expect(reachable(entry, s.pos), s.id).toBe(true);
  });

  it("EYE is standing height", () => expect(EYE).toBe(1.62));
});
