import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { OUTDOOR_ENV, PRESETS, castsShadow, dimEnvironment, mix, nextMode, outdoorEnv, presetFor } from "./daylight";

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

describe("the sun", () => {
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

});

describe("shadowCentre", () => {
  it("stays on the house while you are near it, and follows you up the mountain in steps", async () => {
    const { shadowCentre } = await import("./daylight");
    expect(shadowCentre(3, 1.6, -10)).toEqual(shadowCentre(-12, 1.6, 9));
    const far = shadowCentre(1, 31.6, -69);
    expect(far[2]).toBeLessThan(-60);
    expect(far[1]).toBeGreaterThan(28);
    expect(shadowCentre(1.4, 31.6, -69.5)).toEqual(far);
  });
});

describe("daytime balance", () => {
  it("lets the sun outshine the sky's fill on the lawn by day, so the trees' and the house's shadows read", () => {
    // the ground takes the sun at its height above the horizon; the fill is the sky light plus what is left of the
    // environment light outdoors (0.22, cut to OUTDOOR_ENV of it)
    for (const name of ["morning", "golden"] as const) {
      const p = PRESETS[name];
      const up = p.sunDir[1] / Math.hypot(...p.sunDir);
      expect((p.sun * up) / (p.hemi + 0.22 * OUTDOOR_ENV), name).toBeGreaterThanOrEqual(1.25);
    }
  });

  it("keeps the sky's fill cooler than the sun at golden hour, so the shade is blue and not golden", () => {
    const p = PRESETS.golden;
    const sky = new THREE.Color(p.hemiSky), sun = new THREE.Color(p.sunColor);
    expect(sky.b / sky.r).toBeGreaterThan(1);
    expect(sun.b / sun.r).toBeLessThan(1);
  });
});

describe("sunShadow", () => {
  it("casts from where the sun (or moon) is, and covers the house, the trees and their long shadows", async () => {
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
      const inside = (x: number, y: number, z: number) => {
        const p = new THREE.Vector3(x, y, z).project(cam);
        expect(Math.abs(p.x), `${name} ${x},${y},${z}`).toBeLessThanOrEqual(1);
        expect(Math.abs(p.y), `${name} ${x},${y},${z}`).toBeLessThanOrEqual(1);
        expect(Math.abs(p.z), `${name} ${x},${y},${z}`).toBeLessThanOrEqual(1);
      };
      // the house and the trees round it, crowns and all (they stand out to x ±14, z ±14, crowns 4 m across)
      for (const x of [-18, 18]) for (const y of [0, 7.5]) for (const z of [-18, 18]) inside(x, y, z);
      // and the lawn far down-sun of them, where a low sun lays their long shadows
      const sun = new THREE.Vector3(...PRESETS[name].sunDir).setY(0).normalize();
      for (const [x, z] of [[-14, -10], [13, 6], [5, 14]]) inside(x - sun.x * 30, 0, z - sun.z * 30);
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

describe("dimEnvironment", () => {
  it("cuts the environment light on everything outdoors, glass excepted", () => {
    const wall = new THREE.MeshStandardMaterial(), glass = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.3 });
    const g = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), wall), new THREE.Mesh(new THREE.PlaneGeometry(), glass));
    dimEnvironment(g);
    expect(wall.envMapIntensity).toBe(OUTDOOR_ENV);
    expect(glass.envMapIntensity).toBe(1);
  });
});

describe("castsShadow", () => {
  it("lets every solid thing cast, down to a cup or a book on a shelf", () => {
    expect(castsShadow(2.4, false)).toBe(true);
    expect(castsShadow(0.26, false)).toBe(true); // a plant pot
    expect(castsShadow(0.08, false)).toBe(true); // a cup
  });

  it("leaves out specks, and grass and flowers planted by the hundred", () => {
    expect(castsShadow(0.02, false)).toBe(false);
    expect(castsShadow(0.25, true)).toBe(false);
    expect(castsShadow(1.2, true)).toBe(true); // a row of shrubs
  });
});

describe("outdoorEnv", () => {
  it("keeps the day's fill light by day", () => {
    expect(outdoorEnv(PRESETS.morning)).toBeCloseTo(OUTDOOR_ENV);
  });
  it("all but goes at night, so the walls outside are lit by the moon and the lamps, not by a room's light", () => {
    expect(outdoorEnv(PRESETS.night)).toBeLessThan(OUTDOOR_ENV * 0.15);
  });
  it("fades with the evening", () => {
    const dusk = mix(PRESETS.golden, PRESETS.night, 0.5);
    expect(outdoorEnv(dusk)).toBeLessThan(outdoorEnv(PRESETS.golden));
    expect(outdoorEnv(dusk)).toBeGreaterThan(outdoorEnv(PRESETS.night));
  });
});
