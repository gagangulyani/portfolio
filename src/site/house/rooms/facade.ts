import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { model, surface, uvMetres } from "../assets";
import type { Preset } from "../daylight";
import { M, box, canvasTex, cyl, type V3 } from "../kit";
import { ROOMS, type Opening, type RoomBox } from "../plan";
import type { RoomId } from "./shared";

// The outside of the house: a skin over every wall that faces out, so the house reads as one building from the
// porch, the rooftop and the garden, whatever the rooms inside are painted. Modern North Indian: thin brick on the
// hall, lime plaster on the wings, a sandstone plinth, chajjas over the windows, parapets on the roofs.

type Wall = "n" | "s" | "e" | "w";
/** An opening in an outside face; `room` is the room it lets into. */
export type FaceOpening = { room: RoomId; at: number; width: number; bottom: number; height: number; kind: Opening["kind"]; glazed?: boolean };
/** A rectangle of outside wall: on `wall` side of `room`, at plane `at` (z for n/s, x for e/w), from..to along it. */
export type Face = { room: RoomId; wall: Wall; at: number; from: number; to: number; y0: number; y1: number; openings: FaceOpening[] };

const OPPOSITE: Record<Wall, Wall> = { n: "s", s: "n", e: "w", w: "e" };

/** The rooftop is open: only its 1.1 m parapet stands above the workroom roof. The landing sits inside the hall. */
function top(id: RoomId, b: RoomBox) {
  return b.y0 + (id === "mosh" ? 1.1 : b.h);
}

function side(b: RoomBox, wall: Wall) {
  if (wall === "n") return { at: b.z0, from: b.x0, to: b.x1 };
  if (wall === "s") return { at: b.z1, from: b.x0, to: b.x1 };
  if (wall === "w") return { at: b.x0, from: b.z0, to: b.z1 };
  return { at: b.x1, from: b.z0, to: b.z1 };
}

/** Subtract intervals from [a, b]; returns what is left. */
function minus(a: number, b: number, cuts: [number, number][]): [number, number][] {
  let left: [number, number][] = [[a, b]];
  cuts.forEach(([c0, c1]) => {
    left = left.flatMap(([l0, l1]) => {
      if (c1 <= l0 || c0 >= l1) return [[l0, l1]];
      const out: [number, number][] = [];
      if (c0 > l0) out.push([l0, c0]);
      if (c1 < l1) out.push([c1, l1]);
      return out;
    });
  });
  return left;
}

/**
 * Every part of every room wall that faces the outside: covered neither by a neighbouring room on its other side
 * nor (the hall's east wall over the workroom) by the rooftop. Faces on one plane over the same stretch merge
 * across the floor between storeys, so a two-storey front is one face.
 */
export function outerFaces(): Face[] {
  const ids = (Object.keys(ROOMS) as RoomId[]).filter((id) => id !== "landing");
  const raw: Face[] = [];
  ids.forEach((id) => {
    const b = ROOMS[id];
    (["n", "s", "e", "w"] as Wall[]).forEach((wall) => {
      const s = side(b, wall);
      // neighbours across this wall: their opposite wall on the same plane, overlapping along it.
      // The rooftop counts at full storey height (its open air is the rooftop, with its own clad wall).
      const across = ids.filter((q) => q !== id).map((q) => ({ q, o: side(ROOMS[q], OPPOSITE[wall]) })).filter(({ o }) => Math.abs(o.at - s.at) < 1e-6 && o.to > s.from && o.from < s.to);
      const cuts = Array.from(new Set([s.from, s.to, ...across.flatMap(({ o }) => [o.from, o.to])])).filter((v) => v >= s.from && v <= s.to).sort((x, y) => x - y);
      for (let i = 0; i < cuts.length - 1; i++) {
        const [a, c] = [cuts[i], cuts[i + 1]];
        const mid = (a + c) / 2;
        const cover = across.filter(({ o }) => mid > o.from && mid < o.to).map(({ q }) => [ROOMS[q].y0, ROOMS[q].y0 + ROOMS[q].h] as [number, number]);
        minus(b.y0, top(id, b), cover)
          .filter(([y0, y1]) => y1 - y0 > 0.3) // the slab between storeys is not a wall
          .forEach(([y0, y1]) => {
            const openings = b.openings
              .filter((op) => op.wall === wall && op.at > a && op.at < c)
              .map((op) => ({ room: id, at: op.at, width: op.width, bottom: b.y0 + (op.bottom ?? 0), height: op.height, kind: op.kind, glazed: op.glazed }))
              .filter((op) => op.bottom < y1 && op.bottom + op.height > y0);
            raw.push({ room: id, wall, at: s.at, from: a, to: c, y0, y1, openings });
          });
      }
    });
  });
  // merge faces on one plane over the same stretch whose heights meet across a floor slab (< 0.3 m apart)
  const out: Face[] = [];
  raw
    .sort((x, y) => x.y0 - y.y0)
    .forEach((f) => {
      const m = out.find((g) => g.wall === f.wall && g.at === f.at && g.from === f.from && g.to === f.to && f.y0 - g.y1 < 0.3 && f.y0 >= g.y0);
      if (m) {
        m.y1 = Math.max(m.y1, f.y1);
        m.openings.push(...f.openings);
      } else out.push({ ...f, openings: [...f.openings] });
    });
  return out;
}


