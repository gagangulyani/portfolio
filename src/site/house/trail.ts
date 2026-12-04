// The stone trail up the north mountain: four flights across the slope, a landing at each of the three turns, and
// in every flight two short rests that break it into three runs of steps. Each flight is straight in plan; its
// height is measured along it, so a step is level from one side to the other. At a turn the flight arriving and the
// flight leaving lie side by side on the landing, a wall's width apart, as on a real switchback stair.

export type P3 = [number, number, number];

/** The ledge's height, where the trail ends. */
export const TRAIL_TOP = 30;
/** Half the walkable width of a flight. */
export const TRAIL_HALF = 0.8;
/** How long a rest is, along the flight. */
const REST = 1.6;
/** The stride a step is sized for: two risers and a tread. */
const STRIDE = 0.62;

export type Landing = { x: number; z: number; y: number; hx: number; hz: number };
/** The landings at the turns: centre, height, half-size in x and z. */
export const LANDINGS: Landing[] = [
  { x: 10, z: -49, y: 7.5, hx: 1.5, hz: 2 },
  { x: -10, z: -54, y: 15, hx: 1.5, hz: 2 },
  { x: 10, z: -59, y: 22.5, hx: 1.5, hz: 2 },
];
/** Where on a landing's inner edge the flights meet it: the one below to the south, the one above to the north. */
const ARRIVE = 1.05;

export type Run = { s0: number; s1: number; h0: number; h1: number; count: number; rise: number; tread: number };
export type Flight = {
  a: P3;
  b: P3;
  len: number;
  /** along the flight, in plan */
  dir: [number, number];
  /** across it, pointing downhill (south) */
  side: [number, number];
  runs: Run[];
};

function flight(a: P3, b: P3, flat0: number, flat1: number): Flight {
  const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz);
  const dir: [number, number] = [dx / len, dz / len];
  let side: [number, number] = [-dir[1], dir[0]];
  if (side[1] < 0) side = [-side[0], -side[1]];
  const runLen = (len - flat0 - flat1 - 2 * REST) / 3, up = (b[1] - a[1]) / 3;
  // as many steps as make the stride closest to a comfortable one
  let count = 12;
  for (let n = 12; n <= 18; n++) if (Math.abs(2 * (up / n) + runLen / n - STRIDE) < Math.abs(2 * (up / count) + runLen / count - STRIDE)) count = n;
  const runs: Run[] = [];
  for (let k = 0; k < 3; k++) {
    const s0 = flat0 + k * (runLen + REST);
    runs.push({ s0, s1: s0 + runLen, h0: a[1] + k * up, h1: a[1] + (k + 1) * up, count, rise: up / count, tread: runLen / count });
  }
  return { a, b, len, dir, side, runs };
}

const edge = (l: Landing, north: boolean): P3 => [l.x - Math.sign(l.x) * (l.hx - 0.05), l.y, l.z + (north ? -ARRIVE : ARRIVE)];
/** The flights, foot to top. */
export const FLIGHTS: Flight[] = (() => {
  const ends: [P3, P3][] = [];
  let from: P3 = [-10, 0, -44];
  for (const l of LANDINGS) {
    ends.push([from, edge(l, false)]);
    from = edge(l, true);
  }
  // the last step lands just over the ledge's edge, so there is no gap between them
  ends.push([from, [-10, TRAIL_TOP, -64.45]]);
  return ends.map(([a, b], i) => flight(a, b, i === 0 ? 0.8 : 0.5, i === ends.length - 1 ? 1.2 : 0.5));
})();

export function runsOf(f: Flight) {
  return f.runs;
}

/** The floor's height `s` metres along a flight: flat on the rests, up each run in its steps' line. */
export function heightAlong(f: Flight, s: number) {
  let h = f.a[1];
  for (const r of f.runs) {
    if (s <= r.s0) return h;
    if (s < r.s1) return r.h0 + r.rise * Math.min(r.count, (s - r.s0) / r.tread + 0.5);
    h = r.h1;
  }
  return h;
}

/** The line of a flight's step nosings: like the floor, but straight up each run instead of stepped. */
export function rampAlong(f: Flight, s: number) {
  for (const r of f.runs) if (s >= r.s0 && s <= r.s1) return r.h0 + ((s - r.s0) / (r.s1 - r.s0)) * (r.h1 - r.h0);
  return heightAlong(f, s);
}

/** The flight (x, z) is on, with the floor's height there, how far along and how far across; or null. */
export function flightAt(x: number, z: number, half = TRAIL_HALF) {
  for (const f of FLIGHTS) {
    const px = x - f.a[0], pz = z - f.a[2];
    const s = px * f.dir[0] + pz * f.dir[1], lat = px * f.side[0] + pz * f.side[1];
    if (s >= 0 && s <= f.len && Math.abs(lat) <= half) return { f, s, lat, h: heightAlong(f, s) };
  }
  return null;
}

/** The landing (x, z) is on (grown by `grow` metres), or null. */
export function landingAt(x: number, z: number, grow = 0) {
  return LANDINGS.find((l) => Math.abs(x - l.x) <= l.hx + grow && Math.abs(z - l.z) <= l.hz + grow) ?? null;
}

