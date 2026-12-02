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

/** Where chaos drone `seed` is: swarming over the north, never past the garden's edge (z = -12). */
export const CHAOS_DRONES = { centre: [0, 0, -46] as V3, radius: [6, 18] as [number, number], height: [12, 28] as [number, number], speed: 0.04 };
export function chaosDroneAt(seed: number, t: number): V3 {
  const flock = seed % 3;
  const centre: V3 = [CHAOS_DRONES.centre[0] + (flock - 1) * 6, 0, CHAOS_DRONES.centre[2] - flock * 3];
  return loopPath(seed + 200, t, centre, CHAOS_DRONES.radius, CHAOS_DRONES.height, CHAOS_DRONES.speed);
}
