import * as THREE from "three";
import { surface, uvTimes } from "../assets";
import { impostorMesh, jacaranda } from "../impostor";
import { FOOT, LEDGE, LEDGE_Y, RIVER, SLOPE, TRAIL, trailHeight } from "../outdoor";
import type { Preset } from "../daylight";
import { hash } from "../life";
import type { Side } from "./calm";

// Mountains round the valley, built here from noise (nothing downloaded). To the north, past the river, the near
// mountain: its front a steady slope the trail climbs in switchbacks to the ledge the Stoa stands on, a cliff
// behind, and the snowy peak above. All round, further rings of peaks fading blue into the haze.

/** Smooth value noise, 0..1. */
function noise(x: number, z: number) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const h = (a: number, b: number) => hash(a * 0.137 + 3.1, b * 1.731 + 7.7);
  const a = h(ix, iz), b = h(ix + 1, iz), c = h(ix, iz + 1), d = h(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Ridged noise, 0..1: sharp crests, like eroded rock. */
export function ridged(x: number, z: number, octaves = 5) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise(x * f, z * f) * 2 - 1);
    sum += n * n * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const segDist = (x: number, z: number, a: number[], b: number[]) => {
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (a[0] + dx * t), z - (a[2] + dz * t));
};

/** The north mountain's height at (x, z). Exactly the trail's height along the trail, and flat on the ledge. */
export function northHeight(x: number, z: number) {
  const u = FOOT - z;
  if (u <= 0) return 0;
  // the front: the slope the trail climbs, up to the ledge, then a cliff behind it; it falls away to either side
  let front = u < (LEDGE_Y / SLOPE) ? SLOPE * u : u <= FOOT - LEDGE.z1 + 0.6 ? LEDGE_Y : LEDGE_Y + (u - (FOOT - LEDGE.z1 + 0.6)) * 2.6;
  front = Math.min(front, 150) * (1 - smooth(24, 52, Math.abs(x)));
  const peak = 128 * Math.exp(-((x / 58) ** 2 + ((z + 128) / 42) ** 2));
  let h = Math.max(front, peak);
  // rough rock everywhere except the trail's bench and the ledge
  let trail = Infinity;
  for (let i = 1; i < TRAIL.length; i++) trail = Math.min(trail, segDist(x, z, TRAIL[i - 1], TRAIL[i]));
  const onLedge = x > LEDGE.x0 - 1.5 && x < LEDGE.x1 + 1.5 && z < LEDGE.z0 + 1 && z > LEDGE.z1 - 0.6;
  const rough = onLedge ? 0 : smooth(1.4, 4, trail) * smooth(0, 6, u);
  h += (ridged(x * 0.03, z * 0.03) - 0.35) * 22 * rough * smooth(0, 30, h);
  if (trail < 1.4) h = trailHeight(z) - 0.04;
  if (onLedge && x > LEDGE.x0 - 0.5 && x < LEDGE.x1 + 0.5 && z < LEDGE.z0 + 0.5) h = LEDGE_Y - 0.02;
  return Math.max(0, h);
}

/** Lambert/Standard material with the scene's fog, held back so far peaks keep their shape in the haze. */
function hazy<T extends THREE.Material>(mat: T, keep = 0.82): T {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <fog_fragment>",
      `#ifdef USE_FOG
        float fogF = smoothstep(fogNear, fogFar, vFogDepth);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(fogF, ${keep.toFixed(2)}));
      #endif`,
    );
  };
  mat.customProgramCacheKey = () => "hazy" + keep;
  return mat;
}

/** Colour by height and steepness: grass on gentle ground, rock on steep faces, snow on the tops. */
function paint(geo: THREE.BufferGeometry, snowLine: number) {
  geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const grass = new THREE.Color("#6f8a4c"), rock = new THREE.Color("#8c8172"), dark = new THREE.Color("#665d52"), snow = new THREE.Color("#f4f6fa");
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), up = n.getY(i), x = p.getX(i), z = p.getZ(i);
    c.copy(rock).lerp(dark, hash(x * 0.1, z * 0.1) * 0.5);
    c.lerp(grass, smooth(0.62, 0.86, up) * (1 - smooth(snowLine * 0.5, snowLine * 0.9, y)));
    const line = snowLine + (hash(Math.round(x / 6), Math.round(z / 6)) - 0.5) * 14;
    c.lerp(snow, smooth(line, line + 10, y) * smooth(0.35, 0.6, up));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
}

