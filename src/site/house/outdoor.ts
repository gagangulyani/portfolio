// The walk map outside the house: the lawn all round it inside the hedge, the meadow past the front gate, the
// path north through the back gate to the river, the gap the river opens, the trail's switchbacks up the north
// mountain, and the ledge the Stoa stands on. Pure data and functions; heights are the ground under your feet.
// x runs east, z south (north is -z), y up.

import { FLIGHTS, TRAIL_TOP, inFootprint, trailFloor } from "./trail";

export type P3 = [number, number, number];

/** Inside the house's outer walls (the house has its own walk map). */
export function inHouse(x: number, z: number) {
  return (x >= -9 && x <= 9 && z >= -5 && z <= 3) || (x >= -2.5 && x <= 2.5 && z >= -9 && z <= -5);
}
const nearHouse = (x: number, z: number) => (x >= -9.35 && x <= 9.35 && z >= -5.35 && z <= 3.35) || (x >= -2.85 && x <= 2.85 && z >= -9.35 && z <= -5);

/** The plot inside the hedge (the hedge's middle line), with a gate at the front and one at the back. */
export const PLOT = { x0: -15, x1: 15, z0: -16, z1: 11.6 };
export const FRONT_GATE = { x: 0, half: 1.6 };
export const BACK_GATE = { x: 0, half: 1.1 };

/** Trees round the house (the baked jacarandas), the last two framing the garden's view north. */
export const TREES: [number, number][] = [
  [-14, -9.5], [-6, -13.5], [6, -13], [11, -11.5], [-12.5, -6], [-12, 0], [-12.5, 5], [12.5, -5], [12, 1], [12.5, 6], [-9, 9], [9, 9.5],
  [-4.6, -12.6], [4.4, -13.2],
];
/** The tree with the swing, in the meadow. */
export const SWING_TREE: [number, number] = [5.2, 13.6];
/** The lake in the meadow: its water (an ellipse) and the sand round it. */
export const LAKE = { x: -4, z: 24, rx: 13, rz: 6, sandX: 14.2, sandZ: 7 };

/**
 * The river: east-west across the valley north of the house. Its water lies at `water`, its bed at `bed`; the gap
 * it opens to let you through runs along x = 0, `gap` wide, between walls of water `wall` high.
 */
export const RIVER = { south: -25, north: -39, mid: -32, water: -0.35, bed: -0.9, bank: 1.5, gap: 4, wall: 3.6 };

/** The bed under the gap, sloping down from each bank. */
export function bedHeight(z: number) {
  const fromSouth = (RIVER.south - z) / RIVER.bank, fromNorth = (z - RIVER.north) / RIVER.bank;
  return RIVER.bed * Math.min(1, Math.max(0, Math.min(fromSouth, fromNorth)));
}

/** The north mountain's foot, and its slope (metres up per metre north) that the trail climbs across. */
export const FOOT = -44;
export const SLOPE = 1.5;
export const LEDGE_Y = TRAIL_TOP;
/** Where the path from the river turns in to the foot of the steps, clear of the first flight's bank. */
export const TRAIL_APPROACH: P3 = [-12.5, 0, -41.2];
/** The ledge the Stoa stands on: z0 its open (south) edge, z1 the cliff behind it. */
export const LEDGE = { x0: -17, x1: 17, z0: -64.3, z1: -73.4 };
/** The Stoa's columns and herms, which you walk round. */
export const STOA = { z: -69, front: -66, back: -72, half: 15, columns: 12, herms: [-10, -5, 0, 5, 10], hermZ: -71.2 };
export const COLUMNS: [number, number][] = Array.from({ length: STOA.columns }, (_, i) => [-STOA.half + (i * 2 * STOA.half) / (STOA.columns - 1), STOA.front]);

const within = (x: number, z: number, pts: [number, number][], r: number) => pts.some(([px, pz]) => Math.hypot(x - px, z - pz) < r);

/** In the way on the lawn: trees, the deck's posts, the basin, the garden's low hedge. */
function blockedOnLawn(x: number, z: number) {
  if (within(x, z, TREES, 0.45)) return true;
  if (within(x, z, [[-2.6, -10.2], [2.6, -10.2]], 0.2)) return true;
  if (Math.hypot(x + 1.25, z + 10.95) < 0.55) return true;
  if (z > -13.3 && z < -12.5 && ((x > -7.3 && x < -0.55) || (x > 0.75 && x < 7.3))) return true;
  return false;
}

const flat = (feet: number, y: number) => (Math.abs(feet - y) < 0.6 ? y : null);

