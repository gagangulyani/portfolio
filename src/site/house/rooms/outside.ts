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
    [-11, -12], [-6, -13.5], [6, -13], [11, -11.5], [-12.5, -6], [-12, 0], [-12.5, 5], [12.5, -5], [12, 1], [12.5, 6], [-9, 9], [9, 9.5],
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

  // a low city skyline to the north-east and north-west (the south is open country), with a clear gap
  // straight north so the war on the horizon shows through
  const count = 22;
  const winTex = windowsTexture();
  const cityMat = new THREE.MeshStandardMaterial({ color: "#1a1f2b", roughness: 0.9, emissive: "#ffffff", emissiveMap: winTex, emissiveIntensity: 0 });
  const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cityMat, count);
  for (let i = 0; i < count; i++) {
    const half = i < count / 2 ? 0 : 1;
    const u = (i % (count / 2)) / (count / 2 - 1);
    // west arc from 100° to 155°, east arc from 205° to 260° (180° is straight north)
    const a = THREE.MathUtils.degToRad(half ? 205 + u * 55 : 100 + u * 55) + r() * 0.04;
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