function grid(x0: number, x1: number, z0: number, z1: number, step: number, height: (x: number, z: number) => number) {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = height(x, z);
    p.setY(i, y);
    // texture in metres, stretched less on the steep faces
    uv.setXY(i, x, -z + y * 0.6);
  }
  return geo;
}

/** A ring of peaks round the valley, `r0`..`r1` from the house, built on a polar grid. */
function ring(r0: number, r1: number, segs: number, rings: number, seed: number) {
  const pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const r = r0 + ((r1 - r0) * j) / rings;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      // rising from the valley floor to the crests, then falling away behind them
      const k = (r - r0) / (r1 - r0);
      const swell = Math.sin(Math.PI * Math.min(1, k * 1.25)) * (0.55 + 0.45 * noise(a * 3 + seed, seed));
      const y = j === 0 ? -1 : (40 + 130 * ridged(Math.cos(a) * 3 + seed, Math.sin(a) * 3 + r * 0.004, 5)) * swell;
      pos.push(x, y, z);
    }
  }
  const n = segs + 1;
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < segs; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export function buildMountains(): Side {
  const group = new THREE.Group();
  group.name = "mountains";

  // the valley floor out to the mountains, open where the river runs
  const floorMat = hazy(surface("lawn", { color: "#93ad7a", tile: 6 }), 0.9);
  const south = new THREE.Mesh(uvTimes(new THREE.PlaneGeometry(1400, 700), 1400, 700), floorMat);
  south.rotation.x = -Math.PI / 2;
  south.position.set(0, -0.07, RIVER.south + 350);
  const north = new THREE.Mesh(uvTimes(new THREE.PlaneGeometry(1400, 700), 1400, 700), floorMat);
  north.rotation.x = -Math.PI / 2;
  north.position.set(0, -0.07, RIVER.north - 350);
  group.add(south, north);

  // the north mountain, with the trail's bench and the ledge in it
  const rock = hazy(surface("rock", { color: "#ffffff", tile: 7, bumpsOnly: true }));
  rock.vertexColors = true;
  // the rock photo is too dark to carry colour: its bumps stay, the paint (grass, rock, snow) is the colour
  const ng = grid(-140, 140, -190, FOOT + 0.5, 2.5, northHeight);
  paint(ng, 92);
  const near = new THREE.Mesh(ng, rock);
  near.userData.ownShadow = true;
  near.userData.keep = true;
  near.receiveShadow = true;
  group.add(near);

  // the rings of far peaks, one mesh each, flat-lit by the sky and fading into the haze
  const far = hazy(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.78);
  for (const [r0, r1, seed] of [[150, 330, 1.3], [300, 620, 4.7]] as const) {
    const g = ring(r0, r1, 200, 10, seed);
    paint(g, 150);
    const m = new THREE.Mesh(g, far);
    m.userData.ownShadow = true;
    m.userData.keep = true; // its colours live in a vertex attribute the bake would drop
    group.add(m);
  }

  // trees scattered over the valley floor, either side of the house and across the river
  const trees: [number, number, number][] = [];
  for (let i = 0; trees.length < 46 && i < 400; i++) {
    const x = (hash(81, i) - 0.5) * 260, z = (hash(82, i) - 0.5) * 220 - 20;
    const clear = Math.abs(x) < 34 && z > -48 && z < 44; // the plot, the meadow, the river crossing, the trail
    const river = z < RIVER.south + 2 && z > RIVER.north - 2;
    if (!clear && !river && northHeight(x, z) < 1) trees.push([x, 0, z]);
  }
  group.add(impostorMesh(jacaranda(), trees, trees.map((_, i) => 0.3 + hash(83, i) * 0.15), trees.map((_, i) => hash(84, i) * 6.28)));

  group.traverse((o) => {
    o.raycast = () => {};
    // the water's mirror shows the mountains
    o.layers.enable(1);
  });
  return {
    group,
    update() {},
    onPreset(_p: Preset) {},
  };
}
