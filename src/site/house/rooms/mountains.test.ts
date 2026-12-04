import { describe, expect, it } from "vitest";
import { farHeight, northHeight } from "./mountains";
import { FOOT, LEDGE, LEDGE_Y } from "../outdoor";
import { FLIGHTS, heightAlong } from "../trail";

describe("the north mountain", () => {
  it("is level ground south of its foot", () => {
    // away from the bank the first flight is built up on
    for (const x of [-40, -25, 25]) expect(northHeight(x, FOOT + 1)).toBe(0);
  });
  it("meets the walls: banked to the parapet's foot on the drop side, so no wall hangs in the air", () => {
    for (const f of FLIGHTS)
      for (let s0 = 1; s0 < f.len - 1; s0 += 0.5) {
        const h = heightAlong(f, s0);
        const at = (lat: number) => northHeight(f.a[0] + f.dir[0] * s0 + f.side[0] * lat, f.a[2] + f.dir[1] * s0 + f.side[1] * lat);
        // the parapet's footing is 4 m under the floor; beside a turn it stands taller, as the wall between two flights
        expect(at(1.3)).toBeGreaterThan(h - 3.8);
      }
  });
  it("has no sudden steps along the trail's banks, which a grid would draw as teeth", () => {
    for (const f of FLIGHTS)
      for (let s0 = 0; s0 < f.len; s0 += 0.2)
        for (let lat = -4; lat <= 4; lat += 0.2) {
          const x = f.a[0] + f.dir[0] * s0 + f.side[0] * lat, z = f.a[2] + f.dir[1] * s0 + f.side[1] * lat;
          const jump = Math.abs(northHeight(x + 0.2, z) - northHeight(x, z));
          // steep, but never a cliff in 20 cm
          expect(jump, `${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(0.6);
        }
  });
  it("is flat on the ledge", () => {
    for (const x of [LEDGE.x0, 0, LEDGE.x1]) for (const z of [LEDGE.z0, (LEDGE.z0 + LEDGE.z1) / 2, LEDGE.z1 + 0.2]) expect(northHeight(x, z)).toBeCloseTo(LEDGE_Y - 0.02, 1);
  });
  it("rises behind the ledge into a peak", () => {
    expect(northHeight(0, -128)).toBeGreaterThan(100);
  });
  it("does not hide the Stoa from the garden room", () => {
    // the line from the garden room's glass to the Stoa's roof stays above the ground
    const from = [0, 1.6, -9], to = [0, LEDGE_Y + 4, -69];
    for (let k = 1; k < 100; k++) {
      const t = k / 100;
      const x = from[0] + (to[0] - from[0]) * t, y = from[1] + (to[1] - from[1]) * t, z = from[2] + (to[2] - from[2]) * t;
      expect(northHeight(x, z), `t=${t}`).toBeLessThan(y);
    }
  });
});

describe("the far peaks", () => {
  it("carry little detail finer than their grid (6 m) can show, which only aliases into streaks", () => {
    // on average, how far the ground between two of the ring's points strays from the straight line between them
    let sum = 0;
    const n = 3000;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, r = 200 + (i % 7) * 50, x = Math.cos(a) * r, z = Math.sin(a) * r;
      sum += Math.abs(farHeight(x + 3, z, 1.3) - (farHeight(x, z, 1.3) + farHeight(x + 6, z, 1.3)) / 2);
    }
    expect(sum / n).toBeLessThan(1.1);
  });
  it("still rise into real mountains", () => {
    let top = 0;
    for (let i = 0; i < 2000; i++) top = Math.max(top, farHeight(Math.cos(i) * 400, Math.sin(i) * 400, 4.7));
    expect(top).toBeGreaterThan(110);
  });
});
