import { describe, expect, it } from "vitest";
import { DAY_SECONDS, cyclePreset, hourAt, lightsLevel, moonDir, moonPhase, sunDir, sunAltitude } from "./daycycle";


const march = new Date(2026, 2, 20, 12, 0); // near the equinox

describe("the clock", () => {
  it("a whole day passes in six minutes", () => {
    expect(DAY_SECONDS).toBe(360);
    expect(hourAt(8, 0)).toBeCloseTo(8);
    expect(hourAt(8, 90)).toBeCloseTo(14);
    expect(hourAt(20, 360)).toBeCloseTo(20);
    expect(hourAt(23, 30)).toBeCloseTo(1);
  });
});

describe("the sun", () => {
  it("is highest at noon, in the south (+z)", () => {
    const noon = sunDir(12, march);
    expect(noon[2]).toBeGreaterThan(0.3);
    expect(Math.abs(noon[0])).toBeLessThan(0.02);
    expect(sunAltitude(12, march)).toBeGreaterThan(sunAltitude(10, march));
    expect(sunAltitude(12, march)).toBeGreaterThan(sunAltitude(14, march));
  });
  it("rises in the east (+x) and sets in the west", () => {
    expect(sunDir(7, march)[0]).toBeGreaterThan(0.5);
    expect(sunDir(17, march)[0]).toBeLessThan(-0.5);
  });
  it("is up by day and down at night", () => {
    expect(sunAltitude(9, march)).toBeGreaterThan(0);
    expect(sunAltitude(1, march)).toBeLessThan(0);
    expect(sunAltitude(22, march)).toBeLessThan(0);
  });
  it("is a unit vector", () => {
    for (const h of [0, 5, 9, 13, 19]) expect(Math.hypot(...sunDir(h, march))).toBeCloseTo(1);
  });
  it("climbs higher in June than in December at noon", () => {
    // degrees: about 85° in June and 38° in December, at Delhi's latitude
    expect(sunAltitude(12, new Date(2026, 5, 21))).toBeGreaterThan(sunAltitude(12, new Date(2026, 11, 21)) + 30);
  });
});

describe("the moon", () => {
  it("is new on 8 April 2024 (the eclipse) and full about 15 days later", () => {
    const p = moonPhase(new Date(Date.UTC(2024, 3, 8, 18, 0)));
    expect(Math.min(p, 1 - p)).toBeLessThan(0.03);
    expect(moonPhase(new Date(Date.UTC(2024, 3, 23, 23, 0)))).toBeCloseTo(0.5, 1);
  });
  it("a full moon stands opposite the sun", () => {
    const s = sunDir(0, march), m = moonDir(0, 0.5, march);
    expect(s[0] * m[0] + s[1] * m[1] + s[2] * m[2]).toBeLessThan(-0.9);
    expect(m[1]).toBeGreaterThan(0.3); // high at midnight
  });
});

describe("the light over the day", () => {
  it("is the night preset at midnight and day light at noon", () => {
    expect(cyclePreset(0, march).stars).toBe(1);
    expect(cyclePreset(12, march).stars).toBe(0);
    expect(cyclePreset(12, march).sun).toBeGreaterThan(2.5);
  });
  it("goes golden near sunset", () => {
    const g = cyclePreset(17.6, march);
    expect(g.cityLights).toBeGreaterThan(0.2);
    expect(g.stars).toBeLessThan(0.5);
  });
  it("puts the light where the sun is by day", () => {
    const p = cyclePreset(10, march), s = sunDir(10, march);
    expect(p.sunDir[0]).toBeCloseTo(s[0]);
    expect(p.sunDir[1]).toBeCloseTo(s[1]);
  });
  it("never lights from below the ground", () => {
    for (let h = 0; h < 24; h += 0.5) expect(cyclePreset(h, march).sunDir[1]).toBeGreaterThan(0.05);
  });
});

describe("lights round the house", () => {
  it("are off by day, start in golden hour and are full at night", () => {
    expect(lightsLevel(40, 0)).toBe(0);
    expect(lightsLevel(10, 0)).toBeGreaterThan(0);
    expect(lightsLevel(10, 0)).toBeLessThan(1);
    expect(lightsLevel(-8, 0)).toBe(1);
  });
  it("come on a little earlier under cloud", () => {
    expect(lightsLevel(15, 1)).toBeGreaterThan(lightsLevel(15, 0));
    expect(lightsLevel(40, 1)).toBeLessThan(0.3);
  });
});
