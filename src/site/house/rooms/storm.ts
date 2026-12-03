import * as THREE from "three";
import { instances, surface, uvTimes } from "../assets";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Preset } from "../daylight";
import { SWELLS, beamAngle, hash, lightning } from "../life";
import type { Side } from "./calm";

// The storm side, north of the house (behind it, beyond the garden): the house stands on a low cliff over a
// dark sea. A storm front sits over the water with rain hanging from it and lightning glowing inside the cloud;
// a lighthouse on a headland keeps turning its beam through all of it. None of it is up to you; the light holds.

const SEA_Y = -3;
/** Where the lighthouse stands: on a headland north, a little west, framed by the garden room's middle pane. */
export const LIGHTHOUSE = { x: -11, z: -66 };

function softBlob() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  // a few overlapping soft discs: a cloud bank's billows, flat along the bottom
  for (let i = 0; i < 9; i++) {
    const x = 20 + hash(5, i) * 88, y = 50 + hash(6, i) * 30, r = 18 + hash(7, i) * 26;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(255,255,255,0.9)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function rainStreaks() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d")!;
  for (let i = 0; i < 70; i++) {
    const x = hash(9, i) * 64, y = hash(10, i) * 256, l = 20 + hash(11, i) * 40;
    g.strokeStyle = `rgba(255,255,255,${0.25 + hash(12, i) * 0.45})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y + l);
    g.stroke();
  }
  // fade out at the top and bottom of each tile so the curtain has no hard band
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** The sea: one plane, the two swells moved in the vertex shader (same maths as `swell`), whitecaps on the crests. */
function seaMaterial() {
  const waves = SWELLS.map((w) => {
    const omega = (2 * Math.PI) / w.T;
    return new THREE.Vector4(w.dir[0], w.dir[1], (omega * omega) / 9.81, omega);
  });
  return new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      time: { value: 0 },
      waves: { value: waves },
      amps: { value: SWELLS.map((w) => w.amp) },
      deep: { value: new THREE.Color() },
      crest: { value: new THREE.Color() },
      foam: { value: new THREE.Color() },
      far: { value: new THREE.Color() },
      flash: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float time;
      uniform vec4 waves[2];
      uniform float amps[2];
      varying float vH;
      varying vec3 vN;
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float h = 0.0;
        vec2 slope = vec2(0.0);
        for (int i = 0; i < 2; i++) {
          float ph = waves[i].z * dot(waves[i].xy, w.xz) - waves[i].w * time;
          h += amps[i] * cos(ph);
          slope -= amps[i] * sin(ph) * waves[i].z * waves[i].xy;
        }
        // calmer in the lee of the cliff, full swell out at sea
        float open = smoothstep(-16.0, -40.0, w.z);
        w.y += h * open;
        vH = h * open;
        vN = normalize(vec3(-slope.x * open, 1.0, -slope.y * open));
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 deep, crest, foam, far;
      uniform float flash, time;
      varying float vH;
      varying vec3 vN;
      varying vec3 vWorld;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      void main() {
        float lit = 0.55 + 0.45 * max(dot(normalize(vN), normalize(vec3(0.0, 1.0, 0.45))), 0.0);
        vec3 col = mix(deep, crest, smoothstep(-0.6, 0.7, vH)) * lit;
        // whitecaps: broken foam on the highest crests, with a finer chop moving through it
        float chop = noise(vWorld.xz * 0.35 + vec2(0.0, time * 0.6)) * 0.6 + noise(vWorld.xz * 0.9 - vec2(time * 0.3, 0.0)) * 0.4;
        float d = length(vWorld.xz - cameraPosition.xz);
        // far off the caps would crowd into one bright line: thin them out with distance
        float cap = smoothstep(0.45, 0.75, vH + (chop - 0.5) * 0.5) * (1.0 - smoothstep(45.0, 110.0, d));
        col = mix(col, foam, cap * 0.7);
        col += vec3(0.5, 0.55, 0.75) * flash * 0.22;
        // the far sea melts into the storm's base
        col = mix(col, far, smoothstep(35.0, 150.0, d));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** A rough headland: a squashed rock, lumpy and faceted. */
function headland(mat: THREE.Material) {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.8 + hash(21, Math.round(p.getX(i) * 10) * 31 + Math.round(p.getZ(i) * 10)) * 0.35;
    p.setXYZ(i, p.getX(i) * k, Math.max(p.getY(i), -0.2) * k, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo.toNonIndexed(), mat);
  m.geometry.computeVertexNormals();
  return m;
}

export function buildStorm(reduced: boolean, sky: { flash: number }): Side {
  const group = new THREE.Group();
  group.name = "storm";
  const rock = surface("rock", { color: "#c9c2b8", tile: 4 });

  // the clifftop the house stands on, out to either side of the lawn, and the cliff face down to the water
  const top = new THREE.Mesh(uvTimes(new THREE.PlaneGeometry(220, 28), 220, 28), surface("lawn", { color: "#a9c792", tile: 2.5 }));
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, -0.04, -2);
  group.add(top);
  const cliffGeo = uvTimes(new THREE.PlaneGeometry(220, 3.2, 110, 3), 220, 3.2);
  const cp = cliffGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) cp.setZ(i, (hash(23, Math.round(cp.getX(i) * 2)) - 0.5) * 0.9 + (cp.getY(i) < 0 ? 0.5 : 0));
  cliffGeo.computeVertexNormals();
  const cliff = new THREE.Mesh(cliffGeo, rock);
  cliff.rotation.y = Math.PI; // faces the sea
  cliff.position.set(0, -1.6, -16);
  group.add(cliff);

  // the sea, from the foot of the cliff to past the horizon
  const seaMat = seaMaterial();
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(320, 156, 64, 24), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, SEA_Y, -94);
  // its waves lift it up to 0.9 m off the plane: grow the bounds to match, so it is still skipped behind you
  sea.geometry.computeBoundingSphere();
  sea.geometry.boundingSphere!.radius += 1;
  group.add(sea);

  // the headland and the lighthouse: white tower, red band, a gallery, the lantern, a dark cap
  const head = headland(rock);
  head.scale.set(11, 7, 8);
  head.position.set(LIGHTHOUSE.x, SEA_Y, LIGHTHOUSE.z);
  group.add(head);
  // fallen boulders (a scanned one, Poly Haven namaqualand_boulder_02, 2.5 m long) round the headland's foot
  // and at the foot of the cliff below the garden, half in the water
  const bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), bs = new THREE.Vector3(), bp = new THREE.Vector3(), be = new THREE.Euler();
  const fallen: THREE.Matrix4[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + hash(31, i) * 0.6;
    const k = 1.6 + hash(32, i) * 1.6;
    fallen.push(bm.clone().compose(bp.set(LIGHTHOUSE.x + Math.cos(a) * 10.5, SEA_Y - 0.3, LIGHTHOUSE.z + Math.sin(a) * 7.6), bq.setFromEuler(be.set(0, hash(33, i) * 6, 0)), bs.setScalar(k)));
  }
  for (const [x, k] of [[-9, 1.4], [-3.5, 1.9], [2.5, 1.2], [7, 1.7], [12, 1.5]]) fallen.push(bm.clone().compose(bp.set(x, SEA_Y - 0.25, -16.8 - hash(34, x) * 0.6), bq.setFromEuler(be.set(0, hash(35, x) * 6, 0)), bs.setScalar(k)));
  group.add(instances("boulders", fallen));
  const base = SEA_Y + 5.4;
  const white = new THREE.MeshStandardMaterial({ color: "#e9e4da", roughness: 0.8 });
  const red = new THREE.MeshStandardMaterial({ color: "#a3302a", roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: "#1c1d20", roughness: 0.6 });
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(LIGHTHOUSE.x, y, LIGHTHOUSE.z);
    group.add(m);
    return m;
  };
  part(new THREE.CylinderGeometry(1.0, 1.35, 5, 14), white, base + 2.5);
  part(new THREE.CylinderGeometry(0.88, 1.0, 2, 14), red, base + 6);
  part(new THREE.CylinderGeometry(0.8, 0.88, 3, 14), white, base + 8.5);
  part(new THREE.CylinderGeometry(1.25, 1.25, 0.18, 16), dark, base + 10.1);
  const lanternMat = new THREE.MeshBasicMaterial({ color: "#fff1c2", toneMapped: false });
  part(new THREE.CylinderGeometry(0.6, 0.6, 1.1, 12), lanternMat, base + 10.75);
  part(new THREE.ConeGeometry(0.85, 0.9, 12), dark, base + 11.75);
  const lanternY = base + 10.75;

  // the beam: two opposed cones of light turning together, brightest at the lantern
  // brightest at the lantern, fading along its length, and soft at its edges (strongest where you look into it)
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { color: { value: new THREE.Color("#fff3c8") }, opacity: { value: 0.2 } },
    vertexShader: /* glsl */ `
      varying float vAlong;
      varying float vEdge;
      void main() {
        vAlong = uv.y;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vec3 n = normalize(mat3(modelMatrix) * normal);
        vEdge = abs(dot(n, normalize(cameraPosition - w.xyz)));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float opacity;
      varying float vAlong;
      varying float vEdge;
      void main() {
        float a = pow(vAlong, 1.6) * pow(vEdge, 2.0) * opacity;
        gl_FragColor = vec4(color * a, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const beam = new THREE.Group();
  beam.position.set(LIGHTHOUSE.x, lanternY, LIGHTHOUSE.z);
  for (const dir of [1, -1]) {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 5, 46, 20, 1, true), beamMat);
    cone.rotation.z = (dir * Math.PI) / 2;
    cone.position.x = dir * 23; // the narrow end sits at the lantern
    beam.add(cone);
  }
  group.add(beam);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softBlob(), color: "#ffe6a8", transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.scale.set(5, 5, 1);
  halo.position.set(LIGHTHOUSE.x, lanternY, LIGHTHOUSE.z);
  group.add(halo);

  // the storm front: cloud banks low over the sea, lit from inside when lightning strikes
  const cloudMat = new THREE.MeshBasicMaterial({ map: softBlob(), transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const banks = 7;
  const clouds = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.5), cloudMat, banks);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < banks; i++) {
    const x = -110 + i * 36 + hash(31, i) * 14, z = -105 - hash(32, i) * 30, w = 55 + hash(33, i) * 35;
    clouds.setMatrixAt(i, m4.compose(v.set(x, 14 + hash(34, i) * 10, z), q.identity(), s.set(w, w, 1)));
  }
  group.add(clouds);

  // rain hanging from the storm: three curtains in one mesh, streaks falling at 9 m/s, slanted 15° by the wind
  const rainTex = rainStreaks();
  rainTex.repeat.set(5, 2);
  const curtain = (x: number, z: number, w: number) => {
    const g = new THREE.PlaneGeometry(w, 30);
    g.rotateZ(THREE.MathUtils.degToRad(-15));
    g.translate(x, SEA_Y + 15, z);
    return g;
  };
  const rainGeo = mergeGeometries([curtain(-34, -78, 24), curtain(14, -96, 30), curtain(52, -84, 22)]);
  const rainMat = new THREE.MeshBasicMaterial({ map: rainTex, color: "#b9c2cc", transparent: true, opacity: 0.32, depthWrite: false, fog: false });
  group.add(new THREE.Mesh(rainGeo, rainMat));

  group.traverse((o) => (o.raycast = () => {}));

  let night = false;
  let beamLevel = 0.2;
  const storm = new THREE.Color();
  const tint = new THREE.Color();
  return {
    group,
    update(t) {
      const tt = reduced ? 0 : t;
      seaMat.uniforms.time.value = tt;
      beam.rotation.y = beamAngle(tt) + 1.2;
      rainTex.offset.y = (tt * 9) / 15; // 9 m/s over a 15 m tile
      const f = reduced ? 0.12 : lightning(t, night, false);
      sky.flash = f;
      seaMat.uniforms.flash.value = f;
      cloudMat.color.copy(storm).lerp(tint.set("#dfe6ff"), f * 0.6);
      beamMat.uniforms.opacity.value = beamLevel;
    },
    onPreset(p: Preset) {
      night = p.stars > 0.5;
      storm.set(p.storm);
      const u = seaMat.uniforms;
      u.deep.value.copy(storm).multiplyScalar(0.5);
      u.crest.value.copy(storm).multiplyScalar(1.05);
      u.foam.value.copy(storm).lerp(tint.set("#e8eef2"), 0.6).multiplyScalar(1 - 0.7 * p.stars);
      u.far.value.copy(storm).multiplyScalar(0.85).lerp(tint.set(p.skyHorizon), 0.12);
      cloudMat.color.copy(storm);
      rainMat.color.copy(storm).lerp(tint.set("#c9d1da"), 0.55);
      beamLevel = 0.15 + 0.6 * p.stars + 0.15 * (1 - p.sun / 2);
      halo.material.opacity = 0.3 + 0.6 * p.stars;
    },
  };
}