/** The trail's floor at (x, z) reachable from feet height `feet`, or null off the trail. */
export function trailFloor(x: number, z: number, feet: number): number | null {
  const l = landingAt(x, z);
  if (l && Math.abs(l.y - feet) < 0.6) return l.y;
  const on = flightAt(x, z);
  return on && Math.abs(on.h - feet) < 0.6 ? on.h : null;
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
/** How far out from a flight's centre the stone reaches: the floor, and a wall either side. */
export const TRAIL_BODY = TRAIL_HALF + 0.38;
/** The retaining wall's top above the floor, uphill; the parapet's top, downhill. */
export const RETAIN = 1.1;
export const PARAPET = 0.9;
const BANK = 3.5;

/** How far (x, z) is from the trail's stone, in plan: 0 on it. */
export function trailGap(x: number, z: number) {
  let d = Infinity;
  for (const f of FLIGHTS) {
    const px = x - f.a[0], pz = z - f.a[2];
    const s = Math.min(f.len, Math.max(0, px * f.dir[0] + pz * f.dir[1])), lat = px * f.side[0] + pz * f.side[1];
    const along = Math.abs(px * f.dir[0] + pz * f.dir[1] - s);
    d = Math.min(d, Math.hypot(along, Math.max(0, Math.abs(lat) - TRAIL_BODY)));
  }
  for (const l of LANDINGS) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(x - l.x) - l.hx - 0.4), Math.max(0, Math.abs(z - l.z) - l.hz - 0.4)));
  return d;
}

export type Rect = { cx: number; cz: number; ux: number; uz: number; hl: number; hw: number };
/**
 * The trail's stone in plan, as rectangles (centre, the long axis, half-length and half-width): every flight out to
 * the outer faces of its walls, every landing out to its walls. The mountain is not drawn inside them: the stone
 * goes metres deep there and fills the space.
 */
export const FOOTPRINTS: Rect[] = [
  ...FLIGHTS.map((f) => ({ cx: f.a[0] + (f.dir[0] * f.len) / 2, cz: f.a[2] + (f.dir[1] * f.len) / 2, ux: f.dir[0], uz: f.dir[1], hl: f.len / 2 + 0.02, hw: TRAIL_HALF + 0.32 })),
  ...LANDINGS.map((l) => ({ cx: l.x, cz: l.z, ux: 1, uz: 0, hl: l.hx + 0.3, hw: l.hz + 0.3 })),
];
/** Is (x, z) inside the trail's stone? The same test the mountain's shader makes. */
export function inFootprint(x: number, z: number) {
  return FOOTPRINTS.some((r) => {
    const dx = x - r.cx, dz = z - r.cz;
    return Math.abs(dx * r.ux + dz * r.uz) < r.hl && Math.abs(-dx * r.uz + dz * r.ux) < r.hw;
  });
}

/**
 * The mountain's ground `natural` metres up at (x, z), reshaped round the trail: banked up to the top of the
 * retaining wall on each flight's uphill side and to the foot of the parapet on its drop side, easing back into the
 * slope over a few metres. Under the stone itself it runs on smoothly from one bank to the other; it is not drawn
 * there (see FOOTPRINTS), so nothing of it shows over a step, and it has no edge for the grid to zigzag along.
 */
export function trailGround(x: number, z: number, natural: number) {
  let sum = 0, weight = 0;
  for (const f of FLIGHTS) {
    const px = x - f.a[0], pz = z - f.a[2];
    const s = px * f.dir[0] + pz * f.dir[1], lat = px * f.side[0] + pz * f.side[1];
    if (s < -BANK || s > f.len + BANK || Math.abs(lat) > TRAIL_BODY + BANK) continue;
    const floor = rampAlong(f, Math.min(f.len, Math.max(0, s)));
    const up = floor + RETAIN - 0.05, down = floor - 0.6;
    const target = Math.abs(lat) <= TRAIL_BODY ? up + ((lat + TRAIL_BODY) / (2 * TRAIL_BODY)) * (down - up) : lat < 0 ? up : down;
    const beyond = Math.max(Math.abs(lat) - TRAIL_BODY, s < 0 ? -s : s > f.len ? s - f.len : 0);
    const w = 1 - smooth(beyond / BANK);
    sum += target * w;
    weight += w;
  }
  for (const l of LANDINGS) {
    const ox = Math.abs(x - l.x) - l.hx - 0.38, oz = Math.abs(z - l.z) - l.hz - 0.38;
    if (ox > BANK || oz > BANK) continue;
    const up = l.y + RETAIN - 0.05, down = l.y - 0.6;
    const north = l.z - l.hz - 0.38, south = l.z + l.hz + 0.38;
    const target = z <= north ? up : z >= south ? down : up + ((z - north) / (south - north)) * (down - up);
    const w = 1 - smooth(Math.max(0, ox, oz) / BANK);
    sum += target * w;
    weight += w;
  }
  if (weight === 0) return natural;
  // the trail's banks, weighed where they meet, and the natural slope taking over as they fade
  return weight >= 1 ? sum / weight : natural * (1 - weight) + sum;
}
