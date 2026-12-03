import * as THREE from "three";
import { instances, surface, uvMetres, uvTimes } from "../assets";
import { hedgeMaterial, impostorMesh, jacaranda } from "../impostor";
import type { V3 } from "../kit";
import type { Preset } from "../daylight";

// Around the house: a lawn, trees beyond the walls, the garden behind the glass room, and stars.

/** Seeded random, so the skyline is the same on every visit. */
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

const std = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });

function block(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/**
 * The garden beyond the glass room's north wall (x -2.5..2.5, z -9): a roofed cedar deck, a stone basin, stepping
 * stones to a gap in a low hedge, flowers, and two small trees that frame the storm straight north without covering it.
 * Everything here stays under eye height in the middle, so the storm on the horizon is always in full view.
 */
function northGarden(r: () => number) {
  const g = new THREE.Group();
  const cedar = std("#9a7350", 0.8);
  // the engawa: a deck outside the glass, and the roof running out over it on two slim posts
  for (let i = 0; i < 5; i++) block(5.2, 0.06, 0.2, cedar, 0, 0.2, -9.12 - i * 0.215, g);
  block(5.2, 0.17, 1.1, std("#5d4a3a"), 0, 0.085, -9.55, g);
  block(5.5, 0.08, 1.3, std("#c9b392"), 0, 3.04, -9.65, g);
  block(5.5, 0.14, 0.06, cedar, 0, 3.0, -10.3, g);
  for (const x of [-2.6, 2.6]) block(0.08, 2.95, 0.08, std("#16191c", 0.5), x, 1.5, -10.2, g);

  // stepping stones from the deck to the gap in the hedge
  const stone = surface("sandstone", { color: "#d9cdb8", tile: 0.7 });
  [[0.35, -10.55], [-0.1, -11.15], [0.25, -11.75], [-0.05, -12.35]].forEach(([x, z], i) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.26 + (i % 2) * 0.05, 0.28, 0.06, 9), stone);
    s.position.set(x, 0.02, z);
    s.rotation.y = i;
    g.add(s);
  });

  // a stone basin with still water, a bamboo spout and three rocks, on a bed of pale gravel
  const bx = -1.25, bz = -10.95;
  const gravel = new THREE.Mesh(uvTimes(new THREE.CircleGeometry(0.85, 32), 1.7, 1.7), surface("gravel", { color: "#e6dfd2", tile: 0.6 }));
  gravel.rotation.x = -Math.PI / 2;
  gravel.position.set(bx, 0.005, bz);
  g.add(gravel);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.38, 24), surface("concrete", { color: "#cfc8bb", tile: 0.6 }));
  basin.position.set(bx, 0.19, bz);
  g.add(basin);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), new THREE.MeshStandardMaterial({ color: "#3a5560", roughness: 0.1, metalness: 0.4 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(bx, 0.36, bz);
  g.add(water);
  // the bamboo spout: a post at the basin's side and a short pipe reaching over the water
  const cane = std("#9aa860", 0.6);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8), cane);
  post.position.set(bx + 0.42, 0.31, bz - 0.05);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 8), cane);
  pipe.rotation.z = Math.PI / 2 + 0.12;
  pipe.position.set(bx + 0.26, 0.55, bz - 0.05);
  g.add(post, pipe);
  // three river stones round the basin (a real scanned stone, Poly Haven rock_09, about 8 cm, grown to size)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  g.add(
    instances(
      "rock-small",
      [[0.45, 0.25, 3.2], [-0.4, 0.3, 2.4], [0.1, -0.45, 2.8]].map(([dx, dz, k]) => m.clone().compose(p.set(bx + dx, 0, bz + dz), q.setFromEuler(e.set(0, r() * 6, 0)), s.set(k, k * 1.8, k))),
    ),
  );

  // a low clipped hedge across the garden, with a gap where the stepping stones go through
  hedge(-7.2, -0.6, -12.9, 0.85, 0.6, g);
  hedge(0.8, 7.2, -12.9, 0.85, 0.6, g);

  // flowers along the foot of the hedge: gazanias and periwinkles, planted in beds
  const bed = (name: string, at: [number, number, number][]) => g.add(instances(name, at.map(([x, z, k]) => m.clone().compose(p.set(x, 0, z), q.setFromEuler(e.set(0, r() * 6, 0)), s.setScalar(k)))));
  bed("gazania", [[-2.4, -12.2, 0.75], [3.4, -12.2, 0.7]]);
  bed("periwinkle", [[1.7, -12.3, 0.9], [-4.2, -12.25, 0.85]]);
  return g;
}

/** A clipped hedge from x0 to x1 along z, `h` tall and `d` deep, its corners a little rounded off. */
export function hedge(x0: number, x1: number, z: number, h: number, d: number, parent: THREE.Object3D) {
  const mat = hedgeMaterial();
  const body = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(x1 - x0, h - 0.08, d), x0, 0), mat);
  body.position.set((x0 + x1) / 2, (h - 0.08) / 2, z);
  const top = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(x1 - x0 - 0.08, 0.08, d - 0.08), x0, h - 0.08), mat);
  top.position.set((x0 + x1) / 2, h - 0.04, z);
  parent.add(body, top);
}

export function buildOutside() {
  const group = new THREE.Group();
  group.name = "outside";
  const r = rng(42);

  const lawn = new THREE.Mesh(uvTimes(new THREE.PlaneGeometry(28, 28), 28, 28), surface("lawn", { color: "#a9c792", tile: 2.5 }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.02, -2);
  group.add(lawn);

  // trees beyond the north, east and west walls, and the two small ones framing the garden's view north:
  // jacarandas, as baked cards (one draw call), each its own height and turned its own way
  const treeAt: V3[] = (
    [
      [-14, -9.5], [-6, -13.5], [6, -13], [11, -11.5], [-12.5, -6], [-12, 0], [-12.5, 5], [12.5, -5], [12, 1], [12.5, 6], [-9, 9], [9, 9.5],
      [-4.6, -12.6], [4.4, -13.2],
    ] as [number, number][]
  ).map(([x, z]) => [x, 0, z]);
  const tall = treeAt.map((_, i) => (i >= 12 ? 0.22 + r() * 0.03 : 0.28 + r() * 0.1));
  group.add(impostorMesh(jacaranda(), treeAt, tall, treeAt.map(() => r() * Math.PI * 2)));

  group.add(northGarden(rng(11)));

  // stars: a calm, sparse field. Brightness falls off like a power law (many faint, a few bright), they fade
  // toward the horizon (below about 12°), and there are none where the storm cloud covers the north sky
  const n = 450;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, el = Math.asin(r()); // uniform over the dome
    const d = [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)];
    pos.set(d.map((v) => v * 85), i * 3);
    const storm = smooth(0.1, -0.6, d[2]) * (1 - smooth(0.5, 0.8, d[1])); // the sky shader's storm cover
    const k = Math.pow(r(), 4) * smooth(0.05, 0.21, d[1]) * (1 - storm);
    col.set([k, k, k * 1.05], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const starMat = new THREE.PointsMaterial({ vertexColors: true, size: 1.2, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  group.traverse((o) => (o.raycast = () => {}));

  return {
    group,
    onPreset(pr: Preset) {
      starMat.opacity = pr.stars;
      stars.visible = pr.stars > 0.01;
    },
  };
}