// ---------- the open ground ----------
// Past the house's plot, the river and the trail, you can walk anywhere the ground lets you: up the hills, along
// the valley, to the foot of the mountains, until it grows too steep to climb.
// the ground's heights, sampled every half metre into tiles as they are first walked on, and read between them:
// the scene's height function is too costly to call several times a step
const CELL = 0.5, TILE = 32;
let source: (x: number, z: number) => number = () => 0;
let tiles = new Map<number, Float32Array>();
function sample(i: number, j: number) {
  const ti = Math.floor(i / TILE), tj = Math.floor(j / TILE), key = ti * 100003 + tj;
  let t = tiles.get(key);
  if (!t) {
    t = new Float32Array(TILE * TILE);
    for (let b = 0; b < TILE; b++) for (let a = 0; a < TILE; a++) t[b * TILE + a] = source((ti * TILE + a) * CELL, (tj * TILE + b) * CELL);
    tiles.set(key, t);
  }
  return t[(j - tj * TILE) * TILE + (i - ti * TILE)];
}
function terrain(x: number, z: number) {
  const u = x / CELL, v = z / CELL, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  return sample(i, j) * (1 - fu) * (1 - fv) + sample(i + 1, j) * fu * (1 - fv) + sample(i, j + 1) * (1 - fu) * fv + sample(i + 1, j + 1) * fu * fv;
}
/** The open ground's height at (x, z): the scene sets it (the mountains, the hills); flat until it does. */
export function setTerrain(f: (x: number, z: number) => number) {
  source = f;
  tiles = new Map();
}
const obstacles: [number, number, number][] = [
  // the windmill's tower
  [-26, 50, 2.2],
];
/** Things standing on the open ground that you walk round: (x, z, radius). */
export function addObstacles(list: [number, number, number][]) {
  obstacles.push(...list);
}
/** The steepest ground you can walk up (rise over run): about 37 degrees. */
export const MAX_SLOPE = 0.75;
/** How far out the world goes, from the house: past the foot of the mountains, where no path leads. */
export const WORLD_R = 520;

function openGround(x: number, z: number, feet: number): number | null {
  if (x * x + z * z > WORLD_R * WORLD_R) return null;
  if (obstacles.some(([ox, oz, r]) => (x - ox) ** 2 + (z - oz) ** 2 < r * r)) return null;
  const h = terrain(x, z), e = 0.4;
  const gx = (terrain(x + e, z) - terrain(x - e, z)) / (2 * e), gz = (terrain(x, z + e) - terrain(x, z - e)) / (2 * e);
  if (gx * gx + gz * gz > MAX_SLOPE * MAX_SLOPE) return null;
  return flat(feet, h);
}

