import * as THREE from "three";
import { surface, uvTimes } from "../assets";
import { impostorMesh, jacaranda } from "../impostor";
import { hedge } from "./outside";
import type { Preset } from "../daylight";
import type { V3 } from "../kit";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { hash, loopPath } from "../life";

// The calm side, south of the house (the front, where you arrive): a meadow moving in the wind down to a still
// lake with a small boat, hazy ridges with a windmill on the far rise, birds, slow clouds, a tree with a swing,
// and fireflies at dusk. Nothing burns here.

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


/** GLSL twin of `wind` in life.ts: how far grass at (x, z) leans at time t. */
const WIND_GLSL = /* glsl */ `
  uniform float uTime;
  float gustAt(float x, float t) { float u = (x - 3.0 * t) / 9.0; float g = 0.5 + 0.5 * sin(u) * sin(u * 0.37 + 1.3); return g * g; }
  float windAt(float x, float z, float t) { float g = gustAt(x, t); return 0.35 * sin(3.14159265 * (t + z * 0.05)) * (1.0 - g) + 0.65 * g; }
`;

/** A lit material whose vertices lean with the wind, more toward the top (height above the instance's base). */
function windy(mat: THREE.MeshStandardMaterial, bend: number, time: { value: number }) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    // a two-sided blade keeps its upward normal from behind too (three turns it over for back faces, which made
    // every blade seen from behind a dark facet)
    if (mat.side === THREE.DoubleSide)
      sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", ""));
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\n" + WIND_GLSL)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 base = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float lean = windAt(base.x, base.z, uTime);
        transformed.x += lean * ${bend.toFixed(3)} * position.y * position.y;
        transformed.y -= abs(lean) * ${(bend * 0.3).toFixed(3)} * position.y * position.y;`,
      );
  };
  mat.customProgramCacheKey = () => "windy" + bend;
  return mat;
}

/**
 * A clump of five blades of grass (0..1 tall), each a thin strip bent over toward its tip, darker at the root. Their
 * normals lean up, so a clump shades like the lawn it grows from instead of showing each blade as a flat facet.
 */
export function clump() {
  const pos: number[] = [], col: number[] = [], nor: number[] = [];
  const v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + 0.7; // which way the blade faces
    const w = 0.012; // half its width at the root: 2.4 cm across
    const ax = Math.cos(a), az = Math.sin(a); // across the blade
    const fx = -az, fz = ax; // the way it bends over
    const ox = Math.cos(a * 1.7) * 0.04, oz = Math.sin(a * 1.7) * 0.04;
    const h = 0.7 + ((b * 37) % 5) * 0.075, lean = 0.12 + ((b * 13) % 5) * 0.03, m = 0.55;
    const at = (side: number, t: number, wk: number) => [ox + ax * w * wk * side + fx * lean * t * t, h * t, oz + az * w * wk * side + fz * lean * t * t];
    const bl = at(-1, 0, 1), br = at(1, 0, 1), ml = at(-1, m, 0.7), mr = at(1, m, 0.7), tip = at(0, 1, 0);
    const shade = [0.45, 0.5, 0.38], midShade = [0.75, 0.78, 0.68], white = [1, 1, 1];
    [[bl, br, mr], [bl, mr, ml], [ml, mr, tip]].forEach((tri, k) => {
      tri.forEach((q) => pos.push(...q));
      const c = k === 2 ? [midShade, midShade, white] : k === 0 ? [shade, shade, midShade] : [shade, midShade, midShade];
      c.forEach((x) => col.push(...x));
      // the face's own normal, mostly replaced by up: soft, like the ground under it
      const [p0, p1, p2] = tri.map((q) => new THREE.Vector3(...q));
      v.subVectors(p1, p0).cross(new THREE.Vector3().subVectors(p2, p0)).normalize();
      if (v.y < 0) v.negate();
      v.multiplyScalar(0.3).add(up).normalize();
      for (let i = 0; i < 3; i++) nor.push(v.x, v.y, v.z);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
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
  const meadowMat = surface("lawn", { color: "#a9c792", tile: 4 });
  const meadow = new THREE.Mesh(uvTimes(new THREE.PlaneGeometry(200, 80), 200, 80), meadowMat);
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

  // a soft sand shore around the lake
  const sand = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: "#b9a37c", roughness: 1 }));
  sand.rotation.x = -Math.PI / 2;
  sand.scale.set(14.2, 7, 1);
  sand.position.set(-4, -0.012, 24);
  group.add(sand);

  // the meadow: clumps of grass from the front lawn down to the lake and beyond, and wildflowers in it,
  // all leaning in the same gusts (phones get fewer clumps)
  const time = { value: 0 };
  const phone = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  const clear = (x: number, z: number) =>
    ((x + 4) / 14.6) ** 2 + ((z - 24) / 7.4) ** 2 > 1 && // the lake and its shore
    !(Math.abs(x) < 3.4 && z < 9.4) && // the porch
    !(Math.abs(x) < 1.4 && z < 12.2) && // the path
    !(z > 11.15 && z < 12.05 && Math.abs(x) < 13) && // the hedge
    Math.hypot(x - 5.2, z - 13.6) > 0.6; // the swing tree
  const scatter = (n: number, seed: number, xr: number, z0: number, z1: number) => {
    const out: [number, number][] = [];
    for (let i = 0; out.length < n && i < n * 4; i++) {
      // denser near the house, thinning toward the hills
      const u = hash(seed, i * 2), v = Math.pow(hash(seed + 1, i * 2), 1.6);
      const x = (u - 0.5) * 2 * xr, z = z0 + v * (z1 - z0);
      if (clear(x, z)) out.push([x, z]);
    }
    return out;
  };
  const grassMat = windy(new THREE.MeshStandardMaterial({ color: "#5d8a45", roughness: 0.9, vertexColors: true, side: THREE.DoubleSide }), 0.28, time);
  const grassAt = scatter(phone ? 4000 : 9000, 61, 34, 5.2, 40);
  const grass = new THREE.InstancedMesh(clump(), grassMat, grassAt.length);
  const gm = new THREE.Matrix4(), gq = new THREE.Quaternion(), gs = new THREE.Vector3(), gp = new THREE.Vector3(), ge = new THREE.Euler(), gc = new THREE.Color();
  grassAt.forEach(([x, z], i) => {
    // short on the front lawn, longer out in the meadow
    const h = z < 11.2 ? 0.12 + hash(62, i) * 0.1 : 0.3 + hash(62, i) * 0.25;
    grass.setMatrixAt(i, gm.compose(gp.set(x, 0, z), gq.setFromEuler(ge.set(0, hash(63, i) * 6.28, 0)), gs.set(1, h, 1)));
    grass.setColorAt(i, gc.setHSL(0.24 + hash(64, i) * 0.06, 0.42, 0.44 + hash(65, i) * 0.14));
  });
  grass.computeBoundingSphere(); // bounds of every clump, so the meadow is skipped when it is behind you
  group.add(grass);
  const flowerMat = windy(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.7 }), 0.6, time);
  const flowerAt = scatter(300, 71, 26, 5.2, 30);
  const flowerGeo = new THREE.OctahedronGeometry(0.045, 0).translate(0, 0.5, 0);
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerAt.length);
  const petals = ["#f4d35e", "#f6f1e7", "#c98bdb"];
  flowerAt.forEach(([x, z], i) => {
    flowers.setMatrixAt(i, gm.compose(gp.set(x, 0, z), gq.identity(), gs.setScalar(0.8 + hash(72, i) * 0.5)));
    flowers.setColorAt(i, gc.set(petals[i % 3]));
  });
  flowers.computeBoundingSphere();
  group.add(flowers);

  // the windmill on the far rise, off to the right of the view from the porch (toward the evening sun): a tapered
  // tower, a dark cap, and four sails turning at 12 rpm
  const mill = new THREE.Group();
  mill.position.set(-26, 0, 50);
  mill.rotation.y = Math.PI - 0.45; // sails face the house
  const cream = new THREE.MeshStandardMaterial({ color: "#efe6d4", roughness: 0.85 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.4, 9, 8), cream);
  tower.position.y = 4.5;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.2, 8), new THREE.MeshStandardMaterial({ color: "#5a3b2c", roughness: 0.8 }));
  cap.position.y = 10.1;
  const sails = new THREE.Mesh(
    mergeGeometries([0, 1, 2, 3].map((k) => new THREE.BoxGeometry(0.9, 5.2, 0.06).translate(0.25, 2.9, 0).rotateZ((k * Math.PI) / 2))),
    new THREE.MeshStandardMaterial({ color: "#f3ede1", roughness: 0.9 }),
  );
  sails.position.set(0, 9.2, 1.75);
  mill.add(tower, cap, sails);
  group.add(mill);

  // a small sailing boat on the lake with a lamp at the stern, rocking on the chop
  const boat = new THREE.Group();
  boat.position.set(-8, 0, 25);
  boat.rotation.y = 0.5;
  const wood = new THREE.MeshStandardMaterial({ color: "#a8734e", roughness: 0.8 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.95), wood);
  hull.position.y = 0.12;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.9, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4), wood);
  bow.scale.set(1, 0.65, 1);
  bow.position.set(1.75, 0.12, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.6, 6), new THREE.MeshStandardMaterial({ color: "#4a3626" }));
  mast.position.set(0.3, 1.6, 0);
  const sailShape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-1.5, 0), new THREE.Vector2(0, 2.2)]);
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), new THREE.MeshStandardMaterial({ color: "#f4eee2", roughness: 0.9, side: THREE.DoubleSide }));
  sail.position.set(0.3, 0.45, 0); // along the mast, sweeping aft
  sail.rotation.y = 0.15;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffd58a", toneMapped: false }));
  lamp.position.set(-1.2, 0.6, 0);
  boat.add(hull, bow, mast, sail, lamp);
  group.add(boat);

  // a hedge along the edge of the front lawn, with a gap for the path
  hedge(-13, -1.6, 11.6, 0.9, 0.7, group);
  hedge(1.6, 13, 11.6, 0.9, 0.7, group);

  // a tree with a swing, off the path in front of the porch ("do them anyway")
  const tree = new THREE.Group();
  tree.position.set(5.2, 0, 13.6);
  // a jacaranda (the baked card), its low limbs at about 3 m
  const bark = new THREE.MeshStandardMaterial({ color: "#4a3626", roughness: 1 });
  tree.add(impostorMesh(jacaranda(), [[0, 0, 0]], [0.34], [0.6]));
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

  // birds: two loose flocks of V shapes
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute("position", new THREE.Float32BufferAttribute([-0.45, 0.12, 0, 0, 0, 0, 0, 0, 0.12, 0.45, 0.12, 0, 0, 0, 0, 0, 0, 0.12], 3));
  const birdMat = new THREE.MeshBasicMaterial({ color: "#2a2a30", side: THREE.DoubleSide });
  const birds = new THREE.InstancedMesh(birdGeo, birdMat, 18);
  group.add(birds);

  // slow white clouds over the hills: something to rest the eyes on (the chaos side's clouds are lit by fire)
  const puff = document.createElement("canvas");
  puff.width = puff.height = 64;
  const pg = puff.getContext("2d")!;
  const pgrad = pg.createRadialGradient(32, 32, 0, 32, 32, 32);
  pgrad.addColorStop(0, "rgba(255,255,255,0.9)");
  pgrad.addColorStop(1, "rgba(255,255,255,0)");
  pg.fillStyle = pgrad;
  pg.fillRect(0, 0, 64, 64);
  const puffMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(puff), color: "#ffffff", transparent: true, depthWrite: false, opacity: 0.7, fog: false });
  // 8 clouds of 4 puffs each, all one draw call; the puffs face the house
  const puffs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateY(Math.PI), puffMat, 32);
  group.add(puffs);
  const clouds = Array.from({ length: 8 }, (_, i) => ({
    x0: -90 + i * 23 + hash(44, i) * 10, y: 15 + hash(45, i) * 7, z: 50 + hash(46, i) * 25,
    parts: Array.from({ length: 4 }, (_, k) => {
      const w = 9 + hash(40 + i, k) * 8;
      return { dx: (k - 1.5) * 5 + hash(41 + i, k) * 3, dy: hash(42 + i, k) * 2, dz: hash(43 + i, k) * 3, w };
    }),
  }));
  const cm = new THREE.Matrix4(), cq = new THREE.Quaternion(), cs = new THREE.Vector3(), cp = new THREE.Vector3();
  const placeClouds = (t: number) => {
    clouds.forEach((k, i) => {
      const x = ((k.x0 + t * 0.25 + 90) % 180) - 90;
      k.parts.forEach((pt, j) => puffs.setMatrixAt(i * 4 + j, cm.compose(cp.set(x + pt.dx, k.y + pt.dy, k.z + pt.dz), cq, cs.set(pt.w, pt.w * 0.45, 1))));
    });
    puffs.instanceMatrix.needsUpdate = true;
  };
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
  };
  place(0);

  return {
    group,
    update(t) {
      if (reduced) return;
      time.value = t;
      sails.rotation.z = -t * ((12 * 2 * Math.PI) / 60); // 12 rpm
      boat.position.y = 0.05 * Math.sin((2 * Math.PI * t) / 3);
      boat.rotation.z = 0.04 * Math.sin((2 * Math.PI * t) / 3 + 0.8);
      place(t);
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
