import * as THREE from "three";
import { gigs, links } from "../../content";
import { M, canvasTex, neon, photoPlane, rbox, shell, type Lazy, type V3 } from "../kit";
import { EYE, ROOMS, UP } from "../plan";
import { hot, onWall, addDoorUp, deg, type Ctx, type Room } from "./shared";

// ---------------- the pit: MoshGrid ----------------
export function buildRooftop(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  // open to the sky: the west wall is the hall's, the others are a 1.1 m parapet with a brass rail
  g.add(shell({ ...ROOMS.mosh, wall: M.std("#050505", 1), floor: M.std("#0b0b0b", 0.6), walls: [] }));
  const parapet = M.std("#15161a", 0.9);
  g.add(shell({ ...ROOMS.mosh, h: 1.1, wall: parapet, floor: null, walls: ["n", "e", "s"] }));
  const { x0, x1, z0, z1 } = ROOMS.mosh;
  rbox(x1 - x0, 0.05, 0.1, 0.015, M.brass(), [(x0 + x1) / 2, UP + 1.12, z0 + 0.05], g);
  rbox(x1 - x0, 0.05, 0.1, 0.015, M.brass(), [(x0 + x1) / 2, UP + 1.12, z1 - 0.05], g);
  rbox(0.1, 0.05, z1 - z0, 0.015, M.brass(), [x1 - 0.05, UP + 1.12, (z0 + z1) / 2], g);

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
  loops.position.set(5.75, UP + 1.65, -4.4);
  g.add(loops);

  // giant phones with real app screens, either side of the flower so it floats alone like on the site
  const screens = ["/shots/moshgrid-group.webp", "/shots/moshgrid-compass.webp", "/shots/moshgrid-help_alert.webp"];
  const phoneAt: { x: number; z: number; ry: number }[] = [
    { x: 3.75, z: -4.0, ry: 0.35 },
    { x: 7.75, z: -4.0, ry: -0.35 },
    { x: 8.45, z: -2.7, ry: -1.0 },
  ];
  const phones: THREE.Group[] = [];
  screens.forEach((url, i) => {
    const p = new THREE.Group();
    rbox(0.62, 1.3, 0.05, 0.06, M.std("#111", 0.3, 0.5), [0, 0, 0], p);
    const s = photoPlane(url, 0.56, 1.17, lazy, { emissive: true });
    s.position.z = 0.026;
    p.add(s);
    p.position.set(phoneAt[i].x, UP + 1.55, phoneAt[i].z);
    p.rotation.y = phoneAt[i].ry;
    g.add(p);
    phones.push(p);
    hot(ctx, p, "MoshGrid", "Find and message friends at gigs", { href: links.moshgrid, cta: "Open MoshGrid" });
  });

  const n1 = neon("Find your friends", "#C6FF3D", 3.2, 0.5, "700 108px 'Geist Mono', 'Courier New', monospace");
  onWall(n1, "e", -1.0, UP + 2.15, 8.92);
  g.add(n1);
  const n2 = neon("in the crowd.", "#ffffff", 3.2, 0.5, "700 108px 'Geist Mono', 'Courier New', monospace");
  onWall(n2, "e", -1.0, UP + 1.6, 8.92);
  g.add(n2);
  hot(ctx, n1, "MoshGrid", "Works with no signal", { href: links.moshgrid, cta: "Open MoshGrid" });

  // crowd of phone lights on the floor
  const count = 700;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    pos[i * 3] = 2.8 + Math.random() * 5.9;
    pos[i * 3 + 1] = UP + 0.9 + Math.random() * 0.9;
    pos[i * 3 + 2] = -2.6 + Math.random() * 5.3;
    c.set(["#ffffff", "#C6FF3D", "#3DF2FF", "#FF5CDB"][i % 4]);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const dot = canvasTex(64, 64, (x) => {
    const r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = r;
    x.fillRect(0, 0, 64, 64);
  });
  const ptsMat = new THREE.PointsMaterial({ size: 0.06, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const pts = new THREE.Points(geo, ptsMat);
  g.add(pts);
  // mesh lines between a few "friends"
  const friends: V3[] = [[3.8, UP + 1.6, -1.4], [4.6, UP + 1.5, 0.6], [6.9, UP + 1.7, 0.4], [7.6, UP + 1.5, -1.2], [6.6, UP + 1.6, 1.9]];
  const lp = new Float32Array([0, 1, 1, 2, 2, 3, 1, 4, 4, 3, 0, 2].flatMap((i) => friends[i]));
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.BufferAttribute(lp, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: "#FF5CDB", transparent: true, opacity: 0.7, toneMapped: false })));
  friends.forEach((f) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), M.glow("#FF5CDB"));
    s.position.set(...f);
    g.add(s);
  });

  return {
    id: "mosh", name: "The pit", floor: 1, group: g, lazy,
    lights: [
      { pos: [5.75, UP + 1.8, -3.0], color: "#FF5CDB", intensity: 5, distance: 6 },
      { pos: [7.5, UP + 2.2, 0.5], color: "#3DF2FF", intensity: 4, distance: 7 },
      { pos: [4.0, UP + 2.2, 1.5], color: "#C6FF3D", intensity: 2, distance: 6 },
    ],
    door: { inside: [3.3, UP + EYE, -4.25], outside: [1.7, UP + EYE, -4.25], pivot: addDoorUp(g, 2.5, -4.25, "e", "#8e2b3a"), open: 1.75 },
    update: (t, _dt, beat) => {
      loops.rotation.z = -(t / 48) * Math.PI * 2; // one clockwise turn every 48 s, like the site
      pinkTrail.getPointAt((t / 7) % 1, ball.position); // the ball goes round its trail every 7 s
      hub.scale.setScalar(1 + beat * 0.35);
      ptsMat.size = 0.06 + beat * 0.05 + Math.sin(t * 3) * 0.006;
      phones.forEach((p, i) => (p.position.y = UP + 1.55 + Math.sin(t * 1.2 + i) * 0.025));
    },
  };
}
