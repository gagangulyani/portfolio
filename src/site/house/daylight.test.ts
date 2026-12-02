import { describe, expect, it } from "vitest";
import { PRESETS, mix, nextMode, presetFor } from "./daylight";

const at = (h: number, m: number) => new Date(2026, 11, 3, h, m);

describe("presetFor", () => {
  it("auto follows the clock", () => {
    expect(presetFor("auto", at(4, 59))).toBe("night");
    expect(presetFor("auto", at(5, 0))).toBe("morning");
    expect(presetFor("auto", at(14, 59))).toBe("morning");
    expect(presetFor("auto", at(15, 0))).toBe("golden");
    expect(presetFor("auto", at(18, 59))).toBe("golden");
    expect(presetFor("auto", at(19, 0))).toBe("night");
  });
  it("a fixed mode ignores the clock", () => {
    expect(presetFor("golden", at(2, 0))).toBe("golden");
    expect(presetFor("night", at(12, 0))).toBe("night");
  });
});

it("nextMode cycles", () => {
  expect(nextMode("auto")).toBe("morning");
  expect(nextMode("morning")).toBe("golden");
  expect(nextMode("golden")).toBe("night");
  expect(nextMode("night")).toBe("auto");
});

describe("mix", () => {
  const a = PRESETS.morning, b = PRESETS.night;
  it("ends are exact", () => {
    expect(mix(a, b, 0)).toEqual(a);
    expect(mix(a, b, 1)).toEqual(b);
  });
  it("numbers lerp", () => {
    expect(mix({ ...a, sun: 1 }, { ...b, sun: 3 }, 0.5).sun).toBe(2);
  });
});

describe("the sun and the storm", () => {
  it("puts the day sun low in the southern sky: east in the morning, west at golden hour", () => {
    for (const name of ["morning", "golden"] as const) {
      const [x, y, z] = PRESETS[name].sunDir;
      const n = Math.hypot(x, y, z);
      expect(z / n).toBeGreaterThan(0.5);
      expect(y / n).toBeGreaterThan(0.08);
      expect(y / n).toBeLessThan(0.45);
    }
    expect(PRESETS.morning.sunDir[0]).toBeGreaterThan(0);
    expect(PRESETS.golden.sunDir[0]).toBeLessThan(0);
  });

  it("shows lightning most at night and least in the morning", () => {
    expect(PRESETS.night.stormGlow).toBeGreaterThan(PRESETS.golden.stormGlow);
    expect(PRESETS.golden.stormGlow).toBeGreaterThan(PRESETS.morning.stormGlow);
  });

  it("gives every preset a storm colour", () => {
    for (const p of Object.values(PRESETS)) expect(p.storm).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
