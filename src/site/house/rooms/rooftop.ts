import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { gigs, links } from "../../content";
import { M, box, canvasTex, contactShadow, cyl, neon, photoPlane, rbox, shell, type Lazy, type V3 } from "../kit";
import { EYE, ROOMS, UP } from "../plan";
import { hot, onWall, addDoorUp, deg, type Ctx, type Room } from "./shared";

/** Dark stage boards running east-west, one texture tile = 1.28 m. */
function boardsMat(w: number, d: number) {
  const tex = canvasTex(512, 512, (x) => {
    const tones = ["#1b1714", "#211c17", "#17130f", "#1e1915", "#241e18", "#191512", "#1f1a16", "#15120f"];
    for (let i = 0; i < 8; i++) {
      x.fillStyle = tones[i];
      x.fillRect(0, i * 64, 512, 64);
      // faint grain and a butt joint in each board
      x.fillStyle = "rgba(255,240,220,0.025)";
      for (let k = 0; k < 6; k++) x.fillRect(0, i * 64 + 8 + k * 9, 512, 2);
      x.fillStyle = "rgba(0,0,0,0.6)";
      x.fillRect((i * 197) % 512, i * 64, 3, 64);
      x.fillRect(0, i * 64, 512, 2);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(w / 1.28, d / 1.28);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 });
}

/** Friends who came early: where each stands (or sits), which way they face, how tall, how far they lean. */
const FRIENDS = [
  { x: 5.0, z: 2.62, y: UP, face: Math.PI, h: 1.0, lean: 0.08 }, // leaning on the south rail, looking out
  { x: 5.45, z: 2.6, y: UP, face: Math.PI + 0.3, h: 0.94, lean: 0.06 },
  { x: 8.55, z: -0.3, y: UP, face: -Math.PI / 2, h: 1.02, lean: 0.05 }, // by the east parapet
  { x: 7.4, z: 2.0, y: UP, face: Math.PI * 0.8, h: 0.96, lean: 0 },
];

/** Floor footprints (centre and radius, m) of everything standing on the roof, kept clear of the tour stops. */
export const PROPS: { x: number; z: number; r: number }[] = [
  { x: 4.4, z: -4.25, r: 0.42 }, // speaker stacks
  { x: 8.35, z: -4.35, r: 0.42 },
  { x: 5.75, z: -3.98, r: 0.7 }, // DJ table
  { x: 4.85, z: -3.86, r: 0.3 }, // wedges
  { x: 6.65, z: -3.86, r: 0.3 },
  { x: 5.05, z: -3.82, r: 0.13 }, // mic stand
  { x: 7.05, z: -4.3, r: 0.25 }, // guitar
  { x: 8.25, z: 2.4, r: 0.55 }, // flight cases
  { x: 8.4, z: 1.55, r: 0.42 },
  { x: 6.05, z: 2.6, r: 0.36 }, // cooler
  { x: 4.9, z: 2.6, r: 0.3 }, // plants
  { x: 7.3, z: 2.6, r: 0.3 },
  { x: 8.6, z: 0.55, r: 0.3 },
  { x: 8.6, z: -3.45, r: 0.3 },
  ...FRIENDS.map((f) => ({ x: f.x, z: f.z, r: 0.25 })),
];

// ---------------- the pit: MoshGrid, on the roof ----------------
export function buildRooftop(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  const { x0, x1, z0, z1 } = ROOMS.mosh;
  // open to the sky: the west wall is the hall's, the others are a 1.1 m parapet with a brass rail
  g.add(shell({ ...ROOMS.mosh, wall: M.std("#050505", 1), floor: boardsMat(x1 - x0, z1 - z0), walls: [] }));
  const parapet = M.std("#15161a", 0.9);
  g.add(shell({ ...ROOMS.mosh, h: 1.1, wall: parapet, floor: null, walls: ["n", "e", "s"] }));
  rbox(x1 - x0, 0.05, 0.1, 0.015, M.brass(), [(x0 + x1) / 2, UP + 1.12, z0 + 0.05], g);
  rbox(x1 - x0, 0.05, 0.1, 0.015, M.brass(), [(x0 + x1) / 2, UP + 1.12, z1 - 0.05], g);
  rbox(0.1, 0.05, z1 - z0, 0.015, M.brass(), [x1 - 0.05, UP + 1.12, (z0 + z1) / 2], g);
  // the hall's cream wall reads as indoors up here: clad the roof side in dark render, leaving the door
  const render = M.std("#2a2522", 0.92);
  const cx = x0 + 0.015, dz0 = -4.25 - 0.5, dz1 = -4.25 + 0.5;
  box(0.02, 3, dz0 - z0, render, [cx, UP + 1.5, (z0 + dz0) / 2], g);
  box(0.02, 3, z1 - dz1, render, [cx, UP + 1.5, (dz1 + z1) / 2], g);
  box(0.02, 0.75, 1, render, [cx, UP + 2.625, -4.25], g);
  [dz0 - 0.03, dz1 + 0.03].forEach((z) => box(0.04, 2.31, 0.06, M.brass(), [cx + 0.01, UP + 1.155, z], g));
  box(0.04, 0.06, 1.12, M.brass(), [cx + 0.01, UP + 2.28, -4.25], g);

  // ---- the stage: a 0.1 m platform (visual only, the walk map stays flat) and a freestanding black backdrop
  const black = M.std("#070707", 0.95);
  const stage = M.std("#16120f", 0.7);
  const SX0 = 3.9, SX1 = 7.6, SZ0 = z0 + 0.06, SZ1 = -3.7;
  box(SX1 - SX0, 0.1, SZ1 - SZ0, stage, [(SX0 + SX1) / 2, UP + 0.05, (SZ0 + SZ1) / 2], g);
  box(SX1 - SX0, 0.02, 0.025, M.brass(), [(SX0 + SX1) / 2, UP + 0.09, SZ1 + 0.005], g); // brass nosing
  const BW = 3, BH = 3, BX = 5.75, BZ = -4.6, BY = UP + 0.1; // backdrop: front face at z −4.6, faces south
  box(BW, BH, 0.1, black, [BX, BY + BH / 2, BZ - 0.05], g);
  const brass = M.brass();
  box(BW + 0.04, 0.04, 0.12, brass, [BX, BY + BH, BZ - 0.05], g);
  [-1, 1].forEach((s) => box(0.04, BH, 0.12, brass, [BX + (s * (BW + 0.02)) / 2, BY + BH / 2, BZ - 0.05], g));
  // two raking braces behind keep it standing
  [4.7, 6.8].forEach((bx) => {
    const b = box(0.06, 2.2, 0.06, black, [bx, BY + 0.95, BZ - 0.22], g);
    b.rotation.x = -0.15;
  });

  // the poi flower from the bottom of moshgrid.vercel.app: one curve, e^(-3it) + e^(5it), drawn twice
  // (cyan, and magenta turned 22°), a magenta ball riding the magenta trail, a white hub, slowly spinning
  const R = 1.0;
  class Poi extends THREE.Curve<THREE.Vector3> {
    constructor(private turn: number) {
      super();
    }
    getPoint(u: number, out = new THREE.Vector3()) {
      const t = u * Math.PI * 2;
      const x = (Math.cos(-3 * t) + Math.cos(5 * t)) * 0.5 * R;
      const y = -(Math.sin(-3 * t) + Math.sin(5 * t)) * 0.5 * R; // svg y points down
      const c = Math.cos(this.turn);
      const s = Math.sin(this.turn);
      return out.set(x * c - y * s, x * s + y * c, 0);
    }
  }
  const loops = new THREE.Group();
  const pinkTrail = new Poi(-deg(22)); // svg rotate(22) is clockwise on screen
  [
    { curve: new Poi(0), color: "#3DF2FF" },
    { curve: pinkTrail, color: "#FF5CDB" },
  ].forEach(({ curve, color }, i) => {
    loops.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 720, 0.028, 8, true), M.glow(color)));
    const halo = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 360, 0.09, 8, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    );
    halo.position.z = -0.01 - i * 0.005;
    loops.add(halo);
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), M.glow("#FF5CDB"));
  const ballHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 20, 14),
    new THREE.MeshBasicMaterial({ color: "#FF5CDB", transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  );
  ball.add(ballHalo);
  loops.add(ball);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), M.glow("#ffffff"));
  hub.position.z = 0.03;
  loops.add(hub);
  // on the backdrop, facing south (toward the calm; the storm is behind the stage)
  loops.scale.setScalar(0.72);
  loops.position.set(BX, BY + 1.85, BZ + 0.2);
  g.add(loops);

  // giant phones with real app screens: two hang on the backdrop either side of the flower,
  // the third is on a stand at the side of the stage, filming the crowd
  const screens = ["/shots/moshgrid-group.webp", "/shots/moshgrid-compass.webp", "/shots/moshgrid-help_alert.webp"];
  const phoneAt: { x: number; y: number; z: number; ry: number }[] = [
    { x: 4.62, y: BY + 1.75, z: BZ + 0.05, ry: 0 },
    { x: 6.88, y: BY + 1.75, z: BZ + 0.05, ry: 0 },
    { x: 7.3, y: BY + 1.45, z: -3.95, ry: -0.35 },
  ];
  screens.forEach((url, i) => {
    const p = new THREE.Group();
    rbox(0.62, 1.3, 0.05, 0.06, M.std("#111", 0.3, 0.5), [0, 0, 0], p);
    const s = photoPlane(url, 0.56, 1.17, lazy, { emissive: true });
    s.position.z = 0.026;
    p.add(s);
    p.scale.setScalar(0.85);
    p.position.set(phoneAt[i].x, phoneAt[i].y, phoneAt[i].z);
    p.rotation.y = phoneAt[i].ry;
    g.add(p);
    hot(ctx, p, "MoshGrid", "Find and message friends at gigs", { href: links.moshgrid, cta: "Open MoshGrid" });
  });
  // the stand: a weighted base, a pole and a clamp behind the third phone
  const standMat = M.std("#1a1a1c", 0.5, 0.6);
  cyl(0.16, 0.18, 0.03, standMat, [7.3, BY + 0.015, -3.9], g);
  cyl(0.014, 0.014, 0.9, standMat, [7.3, BY + 0.45, -3.9], g);
  box(0.12, 0.08, 0.04, standMat, [7.3, BY + 0.93, -3.925], g);

  // ---- the neon, on a freestanding sign frame on the east side, facing west
  const SFX = 8.66, SFZ = -1.2, SFW = 3.4, SFY0 = UP + 1.25, SFY1 = UP + 2.55;
  box(0.05, SFY1 - SFY0, SFW, black, [SFX, (SFY0 + SFY1) / 2, SFZ], g);
  box(0.07, 0.04, SFW + 0.04, brass, [SFX, SFY1, SFZ], g);
  box(0.07, 0.04, SFW + 0.04, brass, [SFX, SFY0, SFZ], g);
  [-1, 1].forEach((s) => {
    box(0.07, SFY1 - SFY0, 0.04, brass, [SFX, (SFY0 + SFY1) / 2, SFZ + (s * (SFW + 0.02)) / 2], g);
    box(0.06, SFY0 - UP, 0.06, black, [SFX, (UP + SFY0) / 2, SFZ + s * (SFW / 2 - 0.25)], g); // legs
    box(0.3, 0.04, 0.3, black, [SFX - 0.05, UP + 0.02, SFZ + s * (SFW / 2 - 0.25)], g); // feet
  });
  const n1 = neon("Find your friends", "#C6FF3D", 3.2, 0.5, "700 108px 'Geist Mono', 'Courier New', monospace");
  onWall(n1, "e", SFZ, UP + 2.15, SFX - 0.035);
  g.add(n1);
  const n2 = neon("in the crowd.", "#ffffff", 3.2, 0.5, "700 108px 'Geist Mono', 'Courier New', monospace");
  onWall(n2, "e", SFZ, UP + 1.6, SFX - 0.035);
  g.add(n2);
  hot(ctx, n1, "MoshGrid", "Works with no signal", { href: links.moshgrid, cta: "Open MoshGrid" });

  // ---- string lights: 4 sagging runs zig-zagging between posts on the east parapet and hooks on the hall wall
  const ends: V3[] = [
    [8.95, UP + 3.0, z0 + 0.05],
    [x0 + 0.04, UP + 2.9, -2.7],
    [8.95, UP + 3.0, -0.6],
    [x0 + 0.04, UP + 2.9, 1.4],
    [8.95, UP + 3.0, z1 - 0.05],
  ];
  const postMat = M.std("#111214", 0.6, 0.4);
  ends.forEach(([px, py, pz]) => {
    if (px > 8) cyl(0.025, 0.025, py - (UP + 1.145), postMat, [px, (py + UP + 1.145) / 2, pz], g, 10);
    else box(0.06, 0.04, 0.04, brass, [px, py, pz], g); // hook on the hall wall
  });
  const bulbPos: THREE.Vector3[] = [];
  const wire: number[] = [];
  for (let r = 0; r < 4; r++) {
    const a = new THREE.Vector3(...ends[r]);
    const b = new THREE.Vector3(...ends[r + 1]);
    const sag = 0.42;
    const at = (u: number) => new THREE.Vector3().lerpVectors(a, b, u).setY(a.y + (b.y - a.y) * u - sag * 4 * u * (1 - u));
    const segs = 24;
    for (let k = 0; k < segs; k++) wire.push(...at(k / segs).toArray(), ...at((k + 1) / segs).toArray());
    const n = 13;
    for (let k = 1; k < n; k++) bulbPos.push(at(k / n).add(new THREE.Vector3(0, -0.05, 0)));
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute("position", new THREE.Float32BufferAttribute(wire, 3));
  g.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: "#1a1612" })));
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 10, 8), M.glow("#ffd08a"), bulbPos.length);
  const mtx = new THREE.Matrix4();
  bulbPos.forEach((p, i) => bulbs.setMatrixAt(i, mtx.makeTranslation(p.x, p.y, p.z)));
  g.add(bulbs);
  const dot = canvasTex(64, 64, (x) => {
    const r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = r;
    x.fillRect(0, 0, 64, 64);
  });
  const haloMat = new THREE.PointsMaterial({ size: 0.28, map: dot, color: "#ffb15e", transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  g.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(bulbPos), haloMat));

  // ---- lived-in: a crate of drinks by the stage, and a jacket left on the south parapet
  const crate = new THREE.Group();
  const red = M.std("#9c3524", 0.7);
  box(0.42, 0.02, 0.3, red, [0, 0.01, 0], crate);
  [-1, 1].forEach((s) => {
    box(0.42, 0.26, 0.02, red, [0, 0.13, s * 0.14], crate);
    box(0.02, 0.26, 0.3, red, [s * 0.2, 0.13, 0], crate);
  });
  const bottle = (color: string, x: number, z: number, tall: number, parent: THREE.Object3D) => {
    const glass = new THREE.MeshStandardMaterial({ color, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.85 });
    cyl(0.032, 0.032, tall, glass, [x, tall / 2, z], parent, 12);
    cyl(0.012, 0.028, 0.08, glass, [x, tall + 0.04, z], parent, 12);
    cyl(0.014, 0.014, 0.012, M.brass(), [x, tall + 0.086, z], parent, 8);
  };
  bottle("#3d2410", -0.1, -0.06, 0.22, crate);
  bottle("#2f5a2a", 0.02, 0.06, 0.2, crate);
  bottle("#c9c2a8", 0.12, -0.05, 0.24, crate);
  crate.position.set(4.05, UP, -3.4);
  crate.rotation.y = 0.25;
  g.add(crate);
  contactShadow(0.6, 0.45, [4.05, UP, -3.4], g, 0.5);
  // one bottle left standing on the stage edge
  const left = new THREE.Group();
  bottle("#3d2410", 0, 0, 0.22, left);
  left.position.set(4.55, BY, -3.82);
  g.add(left);

  const jacket = new THREE.Group();
  const cloth = M.std("#3b4636", 0.95);
  const railY = UP + 1.145, railZ = z1 - 0.05;
  box(0.55, 0.05, 0.14, cloth, [0, railY + 0.02, railZ], jacket); // folded over the rail
  const inner = box(0.55, 0.5, 0.035, cloth, [0, railY - 0.24, railZ - 0.075], jacket);
  inner.rotation.x = 0.04;
  box(0.5, 0.28, 0.03, cloth, [0, railY - 0.13, railZ + 0.075], jacket);
  const sleeve = cyl(0.045, 0.05, 0.5, cloth, [0.33, railY - 0.27, railZ - 0.11], jacket, 10);
  sleeve.rotation.z = 0.18;
  jacket.position.x = 6.9;
  g.add(jacket);

  // ---- the gig, an hour before the doors: gear set up on the stage, cases and cables, a few friends early
  const kit = M.std("#141416", 0.6);
  const grille = M.std("#26262a", 0.95);
  const cone = M.std("#0b0b0c", 0.5);
  // two speaker stacks: a sub with a top box, cones on the front
  const stack = (x: number, z: number) => {
    box(0.62, 0.6, 0.55, kit, [x, BY + 0.3, z], g);
    box(0.5, 0.62, 0.45, kit, [x, BY + 0.91, z], g);
    box(0.5, 0.5, 0.01, grille, [x, BY + 0.3, z + 0.28], g);
    box(0.42, 0.52, 0.01, grille, [x, BY + 0.91, z + 0.23], g);
    cyl(0.2, 0.2, 0.02, cone, [x, BY + 0.3, z + 0.29], g, 20).rotation.x = Math.PI / 2;
    cyl(0.1, 0.1, 0.02, cone, [x, BY + 0.82, z + 0.24], g, 16).rotation.x = Math.PI / 2;
    cyl(0.05, 0.05, 0.02, cone, [x, BY + 1.07, z + 0.24], g, 12).rotation.x = Math.PI / 2;
  };
  stack(4.4, -4.25);
  stack(8.35, -4.35);
  // the DJ table: a folding table with a laptop, a mixer and a lamp, low enough to keep the flower in view
  const DX = 5.75, DZ = -3.98, DT = BY + 0.78;
  box(1.3, 0.04, 0.5, M.std("#1d1a17", 0.6), [DX, DT, DZ], g);
  [-1, 1].forEach((s) => box(0.03, DT - BY, 0.45, kit, [DX + s * 0.6, (DT + BY) / 2, DZ], g));
  box(0.32, 0.05, 0.26, M.std("#202124", 0.4, 0.3), [DX - 0.15, DT + 0.045, DZ], g); // mixer
  box(0.3, 0.012, 0.22, M.std("#9a9ca0", 0.35, 0.8), [DX + 0.32, DT + 0.026, DZ + 0.03], g); // laptop base
  const lid = box(0.3, 0.2, 0.012, M.std("#9a9ca0", 0.35, 0.8), [DX + 0.32, DT + 0.12, DZ - 0.09], g);
  lid.rotation.x = -0.25;
  box(0.27, 0.17, 0.002, M.glow("#3DF2FF"), [DX + 0.32, DT + 0.12, DZ - 0.082], g).rotation.x = -0.25;
  // monitor wedges on the stage lip, a mic stand, and a guitar resting on its stand
  [4.85, 6.65].forEach((x) => {
    const w = box(0.5, 0.26, 0.34, kit, [x, BY + 0.13, -3.86], g);
    w.rotation.x = 0.35;
  });
  cyl(0.12, 0.12, 0.02, kit, [5.05, BY + 0.01, -3.82], g, 16);
  cyl(0.01, 0.01, 1.45, kit, [5.05, BY + 0.73, -3.82], g, 8);
  const mic = cyl(0.022, 0.018, 0.14, M.std("#2b2b2e", 0.4, 0.6), [5.05, BY + 1.5, -3.76], g, 12);
  mic.rotation.x = 0.6;
  const guitar = new THREE.Group();
  const bodyMat = M.std("#8a1e1e", 0.35);
  cyl(0.17, 0.17, 0.07, bodyMat, [0, 0.27, 0], guitar, 20).rotation.x = Math.PI / 2;
  cyl(0.13, 0.13, 0.07, bodyMat, [0, 0.52, 0], guitar, 20).rotation.x = Math.PI / 2;
  box(0.05, 0.55, 0.025, M.walnut(), [0, 0.92, 0.01], guitar);
  box(0.07, 0.12, 0.03, M.std("#1a1a1a", 0.5), [0, 1.24, 0.01], guitar);
  guitar.position.set(7.05, BY + 0.02, -4.3);
  guitar.rotation.set(-0.18, -0.4, 0);
  g.add(guitar);
  // three flight cases stacked in the south-east corner, a cooler by the south parapet
  const caseMat = M.std("#1b1c1f", 0.55, 0.2);
  const edge = M.std("#8c8f94", 0.4, 0.8);
  const fcase = (w: number, h: number, d: number, x: number, y: number, z: number, ry: number) => {
    const c = new THREE.Group();
    box(w, h, d, caseMat, [0, h / 2, 0], c);
    [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => box(0.035, h + 0.01, 0.035, edge, [(sx * w) / 2, h / 2, (sz * d) / 2], c)));
    c.position.set(x, y, z);
    c.rotation.y = ry;
    g.add(c);
  };
  fcase(0.9, 0.55, 0.6, 8.25, UP, 2.4, 0.1);
  fcase(0.7, 0.45, 0.5, 8.2, UP + 0.55, 2.4, -0.05);
  fcase(0.6, 0.5, 0.55, 8.4, UP, 1.55, 0.35);
  box(0.6, 0.38, 0.38, M.std("#2f6fa8", 0.5), [6.05, UP + 0.19, 2.6], g); // cooler
  box(0.62, 0.05, 0.4, M.std("#f1efe8", 0.6), [6.05, UP + 0.4, 2.6], g);
  // gaffer-taped cables: from the table to each stack, and one across to the cases
  const cable = M.std("#0a0a0a", 0.8);
  const run = (a: [number, number], b: [number, number], y: number) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const c = box(len, 0.012, 0.03, cable, [(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2], g);
    c.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  };
  run([DX, DZ], [4.4, -4.0], BY + 0.006);
  run([DX, DZ], [8.1, -4.1], BY + 0.006);
  run([7.6, -3.75], [8.0, 1.3], UP + 0.006);
  [[7.7, -2.5], [7.85, -0.6], [7.95, 0.9]].forEach(([x, z]) => box(0.09, 0.004, 0.12, M.std("#c8b48a", 0.8), [x, UP + 0.013, z], g)); // tape
  // plants along the parapet
  const pot = M.std("#7a4a34", 0.85);
  const leaf = new THREE.MeshStandardMaterial({ color: "#3f6e3a", roughness: 0.9, flatShading: true });
  [[4.9, 2.6], [7.3, 2.6], [8.6, 0.55], [8.6, -3.45]].forEach(([x, z], i) => {
    cyl(0.17, 0.13, 0.32, pot, [x, UP + 0.16, z], g, 12);
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28 + (i % 2) * 0.06, 0), leaf);
    bush.position.set(x, UP + 0.55, z);
    bush.scale.y = 1.3;
    g.add(bush);
  });
  // friends who came early: one instanced mesh, leaning on the parapets
  const person = mergeGeometries([
    new THREE.CapsuleGeometry(0.17, 0.85, 4, 10).translate(0, 0.62, 0),
    new THREE.SphereGeometry(0.11, 12, 10).translate(0, 1.3, 0), // capsule top is at 1.215
  ]);
  const people = new THREE.InstancedMesh(person, new THREE.MeshStandardMaterial({ roughness: 0.9 }), FRIENDS.length);
  const pm = new THREE.Matrix4(), pq = new THREE.Quaternion(), pv = new THREE.Vector3(), ps = new THREE.Vector3(), pc = new THREE.Color();
  FRIENDS.forEach((f, i) => {
    pq.setFromEuler(new THREE.Euler(f.lean, f.face, 0));
    people.setMatrixAt(i, pm.compose(pv.set(f.x, f.y, f.z), pq, ps.set(1, f.h, 1)));
    people.setColorAt(i, pc.set(["#1c2026", "#241a1e", "#1b211b", "#201c26"][i % 4])); // dark, so they read as silhouettes
  });
  g.add(people);

  // gig posters on the dark-clad hall wall, pasted slightly askew
  const poster = (lines: string[], bg: string, ink: string, accent: string) =>
    new THREE.MeshStandardMaterial({
      roughness: 0.9,
      map: canvasTex(256, 360, (x) => {
        x.fillStyle = bg;
        x.fillRect(0, 0, 256, 360);
        x.fillStyle = accent;
        x.fillRect(0, 250, 256, 16);
        x.fillStyle = ink;
        x.textAlign = "center";
        x.font = "800 40px 'Instrument Sans', sans-serif";
        lines.forEach((l, k) => x.fillText(l, 128, 80 + k * 48));
        x.font = "600 17px 'Geist Mono', 'Courier New', monospace";
        x.fillText("ON THE ROOF · TONIGHT", 128, 310);
      }),
    });
  const posters = [
    { z: -2.6, y: UP + 1.65, rz: 0.03, mat: poster(["MOSHGRID", "LIVE"], "#C6FF3D", "#0b0b0b", "#FF5CDB") },
    { z: -1.0, y: UP + 1.5, rz: -0.04, mat: poster(["NO SIGNAL", "NEEDED"], "#111111", "#ffffff", "#3DF2FF") },
    { z: 0.6, y: UP + 1.7, rz: 0.02, mat: poster(["FIND YOUR", "FRIENDS"], "#FF5CDB", "#0b0b0b", "#C6FF3D") },
  ];
  posters.forEach((pp) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), pp.mat);
    m.position.set(x0 + 0.03, pp.y, pp.z);
    m.rotation.set(0, Math.PI / 2, pp.rz);
    g.add(m);
  });

  return {
    id: "mosh", name: "The pit", floor: 1, group: g, lazy,
    lights: [
      { pos: [BX, UP + 2.0, -3.5], color: "#FF5CDB", intensity: 5, distance: 6 }, // the flower's own light
      { pos: [5.8, UP + 2.7, -0.6], color: "#ffb46b", intensity: 4, distance: 9 }, // warm spill from the string lights
    ],
    door: { inside: [3.3, UP + EYE, -4.25], outside: [1.7, UP + EYE, -4.25], pivot: addDoorUp(g, 2.5, -4.25, "e", "#8e2b3a"), open: 1.75 },
    update: (t, _dt, beat) => {
      loops.rotation.z = -(t / 48) * Math.PI * 2; // one clockwise turn every 48 s, like the site
      pinkTrail.getPointAt((t / 7) % 1, ball.position); // the ball goes round its trail every 7 s
      hub.scale.setScalar(1 + beat * 0.35);
    },
    onPreset: (p) => {
      // the bulbs glow less in the morning sun
      const morning = Math.min(1, Math.max(0, 1 - p.cityLights / 0.4));
      haloMat.opacity = 0.7 * (1 - 0.5 * morning);
    },
  };
}