/** Ground height at (x, z) outside the house reachable from feet height `feet`, or null. `open`: the river is parted. */
export function outdoorFloor(x: number, z: number, feet: number, open: boolean): number | null {
  if (inHouse(x, z)) return null;
  // the ledge, and the trail up to it
  if (x >= LEDGE.x0 && x <= LEDGE.x1 && z <= LEDGE.z0 && z >= LEDGE.z1) {
    if (within(x, z, COLUMNS, 0.45) || within(x, z, STOA.herms.map((hx) => [hx, STOA.hermZ] as [number, number]), 0.45)) return null;
    return flat(feet, LEDGE_Y);
  }
  if (z < FOOT + 6) {
    const t = trailFloor(x, z, feet);
    if (t !== null) return t;
    // the trail's walls: not to be climbed over from beside it
    if (inFootprint(x, z)) return null;
  }
  // the gap in the river, while it is open
  if (z < RIVER.south && z > RIVER.north) {
    if (!open || Math.abs(x) > RIVER.gap / 2 - 0.4) return null;
    const h = bedHeight(z);
    return Math.abs(h - feet) < 0.6 ? h : null;
  }
  // the valley north of the river, and the meadow between the back gate and the river: open ground
  if (z <= RIVER.north || (z >= RIVER.south && z < PLOT.z0 - 0.7)) return openGround(x, z, feet);
  // through the gates
  // beside the plot, outside its hedge: open ground
  if (x < PLOT.x0 - 0.7 || x > PLOT.x1 + 0.7) return openGround(x, z, feet);
  if (z >= PLOT.z0 - 0.7 && z <= PLOT.z0 + 0.7) return Math.abs(x - BACK_GATE.x) < BACK_GATE.half - 0.2 ? 0 : null;
  if (z >= PLOT.z1 - 0.5 && z <= PLOT.z1 + 0.5) return Math.abs(x - FRONT_GATE.x) < FRONT_GATE.half - 0.4 ? 0 : null;
  // the meadow in front, round the lake, and on into the hills
  if (z > PLOT.z1) {
    if (((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2 < 1) return null;
    if (within(x, z, [SWING_TREE], 0.5)) return null;
    return openGround(x, z, feet);
  }

  // the lawn round the house
  if (x < PLOT.x0 + 0.7 || x > PLOT.x1 - 0.7) return null;
  if (nearHouse(x, z) || blockedOnLawn(x, z)) return null;
  return 0;
}

// ---------- walking there and back ----------
/** Waypoints outside (feet heights): round the house both ways, out the back gate, through the river, up the trail. */
const NODES: Record<string, P3> = {
  porch: [0, 0, 4.4],
  w1: [-10.6, 0, 4.4], w2: [-10.6, 0, -12],
  e1: [10.2, 0, 4.4], e2: [10.2, 0, -12],
  garden: [0.1, 0, -12], hedgeGap: [0.1, 0, -14.2], backGate: [0, 0, -16],
  bank: [0, 0, -24.8], bed1: [0, RIVER.bed, RIVER.south - RIVER.bank - 0.1], bed2: [0, RIVER.bed, RIVER.north + RIVER.bank + 0.1], far: [0, 0, -39.2],
  // the path round the west end of the bank the first flight is built on, to the foot of the steps
  approach: TRAIL_APPROACH,
  ...Object.fromEntries(FLIGHTS.flatMap((f, i) => [[`f${i}a`, f.a], [`f${i}b`, f.b]])),
  ledge: [-10, LEDGE_Y, -65], porchOfStoa: [0, LEDGE_Y, -64.9],
  frontGate: [0, 0, 11.6], meadow: [0, 0, 14],
};
const EDGES: [string, string][] = [
  ["porch", "w1"], ["w1", "w2"], ["w2", "garden"], ["porch", "e1"], ["e1", "e2"], ["e2", "garden"], ["garden", "hedgeGap"], ["hedgeGap", "backGate"],
  ["backGate", "bank"], ["bank", "bed1"], ["bed1", "bed2"], ["bed2", "far"], ["far", "approach"], ["approach", "f0a"], ...FLIGHTS.flatMap((_, i): [string, string][] => [[`f${i}a`, `f${i}b`], ...(i < FLIGHTS.length - 1 ? [[`f${i}b`, `f${i + 1}a`] as [string, string]] : [])]), [`f${FLIGHTS.length - 1}b`, "ledge"], ["ledge", "porchOfStoa"],
  ["porch", "frontGate"], ["frontGate", "meadow"],
];

/** Can you walk straight from a to b (the river taken as parted)? */
export function clearLine(a: P3, b: P3) {
  let feet = a[1];
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.1));
  for (let k = 1; k <= n; k++) {
    const f = outdoorFloor(a[0] + ((b[0] - a[0]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n, feet, true);
    if (f === null) return false;
    feet = f;
  }
  return true;
}

const d3 = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The way from one outdoor point to another (feet heights), round the house and along the path: every point, ends included. */
export function spineRoute(from: P3, to: P3): P3[] {
  if (clearLine(from, to)) return [from, to];
  const names = Object.keys(NODES);
  const links = new Map<string, [string, number][]>(names.map((n) => [n, []]));
  for (const [a, b] of EDGES) {
    const w = d3(NODES[a], NODES[b]);
    links.get(a)!.push([b, w]);
    links.get(b)!.push([a, w]);
  }
  // the two ends join the nodes they can walk to in a straight line
  links.set("@from", names.filter((n) => clearLine(from, NODES[n])).map((n) => [n, d3(from, NODES[n])]));
  names.filter((n) => clearLine(NODES[n], to)).forEach((n) => links.get(n)!.push(["@to", d3(NODES[n], to)]));
  const dist = new Map<string, number>([["@from", 0]]);
  const prev = new Map<string, string>();
  const open = new Set(["@from"]);
  while (open.size) {
    const u = [...open].reduce((a, b) => (dist.get(a)! <= dist.get(b)! ? a : b));
    open.delete(u);
    if (u === "@to") break;
    for (const [v, w] of links.get(u) ?? []) {
      const nd = dist.get(u)! + w;
      if (nd < (dist.get(v) ?? Infinity)) {
        dist.set(v, nd);
        prev.set(v, u);
        open.add(v);
      }
    }
  }
  if (!prev.has("@to")) return [from, to];
  const out: P3[] = [to];
  for (let n = prev.get("@to")!; n !== "@from"; n = prev.get(n)!) out.unshift(NODES[n]);
  out.unshift(from);
  return out;
}

// ---------- the parting ----------
/** How far you can be from the crossing for the river to part. */
export const PART_NEAR = 9; // the back gate: the river stays whole seen from the house
/** Seconds the water takes to rise into walls, or fall back. */
export const PART_TIME = 3;
/** The parting level after `dt` seconds from `level`, with you `distance` metres from the crossing. */
export function partLevel(level: number, distance: number, dt: number) {
  const goal = distance < PART_NEAR ? 1 : 0;
  const step = dt / PART_TIME;
  return goal > level ? Math.min(goal, level + step) : Math.max(goal, level - step);
}
/** How tall the walls of water stand at a parting level 0..1. */
export function wallHeight(level: number) {
  const t = Math.min(1, Math.max(0, level));
  return RIVER.wall * t * t * (3 - 2 * t);
}
