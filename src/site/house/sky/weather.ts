import * as THREE from "three";
import type { Preset } from "../daylight";

// Weather over the whole sky: clear, cloudy, rain, storm, clearing, then clear again, a step a minute, each
// fading into the next over the last six seconds. The weather button can pin one state instead.

export type WeatherName = "clear" | "cloudy" | "rain" | "storm" | "clearing";
export type WeatherMode = "auto" | "clear" | "cloudy" | "rain" | "storm";

export type Weather = {
  name: WeatherName;
  /** how much of the sky is cloud, 0..1 */
  cover: number;
  /** how hard it rains, 0..1 */
  rain: number;
  /** how hard the wind blows: 1 a breeze */
  wind: number;
  /** wave height on the water, 0..1 */
  waves: number;
  /** lightning, 0..1 */
  bolts: number;
  /** how much of the sun gets through */
  sun: number;
};

export const WEATHER: Record<WeatherName, Weather> = {
  clear: { name: "clear", cover: 0.12, rain: 0, wind: 1, waves: 0.2, bolts: 0, sun: 1 },
  cloudy: { name: "cloudy", cover: 0.62, rain: 0, wind: 1.3, waves: 0.4, bolts: 0, sun: 0.5 },
  rain: { name: "rain", cover: 0.88, rain: 0.6, wind: 1.7, waves: 0.6, bolts: 0, sun: 0.28 },
  storm: { name: "storm", cover: 1, rain: 1, wind: 2.5, waves: 1, bolts: 1, sun: 0.14 },
  clearing: { name: "clearing", cover: 0.42, rain: 0, wind: 1.2, waves: 0.35, bolts: 0, sun: 0.8 },
};

const LOOP: WeatherName[] = ["clear", "cloudy", "rain", "storm", "clearing"];
export const STEP = 60;
export const FADE = 6;

function blend(a: Weather, b: Weather, t: number): Weather {
  const out = { ...a };
  for (const k of ["cover", "rain", "wind", "waves", "bolts", "sun"] as const) out[k] = a[k] + (b[k] - a[k]) * t;
  // it is named for what it is turning into once more than half way
  out.name = t < 0.5 ? a.name : b.name;
  return out;
}

/** The weather `t` seconds in, for a mode (auto runs the loop; any other mode holds its state). */
export function weatherAt(mode: WeatherMode, t: number): Weather {
  if (mode !== "auto") return WEATHER[mode];
  const i = Math.floor(t / STEP);
  const into = t - i * STEP;
  const a = WEATHER[LOOP[((i % LOOP.length) + LOOP.length) % LOOP.length]];
  const b = WEATHER[LOOP[(((i + 1) % LOOP.length) + LOOP.length) % LOOP.length]];
  if (into < STEP - FADE) return a;
  const u = (into - (STEP - FADE)) / FADE;
  return blend(a, b, u * u * (3 - 2 * u));
}

/** Ease from one weather toward another (the button pinning a new state): `t` 0..1. */
export const easeWeather = blend;

const MODES: WeatherMode[] = ["auto", "clear", "cloudy", "rain", "storm"];
export const nextWeather = (m: WeatherMode): WeatherMode => MODES[(MODES.indexOf(m) + 1) % MODES.length];
export const WEATHER_KEY = "house-weather";
export function readWeather(v: string | null): WeatherMode {
  return MODES.includes(v as WeatherMode) ? (v as WeatherMode) : "auto";
}

const ca = new THREE.Color(), cb = new THREE.Color();
const grey = (c: string, to: string, t: number, k = 1) => "#" + ca.set(c).lerp(cb.set(to), t).multiplyScalar(k).getHexString();

/**
 * The light under a weather: cloud greys the sky toward the cloud colour and dims and softens the sun; the sky
 * light stays, so the shade does not go black; the lights round the house come on earlier.
 */
export function applyWeather(p: Preset, w: Weather): Preset {
  if (w.cover <= WEATHER.clear.cover + 1e-6 && w.sun >= 1) return { ...p };
  const c = Math.max(0, (w.cover - WEATHER.clear.cover) / (1 - WEATHER.clear.cover));
  const night = p.stars;
  // the cloud's own colour: grey by day, lit by the horizon at dusk, near black at night
  const cloud = grey("#8d949c", p.skyHorizon, 0.25, 1 - 0.85 * night);
  return {
    ...p,
    skyTop: grey(p.skyTop, cloud, c * 0.9),
    skyHorizon: grey(p.skyHorizon, cloud, c * 0.8),
    sun: p.sun * w.sun,
    sunColor: grey(p.sunColor, "#dfe4ea", c * 0.6),
    hemi: p.hemi * (1 + 0.25 * c),
    hemiSky: grey(p.hemiSky, "#b5bcc4", c * 0.6 * (1 - night)),
    exposure: p.exposure * (1 + 0.08 * c),
    patch: p.patch * w.sun,
    cityLights: Math.max(p.cityLights, Math.min(1, c * 0.45 + w.rain * 0.3)),
  };
}
