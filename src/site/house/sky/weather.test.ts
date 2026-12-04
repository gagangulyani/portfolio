import { describe, expect, it } from "vitest";
import { PRESETS } from "../daylight";
import { FADE, STEP, WEATHER, applyWeather, nextWeather, readWeather, weatherAt } from "./weather";

describe("the weather loop", () => {
  it("goes clear, cloudy, rain, storm, clearing, then clear again, a step a minute", () => {
    expect(STEP).toBe(60);
    const names = [0, 60, 120, 180, 240, 300].map((t) => weatherAt("auto", t + 30).name);
    expect(names).toEqual(["clear", "cloudy", "rain", "storm", "clearing", "clear"]);
  });
  it("fades from one to the next over the last few seconds of each step", () => {
    expect(FADE).toBe(6);
    const before = weatherAt("auto", 53.9).cover;
    const mid = weatherAt("auto", 57).cover;
    const after = weatherAt("auto", 60.1).cover;
    expect(before).toBeCloseTo(WEATHER.clear.cover);
    expect(after).toBeCloseTo(WEATHER.cloudy.cover);
    expect(mid).toBeGreaterThan(before);
    expect(mid).toBeLessThan(after);
  });
  it("a pinned state holds", () => {
    for (const t of [0, 61, 400]) expect(weatherAt("storm", t).name).toBe("storm");
  });
  it("rains only in rain and storm; lightning only in a storm", () => {
    expect(WEATHER.clear.rain).toBe(0);
    expect(WEATHER.cloudy.rain).toBe(0);
    expect(WEATHER.rain.rain).toBeGreaterThan(0.3);
    expect(WEATHER.storm.bolts).toBe(1);
    expect(WEATHER.rain.bolts).toBe(0);
  });
  it("the waves grow with the wind", () => {
    expect(WEATHER.storm.waves).toBeGreaterThan(WEATHER.rain.waves);
    expect(WEATHER.rain.waves).toBeGreaterThan(WEATHER.clear.waves);
  });
});

describe("the weather button", () => {
  it("cycles auto, clear, cloudy, rain, storm", () => {
    expect(nextWeather("auto")).toBe("clear");
    expect(nextWeather("clear")).toBe("cloudy");
    expect(nextWeather("cloudy")).toBe("rain");
    expect(nextWeather("rain")).toBe("storm");
    expect(nextWeather("storm")).toBe("auto");
  });
  it("reads a saved or asked-for choice, else auto", () => {
    expect(readWeather("rain")).toBe("rain");
    expect(readWeather("clearing")).toBe("auto");
    expect(readWeather(null)).toBe("auto");
    expect(readWeather("bogus")).toBe("auto");
  });
});

describe("weather on the light", () => {
  it("a clear sky leaves the light as it is", () => {
    const p = applyWeather(PRESETS.morning, WEATHER.clear);
    expect(p.sun).toBeCloseTo(PRESETS.morning.sun);
    expect(p.skyTop).toBe(PRESETS.morning.skyTop);
  });
  it("a storm dims the sun, greys the sky and brings the lights on", () => {
    const p = applyWeather(PRESETS.morning, WEATHER.storm);
    expect(p.sun).toBeLessThan(PRESETS.morning.sun * 0.3);
    expect(p.skyTop).not.toBe(PRESETS.morning.skyTop);
    expect(p.cityLights).toBeGreaterThan(PRESETS.morning.cityLights);
  });
  it("the shade is never darker than the sky can light it", () => {
    const p = applyWeather(PRESETS.morning, WEATHER.storm);
    expect(p.hemi).toBeGreaterThanOrEqual(PRESETS.morning.hemi * 0.8);
  });
});
