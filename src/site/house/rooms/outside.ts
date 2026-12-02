import * as THREE from "three";
import type { Preset } from "../daylight";

// Around the house: a lawn, trees beyond the walls, a city skyline on the horizon, and stars.

/** Seeded random, so the skyline is the same on every visit. */
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

function windowsTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, 64, 128);
  const r = rng(7);
  for (let y = 4; y < 124; y += 8)
    for (let x = 4; x < 60; x += 8) if (r() < 0.45) {
      g.fillStyle = r() < 0.8 ? "#ffd27a" : "#cfe3ff";
      g.fillRect(x, y, 4, 4);
    }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
 * stones to a gap in a low hedge, flowers, and two small trees that frame the war straight north without covering it.
 * Everything here stays under eye height in the middle, so the war on the horizon is always in full view.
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
  const stone = std("#a39d92");
  [[0.35, -10.55], [-0.1, -11.15], [0.25, -11.75], [-0.05, -12.35]].forEach(([x, z], i) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.26 + (i % 2) * 0.05, 0.28, 0.06, 9), stone);
    s.position.set(x, 0.02, z);
    s.rotation.y = i;
    g.add(s);
  });

  // a stone basin with still water, a bamboo spout and three rocks, on a bed of pale gravel
  const bx = -1.25, bz = -10.95;
  const gravel = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), std("#c8c2b4"));
  gravel.rotation.x = -Math.PI / 2;
  gravel.position.set(bx, 0.005, bz);
  g.add(gravel);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.38, 14), std("#7f7c74"));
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
  [[0.45, 0.25, 0.2], [-0.4, 0.3, 0.14], [0.1, -0.45, 0.17]].forEach(([dx, dz, s]) => {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), std("#6f6b63"));
    rock.position.set(bx + dx, s * 0.6, bz + dz);
    rock.rotation.set(r(), r() * 3, r());
    g.add(rock);
  });

  // a low clipped hedge across the garden, with a gap where the stepping stones go through
  const hedgeMat = new THREE.MeshStandardMaterial({ color: "#2f5a2e", roughness: 0.95, flatShading: true });
  const xs: number[] = [];
  for (let x = -7; x <= 7; x += 0.55) if (Math.abs(x - 0.1) > 0.55) xs.push(x);
  const hedge = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.45, 0), hedgeMat, xs.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  xs.forEach((x, i) => hedge.setMatrixAt(i, m.compose(p.set(x, 0.35, -12.9 + (r() - 0.5) * 0.1), q.setFromEuler(new THREE.Euler(0, r() * 3, 0)), s.set(0.75, 0.85 + r() * 0.15, 0.75))));
  g.add(hedge);

  // flowers along the foot of the hedge: three clumps, three colours
  const flowerAt: [number, number, string][] = [[-2.4, -12.3, "#f2c14e"], [1.7, -12.35, "#e88aa6"], [3.4, -12.25, "#f4efe6"]];
  flowerAt.forEach(([x, z, c]) => {
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: "#3d6b37", roughness: 0.9, flatShading: true }));
    bush.position.set(x, 0.18, z);
    bush.scale.set(1.2, 0.7, 1);
    g.add(bush);
    const petals = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 4), std(c, 0.7), 9);
    for (let i = 0; i < 9; i++) petals.setMatrixAt(i, m.compose(p.set(x + (r() - 0.5) * 0.55, 0.3 + r() * 0.08, z + (r() - 0.5) * 0.35), q.identity(), s.set(1, 1, 1)));
    g.add(petals);
  });

  // two small trees, a maple and a pine, either side of the view
  const maple = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), new THREE.MeshStandardMaterial({ color: "#8e4a2c", roughness: 0.9, flatShading: true }));
  maple.position.set(-4.6, 2.8, -12.6);
  maple.scale.set(1.0, 0.8, 0.95);
  const pine = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.2, 7), new THREE.MeshStandardMaterial({ color: "#284a2c", roughness: 0.9, flatShading: true }));
  pine.position.set(4.4, 2.5, -13.2);
  const bark = std("#4a3626", 1);
  const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 2.3, 6), bark);
  t1.position.set(-4.6, 1.15, -12.6);
  const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.0, 6), bark);
  t2.position.set(4.4, 0.5, -13.2);
  g.add(maple, pine, t1, t2);
  return g;
}

export function buildOutside() {
  const group = new THREE.Group();
  group.name = "outside";
  const r = rng(42);

  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), new THREE.MeshStandardMaterial({ color: "#2f4a2a", roughness: 1 }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.02, -2);
  group.add(lawn);

  // trees beyond the north, east and west walls
  const treeAt: [number, number][] = [
    [-14, -9.5], [-6, -13.5], [6, -13], [11, -11.5], [-12.5, -6], [-12, 0], [-12.5, 5], [12.5, -5], [12, 1], [12.5, 6], [-9, 9], [9, 9.5],
  ];
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: "#2d5a32", roughness: 0.9, flatShading: true }), treeAt.length);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.16, 1, 6), new THREE.MeshStandardMaterial({ color: "#4a3626", roughness: 1 }), treeAt.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  treeAt.forEach(([x, z], i) => {
    const h = 2.2 + r() * 1.6;
    trunk.setMatrixAt(i, m.compose(p.set(x, h / 2, z), q.identity(), s.set(1, h, 1)));
    const c = 1.3 + r() * 0.8;
    crown.setMatrixAt(i, m.compose(p.set(x, h + c * 0.6, z), q.setFromEuler(new THREE.Euler(0, r() * 3, 0)), s.set(c, c * 1.25, c)));
  });
  group.add(trunk, crown);

  group.add(northGarden(rng(11)));

  // a low city skyline to the north-east and north-west (the south is open country), with a clear gap
  // straight north so the war on the horizon shows through
  const count = 22;
  const winTex = windowsTexture();
  const cityMat = new THREE.MeshStandardMaterial({ color: "#1a1f2b", roughness: 0.9, emissive: "#ffffff", emissiveMap: winTex, emissiveIntensity: 0 });
  const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cityMat, count);
  for (let i = 0; i < count; i++) {
    const half = i < count / 2 ? 0 : 1;
    const u = (i % (count / 2)) / (count / 2 - 1);
    // arcs from 98° to 142° and from 218° to 262° (180° is straight north): a wide gap, so the war shows
    // through the back windows
    const a = THREE.MathUtils.degToRad(half ? 218 + u * 44 : 98 + u * 44) + r() * 0.04;
    const rad = 28 + r() * 6;
    const h = 4 + r() * 9;
    const w = 2.5 + r() * 3;
    city.setMatrixAt(i, m.compose(p.set(Math.sin(a) * rad, h / 2 - 0.05, Math.cos(a) * rad), q.setFromEuler(new THREE.Euler(0, a, 0)), s.set(w, h, w)));
  }
  group.add(city);

  // stars on the upper sky
  const n = 260;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, el = 0.25 + r() * 1.2;
    pos.set([Math.cos(a) * Math.cos(el) * 85, Math.sin(el) * 85, Math.sin(a) * Math.cos(el) * 85], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const starMat = new THREE.PointsMaterial({ color: "#ffffff", size: 1.6, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  group.traverse((o) => (o.raycast = () => {}));

  return {
    group,
    onPreset(pr: Preset) {
      cityMat.emissiveIntensity = pr.cityLights * 1.4;
      cityMat.color.set(pr.skyHorizon).multiplyScalar(0.18);
      starMat.opacity = pr.stars;
      stars.visible = pr.stars > 0.01;
    },
  };
}