// ---------------------------------------------------------------- the skin itself

const SKIN = 0.04; // skin thickness, just outside the room walls
const PLINTH = 0.45;
const ROOF = 6.2; // the studio and hall roofs; the workroom's is the rooftop
/**
 * The parapet starts this far above the roof line: its underside reaches inside the wall, and at the roof line
 * it would lie on the ceiling's underside and flicker with it. Lifted, it sits inside the 0.1 m ceiling slab; the
 * wall's cladding rises as far to close the gap outside.
 */
export const PARAPET_LIFT = 0.02;

/** Outward unit direction of a wall, and how to place a box on its plane. */
function frame(f: Face) {
  const out = f.wall === "n" || f.wall === "w" ? -1 : 1;
  const alongX = f.wall === "n" || f.wall === "s";
  /** a box `len` along the wall, `h` tall, `d` deep, its back `off` metres out from the plane */
  const slab = (mat: THREE.Material, a: number, b: number, y0: number, y1: number, d: number, off: number, parent: THREE.Object3D) => {
    const len = b - a;
    const mid = (a + b) / 2;
    const c = f.at + out * (off + d / 2);
    const m = alongX ? box(len, y1 - y0, d, mat, [mid, (y0 + y1) / 2, c], parent) : box(d, y1 - y0, len, mat, [c, (y0 + y1) / 2, mid], parent);
    uvMetres(m.geometry, alongX ? a : -b, y0);
    return m;
  };
  return { out, alongX, slab };
}

/** The pieces of a rectangle on a wall that are left after cutting out openings (doors, windows, glass). */
function cutAround(a: number, b: number, y0: number, y1: number, holes: FaceOpening[]) {
  const pieces: [number, number, number, number][] = [];
  const cuts = Array.from(new Set([a, b, ...holes.flatMap((o) => [o.at - o.width / 2, o.at + o.width / 2])])).filter((v) => v >= a && v <= b).sort((x, y) => x - y);
  for (let i = 0; i < cuts.length - 1; i++) {
    const mid = (cuts[i] + cuts[i + 1]) / 2;
    const spans = holes.filter((o) => mid > o.at - o.width / 2 && mid < o.at + o.width / 2).map((o) => [o.bottom, o.bottom + o.height] as [number, number]);
    let y = y0;
    spans.sort((p, q) => p[0] - q[0]).forEach(([hb, ht]) => {
      if (hb > y) pieces.push([cuts[i], cuts[i + 1], y, Math.min(hb, y1)]);
      y = Math.max(y, ht);
    });
    if (y < y1) pieces.push([cuts[i], cuts[i + 1], y, y1]);
  }
  return pieces.filter(([p0, p1, q0, q1]) => p1 - p0 > 0.001 && q1 - q0 > 0.001);
}

