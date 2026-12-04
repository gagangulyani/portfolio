import { describe, expect, it } from "vitest";
import { mistLevel, sunlitAir } from "./air";

describe("the air", () => {
  it("holds little mist at midday, more at dawn and dusk and by night, most in rain", () => {
    const noon = mistLevel(0.8, 0), dawn = mistLevel(0.05, 0), night = mistLevel(-0.3, 0), wet = mistLevel(0.8, 1);
    expect(noon).toBeLessThan(0.2);
    expect(dawn).toBeGreaterThan(noon);
    expect(night).toBeGreaterThan(dawn);
    expect(wet).toBeGreaterThan(night);
    expect(wet).toBeLessThanOrEqual(1);
  });
  it("lights motes and pollen only in sunshine: none at night or in rain", () => {
    expect(sunlitAir(0.6, 1, 0)).toBe(1);
    expect(sunlitAir(-0.2, 1, 0)).toBe(0);
    expect(sunlitAir(0.6, 1, 1)).toBe(0);
    expect(sunlitAir(0.6, 0.3, 0)).toBeCloseTo(0.3);
  });
});
