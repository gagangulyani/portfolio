import { describe, expect, it } from "vitest";
import { PARAPET_LIFT } from "./facade";

describe("parapet", () => {
  it("starts inside the 0.1 m ceiling slab, never on the ceiling's underside (two faces on one plane flicker)", () => {
    expect(PARAPET_LIFT).toBeGreaterThan(0.005);
    expect(PARAPET_LIFT).toBeLessThan(0.1);
  });
});
