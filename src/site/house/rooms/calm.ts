import * as THREE from "three";
import { surface, uvTimes } from "../assets";
import { impostorMesh, jacaranda } from "../impostor";
import { castOnGround, groundMaterial } from "../ground";
import type { Preset } from "../daylight";
import type { V3 } from "../kit";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { hash, loopPath } from "../life";
import { boatPose, waterDisc, waterSurface, type WaterLook } from "../water";
import { LAKE, PLOT } from "../outdoor";

// The calm side, south of the house (the front, where you arrive): a meadow moving in the wind down to a still
// lake with a small boat riding its waves, rolling hills with a windmill on the first rise, birds, a tree
// with a swing, and fireflies at dusk.

export type Side = { group: THREE.Group; update(t: number, dt: number, viewer?: THREE.Vector3): void; onPreset(p: Preset): void };

const SOUTH: V3 = [0, 0, 34];

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * The rolling hills south of the lake, past the meadow's long grass: a first low rise (the windmill's), then
 * higher downs behind it, easing out to the valley floor at the sides.
 */
/** A jacaranda card at (x, z) drawn `scale` times its baked size, as the crown that shades the ground. */
export function treeCrown(x: number, z: number, scale: number) {
  const { width, height } = jacaranda();
  return { x, z, r: width * scale * 0.3, h: height * scale * 0.62 };
}

export function southHill(x: number, z: number) {
  if (z < 42) return 0;
  const near = smooth(42, 64, z) * (4 + 3 * Math.sin(x * 0.045 + 1.3) + 2 * Math.sin(x * 0.11 - z * 0.05));
  const far = smooth(66, 105, z) * (7 + 5 * Math.sin(x * 0.03 + 0.4) + 2.5 * Math.sin(x * 0.08 + z * 0.04));
  return Math.max(0, near + far) * (1 - smooth(90, 128, Math.abs(x)));
}


/** How hard the wind blows over the meadow (the weather sets it: 1 a breeze, 2.5 a storm). */
export const gusts = { value: 1 };

/** GLSL twin of `wind` in life.ts: how far grass at (x, z) leans at time t. */
const WIND_GLSL = /* glsl */ `
  uniform float uTime;
  uniform float uWind;
  float gustAt(float x, float t) { float u = (x - 3.0 * t) / 9.0; float g = 0.5 + 0.5 * sin(u) * sin(u * 0.37 + 1.3); return g * g; }
  float windAt(float x, float z, float t) { float g = gustAt(x, t); return 0.35 * sin(3.14159265 * (t + z * 0.05)) * (1.0 - g) + 0.65 * g; }
`;

/** A lit material whose vertices lean with the wind, more toward the top (height above the instance's base). */
function windy(mat: THREE.MeshStandardMaterial, bend: number, time: { value: number }) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.uniforms.uWind = gusts;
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
        float lean = windAt(base.x, base.z, uTime) * min(uWind, 1.8);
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

export function buildCalm(reduced: boolean, look: WaterLook, mirror: { width: number; height: number } | null): Side {
  const group = new THREE.Group();
  group.name = "calm";

  // meadow from the front lawn out to the hills
  const meadowMat = groundMaterial(surface("lawn", { color: "#93ad7a", tile: 6 }));
  const meadow = new THREE.Mesh(uvTimes(new THREE.PlaneGeometry(200, 80), 200, 80), meadowMat);
  meadow.rotation.x = -Math.PI / 2;
  meadow.position.set(0, -0.03, 51.9);
  group.add(meadow);
  // the hills themselves: real ground rising out of the meadow (their grass the meadow's), fading into the haze
  const hillGeo = new THREE.PlaneGeometry(260, 110, 104, 44).rotateX(-Math.PI / 2).translate(0, 0, 42 + 55);
  const hp = hillGeo.attributes.position, huv = hillGeo.attributes.uv;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), z = hp.getZ(i);
    hp.setY(i, southHill(x, z) - 0.02);
    huv.setXY(i, x, -z); // metres, like the meadow's
  }
  hillGeo.computeVertexNormals();
  const hills = new THREE.Mesh(hillGeo, meadowMat);
  hills.userData.keep = true; // shaped by hand here: the bake would gain nothing
  hills.receiveShadow = true;
  group.add(hills);

  // the lake between the hedge and the hills: real water, deepest in the middle
  const lake = waterSurface(waterDisc(LAKE.rx, LAKE.rz, 3.2), look, mirror, { boat: { value: new THREE.Vector2(-8, 25) } });
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(LAKE.x, 0, LAKE.z);
  group.add(lake);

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
    !(z > PLOT.z1 - 0.45 && z < PLOT.z1 + 0.45 && Math.abs(x) < PLOT.x1 + 0.6) && // the hedge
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
  mill.position.set(-26, southHill(-26, 50) - 0.3, 50);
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

  // a tree with a swing, off the path in front of the porch ("do them anyway")
  const tree = new THREE.Group();
  tree.position.set(5.2, 0, 13.6);
  // a jacaranda (the baked card), its low limbs at about 3 m
  const bark = new THREE.MeshStandardMaterial({ color: "#4a3626", roughness: 1 });
  tree.add(impostorMesh(jacaranda(), [[0, 0, 0]], [0.34], [0.6]));
  castOnGround([treeCrown(5.2, 13.6, 0.34)]);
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
  // what the water's mirror shows: the hills, the boat, the mill, the tree, the birds (not the grass, nor the lake)
  [hills, mill, boat, tree, birds].forEach((o) => o?.traverse((x) => x.layers.enable(1)));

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
      // the boat rides the same waves the lake shows
      const pose = boatPose(boat.position.x, boat.position.z, boat.rotation.y, t, look.level.value);
      boat.position.y = pose.y;
      boat.rotation.z = pose.pitch;
      boat.rotation.x = pose.roll;
      place(t);
      // the swing tree breathes in the wind
      tree.rotation.z = Math.sin(t * 0.6) * 0.012;
      swing.rotation.z = Math.sin((t * Math.PI * 2) / 4) * THREE.MathUtils.degToRad(8);
      const a = flyGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < nFly; i++) {
        a.setXYZ(i, flyBase[i * 3] + Math.sin(t * 0.4 + i) * 0.3, flyBase[i * 3 + 1] + Math.sin(t * 0.7 + i * 2) * 0.2, flyBase[i * 3 + 2] + Math.cos(t * 0.3 + i) * 0.3);
      }
      a.needsUpdate = true;
    },
    onPreset(pr) {
      birdMat.color.set(pr.stars > 0.5 ? "#0c0d12" : "#2a2a30");
      // fireflies and the moon on the lake belong to the evening
      flyMat.opacity = pr.cityLights;
      flies.visible = pr.cityLights > 0.01;
    },
  };
}
