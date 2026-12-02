import type { V3 } from "./kit";

// Pure motion helpers for life outside the house: smooth looping paths and rare soft pulses.
// Everything is a function of (seed, time), so nothing drifts and nothing needs saving between frames.

/** Repeatable 0..1 noise from a seed and an index. */
export function hash(seed: number, k: number): number {
  const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * A smooth loop around `centre`: circling at `speed` rad/s, breathing in and out between `radius`,
 * and drifting up and down between `height`.
 */
export function loopPath(seed: number, t: number, centre: V3, radius: [number, number], height: [number, number], speed: number): V3 {
  const dir = hash(seed, 1) < 0.5 ? -1 : 1;
  const a = hash(seed, 2) * Math.PI * 2 + dir * speed * (0.7 + hash(seed, 3) * 0.6) * t;
  const rMid = (radius[0] + radius[1]) / 2, rAmp = (radius[1] - radius[0]) / 2;
  const r = rMid + rAmp * Math.sin(t * 0.05 * (0.5 + hash(seed, 4)) + hash(seed, 5) * 6.28);
  const yMid = (height[0] + height[1]) / 2, yAmp = (height[1] - height[0]) / 2;
  const y = yMid + yAmp * Math.sin(t * 0.11 * (0.5 + hash(seed, 6)) + hash(seed, 7) * 6.28);
  return [centre[0] + Math.cos(a) * r, centre[1] + y, centre[2] + Math.sin(a) * r];
}

/**
 * 0..1: a soft bump `length` seconds long, after gaps of `every` seconds (random within the range).
 * Event k starts at a time fixed by the seed, so any t can be asked for directly.
 */
export function pulse(seed: number, t: number, every: [number, number], length: number): number {
  let start = hash(seed, 0) * every[1];
  for (let k = 1; start <= t; k++) {
    const u = (t - start) / length;
    if (u < 1) return Math.sin(Math.PI * u);
    start += length + every[0] + hash(seed, k) * (every[1] - every[0]);
  }
  return 0;
}

export type Scheduled = ((t: number) => number[]) & { event(id: number): { start: number; length: number; kind: number } };

/**
 * Rare events with calm pacing: a new one starts every `gap` seconds (random within the range), each lasting 2-4 s,
 * and no more than `max` run at once (a start waits for a free slot). Returns the ids active at time t;
 * `event(id)` gives its start, length and a 0..1 `kind` for picking what it is.
 */
export function scheduler(seed: number, max: number, gap: [number, number]): Scheduled {
  const events: { start: number; length: number; kind: number }[] = [];
  let next = hash(seed, 0) * gap[0];
  const grow = (until: number) => {
    while (next <= until + 4) {
      const k = events.length;
      let start = next;
      // wait for a free slot
      const busy = () => events.filter((e) => e.start <= start && start < e.start + e.length);
      while (busy().length >= max) start = Math.min(...busy().map((e) => e.start + e.length));
      events.push({ start, length: 2 + hash(seed, k * 3 + 1) * 2, kind: hash(seed, k * 3 + 2) });
      next = start + gap[0] + hash(seed, k * 3 + 3) * (gap[1] - gap[0]);
    }
  };
  const fn = ((t: number) => {
    grow(t);
    const out: number[] = [];
    for (let i = events.length - 1; i >= 0 && events[i].start > t - 5; i--) {
      const e = events[i];
      if (e.start <= t && t < e.start + e.length) out.push(i);
    }
    return out;
  }) as Scheduled;
  fn.event = (id) => events[id];
  return fn;
}

// ---------- the storm at sea ----------
const G = 9.81;
export type Swell = { T: number; amp: number; dir: [number, number] };
/**
 * Two deep-water swells crossing at 30°, rolling in from the north toward the shore (+z).
 * Deep water: wavelength g·T²/2π, crest speed g·T/2π, so the long swell runs fast and the short one slower.
 */
export const SWELLS: Swell[] = [
  { T: 8, amp: 0.6, dir: [0, 1] },
  { T: 5.3, amp: 0.3, dir: [Math.sin(Math.PI / 6), Math.cos(Math.PI / 6)] },
];
/** Height of one swell at (x, z), time t. */
export function wave(w: Swell, x: number, z: number, t: number): number {
  const omega = (2 * Math.PI) / w.T;
  const k = (omega * omega) / G; // deep-water dispersion: ω² = g·k
  return w.amp * Math.cos(k * (w.dir[0] * x + w.dir[1] * z) - omega * t);
}
/** Sea height at (x, z), time t. */
export function swell(x: number, z: number, t: number): number {
  return SWELLS.reduce((h, w) => h + wave(w, x, z, t), 0);
}

export type Strike = { start: number; flickers: number[] };
const strikeCache = new Map<boolean, Strike[]>();
/** Lightning strikes that start in [t0, t1): every 6-14 s at night, every 18-30 s by day; each 2-3 flickers in 0.6 s. */
export function strikesBetween(t0: number, t1: number, night: boolean): Strike[] {
  const list = strikeCache.get(night) ?? [];
  strikeCache.set(night, list);
  const seed = night ? 71 : 37;
  const gap: [number, number] = night ? [6, 14] : [18, 30];
  while (!list.length || list[list.length - 1].start < t1) {
    const k = list.length;
    const prev = k ? list[k - 1].start : 0;
    const start = prev + gap[0] + hash(seed, k * 5) * (gap[1] - gap[0]);
    const n = 2 + Math.floor(hash(seed, k * 5 + 1) * 2); // at most 3: no more than three flashes a second (WCAG 2.3.1)
    const flickers = Array.from({ length: n }, (_, j) => start + (j / n) * 0.5 + hash(seed, k * 5 + 2 + j) * 0.05);
    list.push({ start, flickers });
  }
  return list.filter((s) => s.start >= t0 && s.start < t1);
}
/** Flash strength 0..1 at time t: each flicker is a sharp 80 ms bump, later ones dimmer. Never flashes for reduced motion. */
export function lightning(t: number, night: boolean, reduced: boolean): number {
  if (reduced) return 0;
  let v = 0;
  for (const s of strikesBetween(t - 0.7, t + 0.001, night))
    s.flickers.forEach((f, j) => {
      const u = (t - f) / 0.08;
      if (u >= 0 && u < 1) v = Math.max(v, Math.sin(Math.PI * u) * (1 - j * 0.2));
    });
  return v;
}

/** The lighthouse beam's heading: one turn every 10 s. */
export function beamAngle(t: number): number {
  const a = ((2 * Math.PI * t) / 10) % (2 * Math.PI);
  return a < 0 ? a + 2 * Math.PI : a;
}

// ---------- wind over the meadow ----------
/** The steady sway, -1..1: back and forth once every 2 s. */
export function sway(t: number): number {
  return Math.sin(Math.PI * t);
}
/** Gusts, 0..1: soft fronts rolling across the meadow toward +x at 3 m/s. */
export function gust(x: number, t: number): number {
  const u = (x - 3 * t) / 9; // one front every 9·2π m, about every 19 s at a given spot
  return Math.pow(0.5 + 0.5 * Math.sin(u) * Math.sin(u * 0.37 + 1.3), 2);
}
/** How far grass at (x, z) leans at time t, -1..1: a small sway, pushed over by gusts. */
export function wind(x: number, z: number, t: number): number {
  return 0.35 * sway(t + z * 0.05) * (1 - gust(x, t)) + 0.65 * gust(x, t);
}
