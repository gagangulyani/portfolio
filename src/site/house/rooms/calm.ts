import * as THREE from "three";
import type { Preset } from "../daylight";
import type { V3 } from "../kit";
import { hash, loopPath } from "../life";

// The calm side, south of the house (the front, where you arrive): hills, a still lake, birds,
// wind turbines, a few delivery drones, a tree with a swing, and fireflies at night. Nothing burns here.

export type Side = { group: THREE.Group; update(t: number, dt: number): void; onPreset(p: Preset): void };

const SOUTH: V3 = [0, 0, 34];

/** A ridge silhouette standing upright, facing the house. */
function ridge(width: number, height: number, seed: number) {
  const s = new THREE.Shape();
  s.moveTo(-width / 2, -1);
  // a few octaves of waves, each twice as fine and half as tall: a soft, natural ridge line rather than a smooth
  // curve (nature's skylines sit in the mid range of roughness people find calming)
  const n = 96;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    let y = 0.55 + 0.3 * Math.sin(u * 5.1 + seed);
    for (let o = 1, a = 0.12, f = 13; o <= 4; o++, a *= 0.5, f *= 2.1) y += a * Math.sin(u * f + seed * (o + 1.3));
    s.lineTo(-width / 2 + u * width, height * y);
  }
  s.lineTo(width / 2, -1);
  return new THREE.ShapeGeometry(s);
}

