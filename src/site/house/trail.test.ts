import { describe, expect, it } from "vitest";
import { FLIGHTS, LANDINGS, flightAt, inFootprint, runsOf, trailFloor, TRAIL_HALF } from "./trail";
import { LEDGE_Y } from "./outdoor";

const segDist = (x: number, z: number, a: number[], b: number[]) => {
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (a[0] + dx * t), z - (a[2] + dz * t));
};

describe("the trail up the mountain", () => {
  it("climbs from the valley floor to the ledge", () => {
    expect(FLIGHTS[0].a[1]).toBe(0);
    expect(FLIGHTS[FLIGHTS.length - 1].b[1]).toBe(LEDGE_Y);
  });

  it("has steps people could climb: even risers, a proper tread, at most 18 to a run", () => {
    for (const f of FLIGHTS)
      for (const r of runsOf(f)) {
        expect(r.rise).toBeGreaterThan(0.13);
        expect(r.rise).toBeLessThan(0.17);
        expect(r.tread).toBeGreaterThanOrEqual(0.25);
        // two risers and a tread: a comfortable stride is 55-70 cm
        expect(2 * r.rise + r.tread).toBeGreaterThan(0.55);
        expect(2 * r.rise + r.tread).toBeLessThan(0.7);
        expect(r.count).toBeLessThanOrEqual(18);
      }
  });

  it("rests between runs: every flight has two rest landings", () => {
    for (const f of FLIGHTS) expect(runsOf(f).length).toBe(3);
  });

  it("is level from side to side: the floor does not tilt across a flight", () => {
    for (const f of FLIGHTS)
      for (const t of [0.15, 0.3, 0.5, 0.7, 0.85]) {
        const x = f.a[0] + (f.b[0] - f.a[0]) * t, z = f.a[2] + (f.b[2] - f.a[2]) * t;
        const mid = flightAt(x, z)!;
        const [nx, nz] = f.side;
        for (const off of [-0.7, 0.7]) {
          const s = flightAt(x + nx * off, z + nz * off)!;
          expect(s, `${x},${z} off ${off}`).not.toBeNull();
          expect(s.h).toBeCloseTo(mid.h, 6);
        }
      }
  });

  it("keeps flights apart: no two overlap, even beside a turn", () => {
    for (let i = 0; i < FLIGHTS.length; i++)
      for (let j = i + 1; j < FLIGHTS.length; j++) {
        const A = FLIGHTS[i], B = FLIGHTS[j];
        let near = Infinity;
        for (let k = 0; k <= 50; k++) {
          const t = k / 50;
          near = Math.min(near, segDist(A.a[0] + (A.b[0] - A.a[0]) * t, A.a[2] + (A.b[2] - A.a[2]) * t, B.a, B.b));
        }
        // two half-widths plus room for a wall between them
        expect(near, `flights ${i} and ${j}`).toBeGreaterThan(2 * TRAIL_HALF + 0.3);
      }
  });

  it("meets each landing level: the flight below arrives at its height, the one above leaves from it", () => {
    LANDINGS.forEach((l, i) => {
      expect(FLIGHTS[i].b[1]).toBe(l.y);
      expect(FLIGHTS[i + 1].a[1]).toBe(l.y);
      for (const [dx, dz] of [[0, 0], [l.hx - 0.2, l.hz - 0.2], [-l.hx + 0.2, -l.hz + 0.2]]) expect(trailFloor(l.x + dx, l.z + dz, l.y)).toBe(l.y);
    });
  });

  it("can be walked from the foot to the ledge in small steps without a gap or a jump", () => {
    let feet = 0;
    const pts: number[][] = [FLIGHTS[0].a];
    FLIGHTS.forEach((f, i) => {
      pts.push(f.b);
      if (FLIGHTS[i + 1]) pts.push(FLIGHTS[i + 1].a);
    });
    for (let i = 1; i < pts.length; i++) {
      const [ax, , az] = pts[i - 1], [bx, , bz] = pts[i];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.05);
      for (let k = 1; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
        const f = trailFloor(x, z, feet);
        expect(f, `${x.toFixed(2)},${z.toFixed(2)} feet ${feet.toFixed(2)}`).not.toBeNull();
        expect(Math.abs(f! - feet)).toBeLessThan(0.2);
        feet = f!;
      }
    }
    expect(feet).toBeCloseTo(LEDGE_Y, 5);
  });

  it("is not walkable off its edges", () => {
    const f = FLIGHTS[1];
    const x = (f.a[0] + f.b[0]) / 2, z = (f.a[2] + f.b[2]) / 2, h = flightAt(x, z)!.h;
    expect(trailFloor(x + f.side[0] * 1.3, z + f.side[1] * 1.3, h)).toBeNull();
    expect(trailFloor(x - f.side[0] * 1.3, z - f.side[1] * 1.3, h)).toBeNull();
  });

  it("hides the mountain over every step and landing, and only there", () => {
    for (const f of FLIGHTS)
      for (let s = 0.05; s < f.len; s += 0.3)
        for (const lat of [-1.05, 0, 1.05]) expect(inFootprint(f.a[0] + f.dir[0] * s + f.side[0] * lat, f.a[2] + f.dir[1] * s + f.side[1] * lat)).toBe(true);
    for (const l of LANDINGS) expect(inFootprint(l.x + l.hx, l.z - l.hz)).toBe(true);
    const f = FLIGHTS[1], s = f.len / 2;
    for (const lat of [-1.6, 1.6]) expect(inFootprint(f.a[0] + f.dir[0] * s + f.side[0] * lat, f.a[2] + f.dir[1] * s + f.side[1] * lat)).toBe(false);
  });
});
