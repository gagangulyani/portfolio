import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { litByLamps } from "../ground";
import { surface, uvMetres } from "../assets";
import { sign } from "../kit";
import { LEDGE, LEDGE_Y, RIVER, TRAIL_APPROACH } from "../outdoor";
import { FLIGHTS, LANDINGS, PARAPET, RETAIN, TRAIL_HALF, rampAlong, type Flight } from "../trail";
import { northHeight } from "./mountains";
import type { Glow } from "./grounds";

// The trail as built: each flight a solid mass of limestone steps set into the slope, a parapet with a coping stone
// along its drop side and a retaining wall holding the bank on its uphill side, both one continuous wall from end to
// end; a walled landing with a bench at each turn; lanterns at the foot, every rest, every landing and the top; a
// balustrade along the ledge; and signposts along the way from the river.

/** How deep the stone goes below the floor, so no underside ever shows against the slope. */
const FOOTING = 4;
const WALL = 0.3;

/**
 * A wall following a line in plan, `w` thick: its centre runs through `pts` (x, z), its top through `tops` and its
 * bottom through `bottoms`, one per point. One mesh, joined at every bend.
 */
export function wallStrip(pts: [number, number][], tops: number[], bottoms: number[], w: number) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const n = pts.length;
  // the offset either side at each point: the mitred normal, so bends join without a gap
  const off = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l];
  });
  let along = 0;
  const quad = (a: number[], b: number[], c: number[], d: number[], ua: number[], ub: number[], uc: number[], ud: number[]) => {
    const k = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    uv.push(...ua, ...ub, ...uc, ...ud);
    // wound so each face looks out of the wall
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  };
  const side = (i: number, s: number) => [pts[i][0] + off[i][0] * s * (w / 2), pts[i][1] + off[i][1] * s * (w / 2)];
  for (let i = 0; i < n - 1; i++) {
    const seg = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    const u0 = along, u1 = along + seg;
    for (const s of [1, -1]) {
      const [ax, az] = side(i, s), [bx, bz] = side(i + 1, s);
      const A = [ax, bottoms[i], az], B = [bx, bottoms[i + 1], bz], C = [bx, tops[i + 1], bz], D = [ax, tops[i], az];
      if (s > 0) quad(A, D, C, B, [u0, bottoms[i]], [u0, tops[i]], [u1, tops[i + 1]], [u1, bottoms[i + 1]]);
      else quad(A, B, C, D, [u0, bottoms[i]], [u1, bottoms[i + 1]], [u1, tops[i + 1]], [u0, tops[i]]);
    }
    const [lx, lz] = side(i, 1), [rx, rz] = side(i, -1), [lx1, lz1] = side(i + 1, 1), [rx1, rz1] = side(i + 1, -1);
    quad([lx, tops[i], lz], [rx, tops[i], rz], [rx1, tops[i + 1], rz1], [lx1, tops[i + 1], lz1], [u0, 0], [u0, w], [u1, w], [u1, 0]);
    along = u1;
  }
  // the two ends
  for (const [i, s] of [[0, 1], [n - 1, -1]] as const) {
    const [lx, lz] = side(i, 1), [rx, rz] = side(i, -1);
    const a = [lx, bottoms[i], lz], b = [rx, bottoms[i], rz], c = [rx, tops[i], rz], d = [lx, tops[i], lz];
    if (s > 0) quad(a, b, c, d, [0, bottoms[i]], [w, bottoms[i]], [w, tops[i]], [0, tops[i]]);
    else quad(a, d, c, b, [0, bottoms[i]], [0, tops[i]], [w, tops[i]], [w, bottoms[i]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A flight's stretches of even slope: the flat ends, the three runs, the two rests. */
function sections(f: Flight): [number, number][] {
  const cut = [0];
  for (const r of f.runs) cut.push(r.s0, r.s1);
  cut.push(f.len);
  const out: [number, number][] = [];
  for (let i = 1; i < cut.length; i++) if (cut[i] - cut[i - 1] > 0.02) out.push([cut[i - 1], cut[i]]);
  return out;
}
const at = (f: Flight, s: number, lat: number): [number, number] => [f.a[0] + f.dir[0] * s + f.side[0] * lat, f.a[2] + f.dir[1] * s + f.side[1] * lat];
/** The floor along the line of the walls: up each run, the line of the step nosings. */
const wallFloor = rampAlong;

type Mats = { tread: THREE.Material; wall: THREE.Material; coping: THREE.Material; metal: THREE.Material; wood: THREE.Material };

export function trailMaterials(metal: THREE.Material): Mats {
  return {
    // pale limestone, the treads a little lighter and worn, the walls in coursed blocks
    tread: litByLamps(surface("marble", { color: "#d9d1c3", tile: 0.9 })),
    wall: litByLamps(surface("sandstone", { color: "#ddcfb5", tile: 0.9 })),
    coping: litByLamps(surface("marble", { color: "#f2eee6", tile: 1.2 })),
    metal,
    wood: surface("planks-dark", { color: "#a07a55", tile: 0.6 }),
  };
}

/** A lantern on a short post: a frosted glass box under a metal roof, lit at dusk. */
function lantern(glow: Glow, m: Mats, x: number, y: number, z: number, post: number, light: boolean, group: THREE.Group) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, post, 8), m.metal);
  pole.position.set(x, y + post / 2, z);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), m.metal);
  base.position.set(x, y + post + 0.02, z);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.22, 0.15), glow.glass);
  glass.position.set(x, y + post + 0.15, z);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 4), m.metal);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(x, y + post + 0.33, z);
  group.add(pole, base, glass, roof);
  glow.lamp([x, y + post + 0.15, z], 0.9, light ? { intensity: 2.2, distance: 8 } : { intensity: 1, distance: 4 });
}