export function buildCalm(reduced: boolean): Side {
  const group = new THREE.Group();
  group.name = "calm";

  // three ridges, further ones hazier (coloured toward the horizon on each preset)
  const ridges = [
    { z: 72, w: 170, h: 16, base: "#47614a", haze: 0.6 },
    { z: 56, w: 140, h: 11, base: "#3e5f40", haze: 0.38 },
    { z: 42, w: 110, h: 6, base: "#365a36", haze: 0.18 },
  ].map((r, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: r.base, fog: false });
    const m = new THREE.Mesh(ridge(r.w, r.h, i * 1.7 + 0.4), mat);
    m.position.set(0, -0.05, r.z);
    m.rotation.y = Math.PI;
    group.add(m);
    return { mat, base: new THREE.Color(r.base), haze: r.haze };
  });

  // meadow from the front lawn out to the hills
  const meadowMat = new THREE.MeshStandardMaterial({ color: "#3e5f3a", roughness: 1 });
  const meadow = new THREE.Mesh(new THREE.PlaneGeometry(200, 80), meadowMat);
  meadow.rotation.x = -Math.PI / 2;
  meadow.position.set(0, -0.03, 51.9);
  group.add(meadow);

  // a still lake between the hedge and the hills
  const lakeMat = new THREE.MeshBasicMaterial({ color: "#3d5a78" });
  const lake = new THREE.Mesh(new THREE.CircleGeometry(1, 48), lakeMat);
  lake.rotation.x = -Math.PI / 2;
  lake.scale.set(13, 6, 1);
  lake.position.set(-4, -0.005, 24);
  group.add(lake);
  const shimmerMat = new THREE.MeshBasicMaterial({ color: "#cfd8ff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const shimmer = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 9), shimmerMat);
  shimmer.rotation.x = -Math.PI / 2;
  shimmer.position.set(-3, 0.005, 24);
  group.add(shimmer);

  // a hedge along the edge of the front lawn, with a gap for the path
  const hedgeMat = new THREE.MeshStandardMaterial({ color: "#2c4f2c", roughness: 1 });
  for (const [x0, x1] of [[-13, -1.6], [1.6, 13]]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.9, 0.7), hedgeMat);
    h.position.set((x0 + x1) / 2, 0.45, 11.6);
    group.add(h);
  }

  // a tree with a swing, off the path in front of the porch ("do them anyway")
  const tree = new THREE.Group();
  tree.position.set(5.2, 0, 13.6);
  const bark = new THREE.MeshStandardMaterial({ color: "#4a3626", roughness: 1 });
  const leaf = new THREE.MeshStandardMaterial({ color: "#356b3a", roughness: 0.9, flatShading: true });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3.4, 7), bark);
  trunk.position.y = 1.7;
  const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.4, 6), bark);
  branch.rotation.z = Math.PI / 2;
  branch.position.set(-1.1, 3.0, 0);
  tree.add(trunk, branch);
  for (const [x, y, z, s] of [[0, 4.2, 0, 1.9], [-1.4, 3.9, 0.3, 1.4], [0.9, 3.8, -0.4, 1.3]]) {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), leaf);
    c.position.set(x, y, z);
    tree.add(c);
  }
  const swing = new THREE.Group();
  swing.position.set(-1.6, 2.95, 0);
  const rope = new THREE.MeshStandardMaterial({ color: "#d8cbb5", roughness: 1 });
  for (const dz of [-0.28, 0.28]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.3, 4), rope);
    r.position.set(0, -1.15, dz);
    swing.add(r);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.7), bark);
  seat.position.y = -2.3;
  swing.add(seat);
  tree.add(swing);
  group.add(tree);

  // three wind turbines on the far ridge
  const white = new THREE.MeshStandardMaterial({ color: "#e8ecef", roughness: 0.6 });
  const rotors = [[-30, 60], [-12, 66], [22, 62]].map(([x, z]) => {
    const t = new THREE.Group();
    t.position.set(x, 0, z);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 20, 8), white);
    mast.position.y = 10;
    const rotor = new THREE.Group();
    rotor.position.set(0, 20, -0.5);
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.12), white);
      blade.position.y = 3.5;
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI * 2) / 3;
      arm.add(blade);
      rotor.add(arm);
    }
    t.add(mast, rotor);
    group.add(t);
    return rotor;
  });

  // birds: two loose flocks of V shapes
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute("position", new THREE.Float32BufferAttribute([-0.45, 0.12, 0, 0, 0, 0, 0, 0, 0.12, 0.45, 0.12, 0, 0, 0, 0, 0, 0, 0.12], 3));
  const birdMat = new THREE.MeshBasicMaterial({ color: "#2a2a30", side: THREE.DoubleSide });
  const birds = new THREE.InstancedMesh(birdGeo, birdMat, 18);
  group.add(birds);

  // a few delivery drones gliding slowly
  const droneMat = new THREE.MeshStandardMaterial({ color: "#d9dde2", roughness: 0.5 });
  const drones = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.22, 0.9), droneMat, 4);
  const parcels = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.35, 0.4), new THREE.MeshStandardMaterial({ color: "#b98b5a" }), 4);
  group.add(drones, parcels);

  // slow white clouds over the hills: something to rest the eyes on (the chaos side's clouds are lit by fire)
  const puff = document.createElement("canvas");
  puff.width = puff.height = 64;
  const pg = puff.getContext("2d")!;
  const pgrad = pg.createRadialGradient(32, 32, 0, 32, 32, 32);
  pgrad.addColorStop(0, "rgba(255,255,255,0.9)");
  pgrad.addColorStop(1, "rgba(255,255,255,0)");
  pg.fillStyle = pgrad;
  pg.fillRect(0, 0, 64, 64);
  const puffMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(puff), color: "#ffffff", transparent: true, depthWrite: false, opacity: 0.7, fog: false });
  const clouds = Array.from({ length: 8 }, (_, i) => {
    const c = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const sp = new THREE.Sprite(puffMat);
      const w = 9 + hash(40 + i, k) * 8;
      sp.scale.set(w, w * 0.45, 1);
      sp.position.set((k - 1.5) * 5 + hash(41 + i, k) * 3, hash(42 + i, k) * 2, hash(43 + i, k) * 3);
      c.add(sp);
    }
    group.add(c);
    return { c, x0: -90 + i * 23 + hash(44, i) * 10, y: 15 + hash(45, i) * 7, z: 50 + hash(46, i) * 25 };
  });
  const placeClouds = (t: number) => clouds.forEach((k) => k.c.position.set(((k.x0 + t * 0.25 + 90) % 180) - 90, k.y, k.z));
  placeClouds(0);

  // fireflies over the hedge and the lake
  const nFly = 60;
  const flyBase = new Float32Array(nFly * 3);
  for (let i = 0; i < nFly; i++) flyBase.set([-12 + hash(9, i) * 24, 0.3 + hash(10, i) * 1.3, 10 + hash(11, i) * 16], i * 3);
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute("position", new THREE.BufferAttribute(flyBase.slice(), 3));
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const dg = dot.getContext("2d")!;
  const grad = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  dg.fillStyle = grad;
  dg.fillRect(0, 0, 32, 32);
  const flyMat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: "#e8ff9a", size: 0.14, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const flies = new THREE.Points(flyGeo, flyMat);
  group.add(flies);

  group.traverse((o) => (o.raycast = () => {}));

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), e = new THREE.Euler();
  const place = (t: number) => {
    for (let i = 0; i < 18; i++) {
      const flock = i < 9 ? 1 : 2;
      const c = loopPath(flock * 31, t, SOUTH, [14, 26], [9, 15], 0.05);
      const o: V3 = [(hash(i, 1) - 0.5) * 4, (hash(i, 2) - 0.5) * 1.5, (hash(i, 3) - 0.5) * 4];
      const ahead = loopPath(flock * 31, t + 0.5, SOUTH, [14, 26], [9, 15], 0.05);
      const flap = reduced ? 1 : 0.6 + 0.4 * Math.sin(t * 6 + i);
      m.compose(p.set(c[0] + o[0], c[1] + o[1], c[2] + o[2]), q.setFromEuler(e.set(0, Math.atan2(ahead[0] - c[0], ahead[2] - c[2]), 0)), s.set(1, flap, 1));
      birds.setMatrixAt(i, m);
    }
    birds.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 4; i++) {
      const d = loopPath(100 + i, t, [0, 0, 26], [14, 28], [12, 20], 0.025);
      m.compose(p.set(...d), q.identity(), s.set(1, 1, 1));
      drones.setMatrixAt(i, m);
      m.compose(p.set(d[0], d[1] - 0.35, d[2]), q.identity(), s.set(1, 1, 1));
      parcels.setMatrixAt(i, m);
    }
    drones.instanceMatrix.needsUpdate = true;
    parcels.instanceMatrix.needsUpdate = true;
  };
  place(0);

  return {
    group,
    update(t) {
      if (reduced) return;
      place(t);
      rotors.forEach((r, i) => (r.rotation.z = t * 0.3 + i));
      placeClouds(t);
      // the swing tree breathes in the wind
      tree.rotation.z = Math.sin(t * 0.6) * 0.012;
      swing.rotation.z = Math.sin((t * Math.PI * 2) / 4) * THREE.MathUtils.degToRad(8);
      const a = flyGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < nFly; i++) {
        a.setXYZ(i, flyBase[i * 3] + Math.sin(t * 0.4 + i) * 0.3, flyBase[i * 3 + 1] + Math.sin(t * 0.7 + i * 2) * 0.2, flyBase[i * 3 + 2] + Math.cos(t * 0.3 + i) * 0.3);
      }
      a.needsUpdate = true;
      shimmerMat.opacity = (shimmer.userData.level ?? 0) * (0.75 + 0.25 * Math.sin(t * 1.3));
    },
    onPreset(pr) {
      const horizon = new THREE.Color(pr.skyHorizon);
      ridges.forEach((r) => r.mat.color.copy(r.base).lerp(horizon, r.haze).multiplyScalar(0.35 + 0.65 * Math.min(1, pr.hemi)));
      // the lake mirrors the sky: horizon colour, a little deeper
      lakeMat.color.set(pr.skyHorizon).lerp(new THREE.Color(pr.skyTop), 0.5).lerp(new THREE.Color("#1f4a5a"), 0.45).multiplyScalar(0.55 + 0.25 * Math.min(1, pr.hemi));
      meadowMat.color.copy(ridges[2].base).multiplyScalar(0.8);
      birdMat.color.set(pr.stars > 0.5 ? "#0c0d12" : "#2a2a30");
      // fireflies and the moon on the lake belong to the evening
      flyMat.opacity = pr.cityLights;
      flies.visible = pr.cityLights > 0.01;
      // the moon on the lake at night, the sun's glint by day
      shimmer.userData.level = pr.stars * 0.14 + pr.sun * 0.06;
      shimmerMat.color.set(pr.stars > 0.5 ? "#cfd8ff" : "#fff2d6");
      puffMat.color.set(pr.skyHorizon).lerp(new THREE.Color("#ffffff"), 0.6).multiplyScalar(0.3 + 0.7 * Math.min(1, pr.hemi));
      shimmerMat.opacity = shimmer.userData.level;
    },
  };
}