/** A jaali: a perforated screen, drawn as a lattice with see-through gaps (alpha-tested, not blended). */
function jaaliTex(kind: "stone" | "brick") {
  const t = canvasTex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    if (kind === "stone") {
      // interlocking eight-point stars: the classic stone jaali
      g.fillStyle = "#fff";
      g.fillRect(0, 0, 256, 256);
      g.globalCompositeOperation = "destination-out";
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          const cx = x * 64 + 32, cy = y * 64 + 32;
          g.beginPath();
          for (let k = 0; k < 16; k++) {
            const r = k % 2 ? 13 : 25;
            const a = (k / 16) * Math.PI * 2;
            g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          }
          g.fill();
        }
    } else {
      // a brick screen: bricks laid in rows, every other one left out (the hit-and-miss bond)
      g.fillStyle = "#fff";
      for (let row = 0; row < 8; row++)
        for (let c = 0; c < 4; c++) {
          const x = c * 64 + (row % 2 ? 32 : 0);
          g.fillRect(x - 1, row * 32 + 1, 34, 30);
          if (x > 224) g.fillRect(x - 256 - 1, row * 32 + 1, 34, 30);
        }
      g.fillRect(0, 0, 256, 3);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** One marigold toran: strings of orange and yellow flowers sagging across the top of the front door. */
function toran(x0: number, x1: number, y: number, z: number, parent: THREE.Object3D) {
  const n = 26;
  const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), M.std("#ffffff", 0.8), n * 2 + 7);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  let k = 0;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = x0 + (x1 - x0) * t;
    const sag = Math.sin(t * Math.PI) * 0.1;
    flowers.setMatrixAt(k, m.makeTranslation(x, y - sag, z));
    flowers.setColorAt(k++, c.set(i % 3 === 2 ? "#ffcf2e" : "#ff8a1c"));
    flowers.setMatrixAt(k, m.makeTranslation(x, y - sag - 0.065, z));
    flowers.setColorAt(k++, c.set(i % 3 === 1 ? "#ffcf2e" : "#f2741a"));
  }
  // short strands hanging down at intervals
  for (let s = 0; s < 7; s++) {
    const t = (s + 0.5) / 7;
    flowers.setMatrixAt(k, m.makeTranslation(x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI) * 0.1 - 0.16, z));
    flowers.setColorAt(k++, c.set("#ff8a1c"));
  }
  // mango leaves between the flowers
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, 0.11).translate(0, -0.055, 0), new THREE.MeshStandardMaterial({ color: "#3f6b2a", roughness: 0.7, side: THREE.DoubleSide }), 9);
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    leaves.setMatrixAt(i, m.makeTranslation(x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI) * 0.1 - 0.1, z + 0.01));
  }
  parent.add(flowers, leaves);
}

/** Bougainvillea: magenta bracts and leaves climbing along `path` (points), spilling a little either side. */
function bougainvillea(vines: { path: V3[]; count: number }[], seed: number, parent: THREE.Object3D) {
  let s = seed;
  const count = vines.reduce((n, v) => n + v.count, 0);
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const bracts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 1), M.std("#ffffff", 0.75), count);
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 1), M.std("#3d6a2c", 0.8), Math.round(count * 0.8));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
  let path = vines[0].path;
  const at = (t: number) => {
    const f = t * (path.length - 1);
    const i = Math.min(path.length - 2, Math.floor(f));
    const u = f - i;
    return path[i].map((v, k) => v + (path[i + 1][k] - v) * u) as V3;
  };
  const place = (mesh: THREE.InstancedMesh, n: number, spread: number, bract: boolean) => {
    for (let i = 0; i < n; i++) {
      // each vine gets its share of the instances, in order
      let share = i * (count / n);
      path = vines.find((v) => (share -= v.count) < 0)?.path ?? vines[vines.length - 1].path;
      const [x, y, z] = at(r());
      p.set(x + (r() - 0.5) * spread, y + (r() - 0.5) * spread * 0.8, z + (r() - 0.5) * spread * 0.5);
      const k = 0.7 + r() * 0.8;
      sc.set(k, k * (bract ? 0.75 : 0.45), k);
      mesh.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(r() * 3, r() * 3, r() * 3)), sc));
      if (bract) mesh.setColorAt(i, c.set(["#d6246e", "#c21a63", "#e0428a", "#b3195a"][Math.floor(r() * 4)]));
    }
  };
  place(bracts, count, 0.5, true);
  place(leaves, leaves.count, 0.55, false);
  parent.add(bracts, leaves);
}

