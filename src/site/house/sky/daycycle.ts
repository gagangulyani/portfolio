import { PRESETS, mix, type Preset } from "../daylight";
import type { V3 } from "../kit";

// The day passing over the house: one whole day every six minutes, starting from the visitor's own hour. The sun
// takes its real path for Delhi's latitude on today's date (east, through the south, to the west), the moon rises
// opposite with today's phase, and the light blends through the morning, golden and night presets as the sun
// climbs and sinks. Pure functions of (hour, date), so any moment can be asked for directly.

export const DAY_SECONDS = 360;
const LAT = (28.6 * Math.PI) / 180;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** The hour of day `seconds` after a start hour of `h0`. */
export function hourAt(h0: number, seconds: number): number {
  const h = (h0 + (seconds / DAY_SECONDS) * 24) % 24;
  return h < 0 ? h + 24 : h;
}

function declination(date: Date) {
  const start = new Date(date.getFullYear(), 0, 0);
  const day = (date.getTime() - start.getTime()) / 86400000;
  return rad(-23.44) * Math.cos(((2 * Math.PI) / 365) * (day + 10));
}

/** Toward the sun at `hour` (local solar time) on `date`: x east, y up, z south. */
export function sunDir(hour: number, date: Date): V3 {
  const d = declination(date);
  const H = rad((hour - 12) * 15);
  const up = Math.sin(LAT) * Math.sin(d) + Math.cos(LAT) * Math.cos(d) * Math.cos(H);
  const east = -Math.cos(d) * Math.sin(H);
  const north = Math.cos(LAT) * Math.sin(d) - Math.sin(LAT) * Math.cos(d) * Math.cos(H);
  const l = Math.hypot(up, east, north);
  return [east / l, up / l, -north / l];
}

/** The sun's height above the horizon, in degrees. */
export function sunAltitude(hour: number, date: Date): number {
  return deg(Math.asin(sunDir(hour, date)[1]));
}

const SYNODIC = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
/** The moon's phase, 0..1: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export function moonPhase(date: Date): number {
  const p = ((date.getTime() - NEW_MOON) / 86400000 / SYNODIC) % 1;
  return p < 0 ? p + 1 : p;
}

/** Toward the moon: it runs behind the sun by its phase (a full moon rises at sunset, a new one with the sun). */
export function moonDir(hour: number, phase: number, date: Date): V3 {
  return sunDir(hour - phase * 24, date);
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * How brightly the lights round the house burn, 0..1, for a sun `alt` degrees up under `cover` (0..1) of cloud:
 * off by day, coming on through golden hour, full once the sun is 6° down. Cloud brings them on earlier.
 */
export function lightsLevel(alt: number, cover: number): number {
  const a = alt - 12 * cover;
  if (a >= 20) return 0;
  if (a <= -6) return 1;
  return smooth(20, -6, a);
}

const norm = (v: V3): V3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const lerp3 = (a: V3, b: V3, t: number): V3 => norm([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);

/** The outside light at `hour` on `date`: the presets blended by the sun's height, lit from the sun or the moon. */
export function cyclePreset(hour: number, date: Date): Preset {
  const alt = sunAltitude(hour, date);
  let p: Preset;
  if (alt >= 25) p = { ...PRESETS.morning };
  else if (alt >= 6) p = mix(PRESETS.golden, PRESETS.morning, (alt - 6) / 19);
  else if (alt >= -6) p = mix(PRESETS.night, PRESETS.golden, (alt + 6) / 12);
  else p = { ...PRESETS.night };
  // by night the light comes from the moon while it is up, else from high in the sky (starlight)
  const moon = moonDir(hour, moonPhase(date), date);
  const night = lerp3(PRESETS.night.sunDir, moon, smooth(0.08, 0.3, moon[1]));
  // low sun: keep it a little above the ground, so the light never comes from below
  const sun = sunDir(hour, date);
  const day = norm([sun[0], Math.max(sun[1], 0.12), sun[2]]);
  p.sunDir = lerp3(night, day, smooth(-6, 0, alt));
  p.cityLights = lightsLevel(alt, 0);
  return p;
}
