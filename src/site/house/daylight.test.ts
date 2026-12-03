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

describe("daytime balance", () => {
  it("lets the sun outshine the sky's fill at least 3 to 1 by day, so shadows read (the scene's environment light adds 0.22 of fill)", () => {
    for (const name of ["morning", "golden"] as const) {
      const p = PRESETS[name];
      expect(p.sun / (p.hemi + 0.22), name).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("sunShadow", () => {
  it("casts from where the sun (or moon) is, and covers the whole house and garden", async () => {
    const THREE = await import("three");
    const { sunShadow } = await import("./daylight");
    (Object.keys(PRESETS) as (keyof typeof PRESETS)[]).forEach((name) => {
      const s = sunShadow(PRESETS[name]);
      const dir = new THREE.Vector3(...s.position).sub(new THREE.Vector3(...s.target)).normalize();
      expect(dir.angleTo(new THREE.Vector3(...PRESETS[name].sunDir).normalize())).toBeLessThan(1e-6);
      // every corner of the house and its garden lands inside the shadow camera's square
      const cam = new THREE.OrthographicCamera(-s.half, s.half, s.half, -s.half, 0.5, s.far);
      cam.position.set(...s.position);
      cam.lookAt(...s.target);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      for (const x of [-10, 10]) for (const y of [0, 7.5]) for (const z of [-14, 9]) {
        const p = new THREE.Vector3(x, y, z).project(cam);
        expect(Math.abs(p.x), `${name} ${x},${y},${z}`).toBeLessThanOrEqual(1);
        expect(Math.abs(p.y)).toBeLessThanOrEqual(1);
        expect(Math.abs(p.z)).toBeLessThanOrEqual(1);
      }
    });
  });
});

describe("lampLevel", () => {
  it("keeps lights outside the house off by day (a porch lamp in sunshine fills in every shadow on the front), on at night", async () => {
    const { lampLevel } = await import("./daylight");
    expect(lampLevel({ outside: true }, PRESETS.morning)).toBe(0);
    expect(lampLevel({ outside: true }, PRESETS.night)).toBe(1);
    expect(lampLevel({ outside: true }, PRESETS.golden)).toBeGreaterThan(0);
  });
  it("lights the lamps inside by the preset's lamp level, day or night", async () => {
    const { lampLevel } = await import("./daylight");
    expect(lampLevel({}, PRESETS.morning)).toBe(PRESETS.morning.lamps);
    expect(lampLevel({}, PRESETS.night)).toBe(PRESETS.night.lamps);
  });
});