/**
 * Glass, frame bars and a drawn sheer for every outside window of the `gated` rooms: one group per room, its pieces
 * merged into one mesh per material (three draw calls a room), to show while that room itself is not drawn.
 */
export function buildBlinds(gated: RoomId[], mat: { pane: THREE.Material; bar: THREE.Material; sheer: THREE.Material }) {
  const parts = new Map<RoomId, THREE.Group>();
  outerFaces().forEach((f) => {
    const { slab } = frame(f);
    f.openings
      .filter((o) => gated.includes(o.room) && (o.kind === "window" || o.kind === "glass" || o.glazed))
      .forEach((o) => {
        if (!parts.has(o.room)) parts.set(o.room, new THREE.Group());
        const b = parts.get(o.room)!;
        const a0 = o.at - o.width / 2, a1 = o.at + o.width / 2;
        slab(mat.pane, a0, a1, o.bottom, o.bottom + o.height, 0.008, -0.03, b);
        // frame bars at the ends and at least every 1.25 m, as the room's own glazing has
        const bays = Math.max(1, Math.ceil(o.width / 1.25));
        for (let k = 0; k <= bays; k++) {
          const x = a0 + (o.width * k) / bays;
          slab(mat.bar, x - 0.025, x + 0.025, o.bottom, o.bottom + o.height, 0.06, -0.05, b);
        }
        // the sheer hangs a hand's width inside, a little short of the sill
        slab(mat.sheer, a0, a1, o.bottom + 0.02, o.bottom + o.height, 0.01, -0.14, b);
      });
  });
  const blinds = new Map<RoomId, THREE.Group>();
  parts.forEach((b, id) => {
    const out = new THREE.Group();
    out.name = `blind:${id}`;
    [mat.pane, mat.bar, mat.sheer].forEach((m) => {
      const geos = (b.children as THREE.Mesh[]).filter((c) => c.material === m).map((c) => (c.updateMatrix(), c.geometry.clone().applyMatrix4(c.matrix)));
      if (geos.length) out.add(new THREE.Mesh(mergeGeometries(geos), m));
    });
    blinds.set(id, out);
  });
  return blinds;
}

/**
 * The skin of the house. `gated` rooms load only when you go to their door; until then their room is not drawn,
 * so each of their outside openings gets its own glass with a drawn sheer behind it (`blinds`, one group per room,
 * shown while that room is hidden): by day the glass catches the light over a pale curtain, at night the curtain
 * glows warm as if a lamp were on inside.
 */
