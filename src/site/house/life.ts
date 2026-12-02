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