/** A wooden signpost with one arrow board per line, each pointing its own way (radians, 0 = east, toward -z +). */
export function signpost(m: Mats, x: number, y: number, z: number, boards: { text: string; to: [number, number] }[], group: THREE.Group) {
  const post = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(0.12, 2.1, 0.12)), m.wood);
  post.position.set(x, y + 1.05, z);
  group.add(post);
  boards.forEach((b, i) => {
    const yaw = Math.atan2(-(b.to[1] - z), b.to[0] - x);
    const board = new THREE.Group();
    const plank = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(0.95, 0.24, 0.04)), m.wood);
    plank.position.x = 0.5;
    const words = sign([{ text: b.text, font: "600 84px 'Instrument Sans', sans-serif", color: "#2d241c", y: 0.52 }], 0.86, 0.2, "#e9dcc3", 768);
    const back = words.clone();
    words.position.set(0.5, 0, 0.022);
    back.position.set(0.5, 0, -0.022);
    back.rotation.y = Math.PI;
    board.add(plank, words, back);
    board.position.set(x, y + 1.85 - i * 0.3, z);
    board.rotation.y = yaw;
    group.add(board);
  });
}

export function buildTrail(group: THREE.Group, glow: Glow, metal: THREE.Material) {
  const m = trailMaterials(metal);
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), mat = new THREE.Matrix4();
  const width = TRAIL_HALF * 2 + 0.1;

  for (const f of FLIGHTS) {
    const yaw = Math.atan2(-f.dir[1], f.dir[0]);
    q.setFromAxisAngle(up, yaw);
    // the steps: each a block from its tread down into the ground, one draw for the flight
    const r0 = f.runs[0];
    const steps: THREE.Matrix4[] = [];
    for (const r of f.runs)
      for (let k = 0; k < r.count; k++) {
        const s = r.s0 + (k + 0.5) * r.tread, top = r.h0 + (k + 1) * r.rise;
        const [x, z] = at(f, s, 0);
        steps.push(mat.compose(p.set(x, top - FOOTING / 2, z), q, one).clone());
      }
    const stepMesh = new THREE.InstancedMesh(uvMetres(new THREE.BoxGeometry(r0.tread + 0.01, FOOTING, width)), m.tread, steps.length);
    steps.forEach((t, i) => stepMesh.setMatrixAt(i, t));
    stepMesh.computeBoundingSphere();
    group.add(stepMesh);
    // the flat stretches: the ends of the flight and the two rests
    const flats: [number, number, number][] = [[0, r0.s0, f.a[1]]];
    f.runs.forEach((r, i) => flats.push([r.s1, f.runs[i + 1]?.s0 ?? f.len, r.h1]));
    for (const [s0, s1, y] of flats) {
      if (s1 - s0 < 0.02) continue;
      const [x, z] = at(f, (s0 + s1) / 2, 0);
      const slab = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(s1 - s0 + 0.01, FOOTING, width)), m.tread);
      slab.position.set(x, y - FOOTING / 2, z);
      slab.quaternion.copy(q);
      group.add(slab);
    }
    // the walls, in straight raked lengths with a level break at each rest, as a mason builds them: the parapet on
    // the drop side; the retaining wall uphill, each length raised as far as the bank behind it needs, and where it
    // runs beside the next flight's parapet (near a turn) as high as that, so the two read as one wall between them
    const lat = TRAIL_HALF + WALL / 2 + 0.03;
    const next = FLIGHTS[FLIGHTS.indexOf(f) + 1];
    const last = f === FLIGHTS[FLIGHTS.length - 1];
    const neighbourTop = (x: number, z: number) => {
      if (!next) return -Infinity;
      const px = x - next.a[0], pz = z - next.a[2];
      const s2 = px * next.dir[0] + pz * next.dir[1], l2 = px * next.side[0] + pz * next.side[1];
      return s2 >= 0 && s2 <= next.len && Math.abs(l2 - lat) < 0.7 ? wallFloor(next, s2) + PARAPET - 0.01 : -Infinity;
    };
    const walls: THREE.BufferGeometry[] = [], copes: THREE.BufferGeometry[] = [];
    const build = (side: number, ss: number[], tops: number[]) => {
      const pts = ss.map((v) => at(f, v, side * lat));
      walls.push(wallStrip(pts, tops, ss.map((v) => wallFloor(f, v) - FOOTING), WALL));
      copes.push(wallStrip(pts, tops.map((t) => t + 0.07), tops.map((t) => t - 0.02), WALL + 0.1));
    };
    const cuts = [...new Set(sections(f).flat())].sort((x, y) => x - y);
    // the parapet: its height above the floor all along, raked up each run and level over each rest
    build(1, cuts, cuts.map((v) => wallFloor(f, v) + PARAPET));
    // the retaining wall: at each break, as high as the bank behind needs over the stretches either side of it, and
    // never falling as the flight climbs, so its top runs in straight lengths that only step up; on the last flight
    // it levels off at the terrace and runs on as the terrace's own edge
    const need = (v: number) => {
      const [x, z] = at(f, v, -lat - 0.25), [x2, z2] = at(f, v, -lat - 0.6), [x3, z3] = at(f, v, -lat);
      return Math.max(wallFloor(f, v) + RETAIN, northHeight(x, z) + 0.1, northHeight(x2, z2) + 0.1, neighbourTop(x3, z3));
    };
    const holdTops: number[] = [];
    cuts.forEach((v, i) => {
      let t = need(v);
      for (const w of [cuts[i - 1], cuts[i + 1]]) {
        if (w === undefined) continue;
        for (let k = 1; k < 8; k++) {
          const u = v + ((w - v) * k) / 8;
          // the straight line from here toward the next break must clear the bank all along
          t = Math.max(t, need(u) - (wallFloor(f, u) - wallFloor(f, v)));
        }
      }
      holdTops.push(Math.max(t, holdTops[i - 1] ?? -Infinity));
    });
    build(-1, cuts, last ? holdTops.map((t) => Math.min(t, LEDGE_Y)) : holdTops);
    group.add(new THREE.Mesh(mergeGeometries(walls), m.wall), new THREE.Mesh(mergeGeometries(copes), m.coping));
    // a pale stone nosing on every step, so the edges read looking down
    const noses: THREE.Matrix4[] = [];
    for (const r of f.runs)
      for (let k = 0; k < r.count; k++) {
        const [x, z] = at(f, r.s0 + k * r.tread + 0.03, 0);
        noses.push(mat.compose(p.set(x, r.h0 + (k + 1) * r.rise + 0.004, z), q, one).clone());
      }
    const noseMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.03, width - 0.02), m.coping, noses.length);
    noses.forEach((t, i) => noseMesh.setMatrixAt(i, t));
    noseMesh.computeBoundingSphere();
    group.add(noseMesh);
    // a lantern on the parapet at each rest
    for (const r of f.runs.slice(0, 2)) {
      const [x, z] = at(f, r.s1 + 0.8, lat);
      lantern(glow, m, x, r.h1 + PARAPET + 0.07, z, 0.3, false, group);
    }
  }

  // the landings: a slab, walled on its three outer sides, with a bench against the far wall
  for (const l of LANDINGS) {
    const out = Math.sign(l.x);
    const slab = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(l.hx * 2, FOOTING, l.hz * 2 + 0.1)), m.tread);
    slab.position.set(l.x, l.y - FOOTING / 2, l.z);
    group.add(slab);
    const ex = l.x + out * (l.hx + WALL / 2), sz = l.z + l.hz + WALL / 2, nz = l.z - l.hz - WALL / 2, ix = l.x - out * (l.hx + 0.03);
    const south: [number, number][] = [[ix, sz], [ex, sz], [ex, nz]];
    const sTop = south.map(() => l.y + PARAPET);
    group.add(new THREE.Mesh(wallStrip(south, sTop, south.map(() => l.y - FOOTING), WALL), m.wall));
    group.add(new THREE.Mesh(wallStrip(south, sTop.map((t) => t + 0.07), sTop.map((t) => t - 0.02), WALL + 0.1), m.coping));
    const north: [number, number][] = [[ex, nz], [ix, nz]];
    let need = l.y + RETAIN;
    for (let t = 0; t <= 1; t += 0.1) {
      const x = ex + (ix - ex) * t;
      need = Math.max(need, northHeight(x, nz - 0.25) + 0.08, northHeight(x, nz - 0.6) + 0.08);
    }
    const nTop = north.map(() => need);
    group.add(new THREE.Mesh(wallStrip(north, nTop, north.map(() => l.y - FOOTING), WALL), m.wall));
    group.add(new THREE.Mesh(wallStrip(north, nTop.map((t) => t + 0.07), nTop.map((t) => t - 0.02), WALL + 0.1), m.coping));
    // a pier with a cap where the walls meet at each corner, so every wall ends into something
    const pier = (x: number, z: number, top: number) => {
      const body = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(0.46, top - (l.y - FOOTING), 0.46)), m.wall);
      body.position.set(x, (top + l.y - FOOTING) / 2, z);
      const cap = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(0.56, 0.09, 0.56)), m.coping);
      cap.position.set(x, top + 0.045, z);
      group.add(body, cap);
    };
    pier(ix, sz, l.y + PARAPET + 0.14);
    pier(ex, sz, l.y + PARAPET + 0.14);
    pier(ex, nz, Math.max(...nTop) + 0.14);
    pier(ix, nz, Math.max(...nTop) + 0.14);
    const bench = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(0.42, 0.45, 1.5)), m.coping);
    bench.position.set(l.x + out * (l.hx - 0.3), l.y + 0.225, l.z);
    group.add(bench);
    lantern(glow, m, ex, l.y + PARAPET + 0.23, sz, 0.3, true, group);
  }

  // the foot: a broad first slab between two posts, each with its lantern
  const f0 = FLIGHTS[0];
  for (const s of [-1, 1]) {
    const [x, z] = at(f0, 0.15, s * (TRAIL_HALF + 0.25));
    const pier = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(0.45, 1.1, 0.45)), m.wall);
    pier.position.set(x, 0.55, z);
    const cap = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(0.55, 0.08, 0.55)), m.coping);
    cap.position.set(x, 1.14, z);
    group.add(pier, cap);
    lantern(glow, m, x, 1.18, z, 0.05, s > 0, group);
  }

  // the top: a balustrade along the ledge's edge, open where the last flight steps onto it. To the east it starts
  // where that flight's retaining wall meets the edge, and goes as deep as the walls do, so no end of it hangs
  const fl = FLIGHTS[FLIGHTS.length - 1];
  const gapW = 0.6 + TRAIL_HALF;
  const holdLat = -(TRAIL_HALF + WALL / 2 + 0.03);
  const meet = at(fl, (LEDGE.z0 - WALL / 2 - (fl.a[2] + fl.side[1] * holdLat)) / fl.dir[1], holdLat)[0];
  for (const [x0, x1] of [[LEDGE.x0, fl.b[0] - gapW], [meet, LEDGE.x1]] as const) {
    const pts: [number, number][] = [[x0, LEDGE.z0 - WALL / 2], [x1, LEDGE.z0 - WALL / 2]];
    const tops = pts.map(() => LEDGE_Y + PARAPET);
    group.add(new THREE.Mesh(wallStrip(pts, tops, pts.map(() => LEDGE_Y - FOOTING), WALL), m.wall));
    group.add(new THREE.Mesh(wallStrip(pts, tops.map((t) => t + 0.07), tops.map((t) => t - 0.02), WALL + 0.1), m.coping));
  }
  lantern(glow, m, fl.b[0] - gapW, LEDGE_Y + PARAPET + 0.07, LEDGE.z0 - WALL / 2, 0.45, true, group);

  // the way there from the river: a gravel path round the bank to the foot, and signposts where it turns
  const path: [number, number, number][] = [[0, 0, RIVER.north - 0.2], TRAIL_APPROACH, f0.a];
  const gravel = surface("gravel", { color: "#cfc4ae", tile: 0.9 });
  for (let i = 1; i < path.length; i++) {
    const from = new THREE.Vector3(path[i - 1][0], 0.012, path[i - 1][2]), to = new THREE.Vector3(path[i][0], 0.012, path[i][2]);
    const strip = new THREE.Mesh(uvMetres(new THREE.PlaneGeometry(1.7, from.distanceTo(to) + 1.7).rotateX(-Math.PI / 2)), gravel);
    strip.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
    strip.position.copy(from).add(to).multiplyScalar(0.5);
    group.add(strip);
  }
  signpost(m, 1.6, 0, RIVER.north - 1.2, [
    { text: "The Stoa  ↑ up the steps", to: [TRAIL_APPROACH[0], TRAIL_APPROACH[2]] },
    { text: "The house", to: [0, 10] },
  ], group);
  signpost(m, TRAIL_APPROACH[0] - 1.4, 0, TRAIL_APPROACH[2] + 0.6, [{ text: "The Stoa  ·  30 m up", to: [f0.a[0], f0.a[2]] }], group);
  // at the top, on the flat beside the last step, pointing back down the way you came
  signpost(m, fl.b[0] - 1.5, LEDGE_Y, fl.b[2] + 0.3, [{ text: "Down to the house", to: [fl.a[0], fl.a[2]] }], group);
}