export function buildFacade(gated: RoomId[] = []) {
  const g = new THREE.Group();
  g.name = "facade";
  const plaster = surface("plaster-out", { color: "#e7d3b3", tile: 2.5, roughness: 0.95, normal: 0.6 });
  const brick = surface("brick", { color: "#e2a58c", tile: 1.2, roughness: 0.9 });
  const stone = surface("sandstone", { color: "#e8cfa5", tile: 1.5, roughness: 0.85, normal: 0.7 });
  const roofMat = surface("concrete", { color: "#b9b2a8", tile: 3 });
  const glow = new THREE.MeshBasicMaterial({ color: "#ffb860", toneMapped: false });

  const pane = new THREE.MeshPhysicalMaterial({ color: "#c9d6dc", roughness: 0.06, metalness: 0, transparent: true, opacity: 0.32, envMapIntensity: 2.5 });
  // pleats: soft light and shade across, 9 folds to the metre (the slab's UVs are in metres), a little uneven
  const pleats = canvasTex(256, 8, (x) => {
    for (let i = 0; i < 256; i++) {
      const t = (i / 256) * 9 * Math.PI * 2;
      const v = 0.82 + 0.13 * Math.sin(t) + 0.05 * Math.sin(t * 0.37 + 1.3);
      x.fillStyle = `rgb(${Math.round(255 * v)},${Math.round(250 * v)},${Math.round(238 * v)})`;
      x.fillRect(i, 0, 1, 8);
    }
  });
  pleats.wrapS = pleats.wrapT = THREE.RepeatWrapping;
  const sheer = new THREE.MeshStandardMaterial({ color: "#efe6d6", map: pleats, emissiveMap: pleats, roughness: 1, emissive: "#000000" });
  const mullion = M.std("#16191c", 0.5, 0.3);
  const blinds = buildBlinds(gated, { pane, bar: mullion, sheer });
  outerFaces().forEach((f) => {
    const { slab } = frame(f);
    const hall = f.room === "hall";
    // the wall: brick on the hall, plaster on the wings, a sandstone plinth below
    const top = f.y1 > ROOF - 0.1 ? f.y1 + PARAPET_LIFT : f.y1;
    cutAround(f.from, f.to, Math.max(f.y0, PLINTH), top, f.openings).forEach(([a, b, y0, y1]) => slab(hall ? brick : plaster, a, b, y0, y1, SKIN, 0.004, g));
    if (f.y0 < PLINTH) cutAround(f.from - 0.06, f.to + 0.06, 0, PLINTH, f.openings).forEach(([a, b, y0, y1]) => slab(stone, a, b, y0, y1, 0.1, 0.004, g));
    // every window: a sandstone surround, a sill, and a chajja shading it; the front door gets a deeper canopy
    f.openings.forEach((o) => {
      if (o.kind === "arch") return;
      const a = o.at - o.width / 2, b = o.at + o.width / 2, top = o.bottom + o.height;
      if (o.kind === "window") {
        slab(stone, a - 0.1, a, o.bottom - 0.05, top + 0.1, 0.05, SKIN, g);
        slab(stone, b, b + 0.1, o.bottom - 0.05, top + 0.1, 0.05, SKIN, g);
        slab(stone, a - 0.1, b + 0.1, top, top + 0.1, 0.05, SKIN, g);
        slab(stone, a - 0.16, b + 0.16, o.bottom - 0.07, o.bottom, 0.16, SKIN, g);
        slab(stone, a - 0.3, b + 0.3, top + 0.16, top + 0.22, 0.5, SKIN, g);
      } else if (o.kind === "door" && !o.glazed) {
        slab(stone, a - 0.12, a, o.bottom, top + 0.12, 0.06, SKIN, g);
        slab(stone, b, b + 0.12, o.bottom, top + 0.12, 0.06, SKIN, g);
        slab(stone, a - 0.12, b + 0.12, top, top + 0.12, 0.06, SKIN, g);
        slab(stone, a - 0.6, b + 0.6, top + 0.42, top + 0.5, 0.85, SKIN, g);
      } else if (o.kind === "glass" || o.glazed) {
        slab(stone, a - 0.25, b + 0.25, top + 0.12, top + 0.18, 0.45, SKIN, g);
      }
    });
    // the roof edge: a parapet round the studio and hall roofs, stone coping on every top
    if (f.y1 > ROOF - 0.1) {
      slab(plaster, f.from, f.to, f.y1 + PARAPET_LIFT, f.y1 + 0.6, 0.2, -0.16, g);
      slab(stone, f.from - 0.02, f.to + 0.02, f.y1 + 0.6, f.y1 + 0.66, 0.3, -0.2, g);
    } else slab(stone, f.from - 0.02, f.to + 0.02, f.y1, f.y1 + 0.06, 0.3, -0.24, g);
  });
  // the upper roof's east edge, over the hall's clad wall, faces the rooftop: the same parapet
  box(0.2, 0.6 - PARAPET_LIFT, 8, plaster, [2.5 - 0.06, ROOF + (0.6 + PARAPET_LIFT) / 2, -1], g);
  box(0.3, 0.06, 8.04, stone, [2.5 - 0.04, ROOF + 0.63, -1], g);

  // roof slabs: the studio and hall roof (with the hall's skylight left open), and the garden room's
  const rt = ROOF + 0.11;
  const sky = { x0: 0.9, x1: 2.4, z0: -3.0, z1: 0.5 };
  uvMetres(box(sky.x0 + 9, 0.04, 8, roofMat, [(-9 + sky.x0) / 2, rt, -1], g).geometry);
  uvMetres(box(2.5 - sky.x1, 0.04, 8, roofMat, [(sky.x1 + 2.5) / 2, rt, -1], g).geometry);
  uvMetres(box(sky.x1 - sky.x0, 0.04, sky.z0 + 5, roofMat, [(sky.x0 + sky.x1) / 2, rt, (-5 + sky.z0) / 2], g).geometry);
  uvMetres(box(sky.x1 - sky.x0, 0.04, 3 - sky.z1, roofMat, [(sky.x0 + sky.x1) / 2, rt, (sky.z1 + 3) / 2], g).geometry);
  uvMetres(box(5, 0.04, 4, roofMat, [0, 3.13, -7], g).geometry);

  // a black water tank on the hall roof, on a low brick stand: every Indian roof has one
  const tank = new THREE.Group();
  box(1.2, 0.3, 1.2, brick, [0, 0.15, 0], tank);
  const plastic = M.std("#1c1e21", 0.55);
  cyl(0.55, 0.52, 1.1, plastic, [0, 0.3 + 0.55, 0], tank, 28);
  [0.55, 0.85, 1.15].forEach((y) => cyl(0.565, 0.565, 0.03, plastic, [0, y, 0], tank, 28));
  cyl(0.2, 0.2, 0.08, plastic, [0, 1.44, 0], tank, 20);
  tank.position.set(-1.2, rt + 0.02, -3.6);
  g.add(tank);

  // ---- the front
  // the jharokha: a screened window bay on stone brackets, on the studio front over the living room's window
  const jh = new THREE.Group();
  const jw = 1.7, jd = 0.5, jy = 3.2 + 0.85, jhh = 1.35;
  box(jw + 0.16, 0.1, jd + 0.08, stone, [0, -0.05, jd / 2], jh);
  [-jw / 2 + 0.15, jw / 2 - 0.15].forEach((x) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.03, 0.5, 4, 1).rotateY(Math.PI / 4), stone);
    b.position.set(x, -0.33, jd / 2 - 0.05);
    b.scale.set(1, 1, 1.6);
    jh.add(b);
  });
  const stoneJaali = new THREE.MeshStandardMaterial({ color: "#e8cfa5", roughness: 0.85, alphaMap: jaaliTex("stone"), alphaTest: 0.5, side: THREE.DoubleSide });
  stoneJaali.alphaMap!.repeat.set(3, 2.4);
  [-jw / 3, 0, jw / 3].forEach((x) => {
    box(jw / 3 - 0.08, jhh - 0.1, 0.02, stoneJaali, [x, jhh / 2, jd], jh);
    box(0.08, jhh, 0.1, stone, [x + jw / 6, jhh / 2, jd], jh);
  });
  box(0.08, jhh, 0.1, stone, [-jw / 2, jhh / 2, jd], jh);
  [-1, 1].forEach((sx) => box(0.04, jhh, jd, stone, [(sx * jw) / 2, jhh / 2, jd / 2], jh));
  const back = box(jw, jhh, 0.01, glow, [0, jhh / 2, 0.03], jh);
  back.userData.lampGlow = true;
  box(jw + 0.4, 0.08, jd + 0.35, stone, [0, jhh + 0.04, jd / 2 + 0.1], jh);
  box(jw + 0.2, 0.1, jd + 0.15, stone, [0, jhh + 0.13, jd / 2], jh);
  jh.position.set(-5.75, jy, 3 + SKIN + 0.005);
  g.add(jh);

  // a brick jaali on the workroom's blank front wall, lit from behind at night
  const brickJaali = surface("brick", { color: "#e2a58c", tile: 1.2, roughness: 0.9 });
  brickJaali.alphaMap = jaaliTex("brick");
  brickJaali.alphaMap.repeat.set(2.2 / 1.1, 1.6 / 0.55);
  brickJaali.alphaTest = 0.5;
  box(2.2, 1.6, 0.06, brickJaali, [5.75, 1.75, 3 + SKIN + 0.08], g);
  box(2.4, 1.8, 0.02, stone, [5.75, 1.75, 3 + SKIN + 0.01], g).userData.frame = true;
  const jb = box(2.2, 1.6, 0.01, glow, [5.75, 1.75, 3 + SKIN + 0.025], g);
  jb.userData.lampGlow = true;

  // otla: stone seats either side of the front door, under the front windows
  [-1, 1].forEach((sx) => {
    box(1.1, 0.42, 0.45, stone, [sx * 1.9, 0.21, 3 + 0.225], g);
    box(1.16, 0.05, 0.5, stone, [sx * 1.9, 0.445, 3 + 0.25], g);
  });

  // a marigold toran over the front door, and diyas on the otla edges
  toran(-0.66, 0.66, 2.47, 3 + 0.1, g);
  const diyaAt: V3[] = [[-2.3, 0.5, 3.42], [-1.95, 0.5, 3.42], [-1.6, 0.5, 3.42], [1.6, 0.5, 3.42], [1.95, 0.5, 3.42], [2.3, 0.5, 3.42], [-0.62, 0.02, 3.7], [0.62, 0.02, 3.7]];
  const cups = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.03, 0.035, 12), M.std("#9c4f2c", 0.9), diyaAt.length);
  const flames = new THREE.InstancedMesh(new THREE.ConeGeometry(0.012, 0.045, 8), new THREE.MeshBasicMaterial({ color: "#ffc35a", toneMapped: false }), diyaAt.length);
  const mm = new THREE.Matrix4();
  diyaAt.forEach(([x, y, z], i) => {
    cups.setMatrixAt(i, mm.makeTranslation(x, y + 0.018, z));
    flames.setMatrixAt(i, mm.makeTranslation(x, y + 0.06, z));
  });
  g.add(cups, flames);

  // a tulsi planter on the porch: a raised square stone stand with a clay pot of tulsi
  const tulsi = new THREE.Group();
  box(0.5, 0.75, 0.5, stone, [0, 0.375, 0], tulsi);
  box(0.6, 0.06, 0.6, stone, [0, 0.78, 0], tulsi);
  const pot = model("clay-pot", { height: 0.3 });
  pot.position.y = 0.81;
  tulsi.add(pot);
  const herb = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 1), M.std("#46702f", 0.8), 40);
  let hs = 7;
  const hr = () => ((hs = (hs * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 40; i++) herb.setMatrixAt(i, mm.compose(new THREE.Vector3((hr() - 0.5) * 0.26, 1.12 + hr() * 0.3, (hr() - 0.5) * 0.26), new THREE.Quaternion(), new THREE.Vector3(1, 0.6, 1)));
  tulsi.add(herb);
  tulsi.position.set(-2.1, 0, 5.3);
  g.add(tulsi);

  // the porch lantern: a brass lantern on a bracket by the door, with a warm glow inside
  const lantern = model("lantern", { height: 0.42, shadow: false });
  lantern.position.set(-1.05, 1.78, 3.28);
  g.add(lantern);
  box(0.03, 0.03, 0.3, M.brass(), [-1.05, 2.22, 3.17], g);
  // inside the lantern's glass (its body spans about 0.1-0.25 m above its base)
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), glow);
  flame.position.set(-1.045, 1.86, 3.275);
  flame.userData.lampGlow = true;
  g.add(flame);

  // bougainvillea: up the living room's front corner and over the studio parapet, and over the rooftop parapet
  bougainvillea(
    [
      { path: [[-8.75, 0.3, 3.2], [-8.6, 2.5, 3.25], [-8.3, 5.0, 3.25], [-7.6, 6.6, 3.2], [-6.9, 6.9, 3.05]], count: 520 },
      { path: [[8.8, 0.3, 3.2], [8.7, 2.6, 3.25], [8.3, 4.3, 3.2], [7.2, 4.4, 3.15]], count: 420 },
    ],
    11,
    g,
  );

  const lampGlow: THREE.Object3D[] = [];
  g.traverse((o) => o.userData.lampGlow && lampGlow.push(o));
  return {
    group: g,
    blinds,
    onPreset(p: Preset) {
      // the jaali and jharokha glow, the lantern and the diyas: on from golden hour, brightest at night
      const on = p.lamps > 0.5;
      glow.color.set("#ffb860").multiplyScalar(on ? p.lamps : 0.08);
      sheer.emissive.set("#ffb36a").multiplyScalar(on ? 0.55 * p.lamps : 0);
      lampGlow.forEach((o) => (o.visible = true));
      flames.visible = on;
    },
  };
}
