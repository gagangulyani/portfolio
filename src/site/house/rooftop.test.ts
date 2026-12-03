import { describe, expect, it } from "vitest";
import { ROOMS } from "./plan";
import { spots } from "./rooms";
import { PROPS } from "./rooms/rooftop";

describe("the rooftop gig props", () => {
  const stops = spots.filter((s) => s.room === "mosh");

  it("keeps every prop at least 1.1 m clear of the rooftop's tour stops", () => {
    expect(stops.length).toBeGreaterThan(0);
    for (const p of PROPS) for (const s of stops) expect(Math.hypot(p.x - s.pos[0], p.z - s.pos[2]) - p.r).toBeGreaterThanOrEqual(1.1);
  });

  it("keeps the doorway from the hall clear", () => {
    // the strip from the roof door (x 2.5, z -4.25) into the room
    for (const p of PROPS) expect(p.x - p.r > 3.9 || Math.abs(p.z + 4.25) - p.r > 0.6).toBe(true);
  });

  it("has no stand-in people, and plastic chairs set out for the gig", () => {
    expect(PROPS.some((p) => p.what === "friend")).toBe(false);
    expect(PROPS.filter((p) => p.what === "chair").length).toBeGreaterThanOrEqual(2);
  });

  it("puts every prop on the roof, inside the parapet", () => {
    const { x0, x1, z0, z1 } = ROOMS.mosh;
    for (const p of PROPS) {
      expect(p.x - p.r).toBeGreaterThanOrEqual(x0);
      expect(p.x + p.r).toBeLessThanOrEqual(x1);
      expect(p.z - p.r).toBeGreaterThanOrEqual(z0);
      expect(p.z + p.r).toBeLessThanOrEqual(z1);
    }
  });
});
