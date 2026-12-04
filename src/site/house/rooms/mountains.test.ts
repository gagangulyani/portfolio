import { describe, expect, it } from "vitest";
import { DEM, demHeight, northHeight } from "./mountains";
import { readFileSync } from "node:fs";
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

describe("the far mountains: real ground, scaled", () => {
  const file = readFileSync(`public/${DEM.file}`);
  const data = new Int16Array(file.buffer, file.byteOffset, file.byteLength / 2);
  it("ships the elevation map: 256 x 256 heights, metres above the valley floor at its middle", () => {
    expect(data.length).toBe(DEM.size * DEM.size);
    expect(data[128 * DEM.size + 128]).toBe(0);
  });
  it("is level at the house and rises into real mountains around it", () => {
    expect(demHeight(data, 0, 0)).toBeCloseTo(0, 5);
    let top = 0;
    for (let a = 0; a < Math.PI * 2; a += 0.05) for (const r of [300, 450, 600]) top = Math.max(top, demHeight(data, Math.cos(a) * r, Math.sin(a) * r));
    expect(top).toBeGreaterThan(150);
    expect(top).toBeLessThan(400);
  });
  it("samples smoothly between its points, so the ground has no steps", () => {
    let worst = 0;
    for (let x = 200; x < 260; x += 0.5) worst = Math.max(worst, Math.abs(demHeight(data, x + 0.5, 300) - demHeight(data, x, 300)));
    expect(worst).toBeLessThan(2);
  });
  it("is flat off the edge of the map", () => {
    expect(demHeight(data, 5000, 0)).toBe(0);
  });
});
