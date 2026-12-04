import * as THREE from "three";
import { hash } from "../life";

// The air outside, so it is not empty: dust motes catching the sun round you, pollen drifting over the meadow by
// day, mist lying along the river and the valley at dawn, dusk and in rain, and a few big birds circling high over
// the mountains. Each is one draw; phones get fewer of the small things. Nothing here takes a click.

/** How much mist lies in the valley: some at dawn and dusk, more at night, most in rain. */
export function mistLevel(sunY: number, rain: number) {
  const low = sunY < 0.3 ? 1 - Math.max(0, sunY) / 0.3 : 0;
  const night = sunY < 0 ? 0.35 : 0;
  return Math.min(1, 0.12 + 0.35 * low + night + 0.75 * rain);
}

/** How strongly the sun lights the air (motes, pollen): by day, less in cloud and rain. */
export function sunlitAir(sunY: number, sun: number, rain: number) {
  return Math.max(0, Math.min(1, sunY / 0.25)) * sun * (1 - rain);
}

function points(n: number, fill: (i: number) => [number, number, number, number]) {
  const pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y, z, s] = fill(i);
    pos.set([x, y, z], i * 3);
    seed[i] = s;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  return g;
}

export function buildAir(phone: boolean) {
  const group = new THREE.Group();
  group.name = "air";
  const scale = { value: 800 };

  // ---- dust motes: a box of them that moves with you, each keeping its place in the world as you walk through
  const MOTE = 10;
  const motes = new THREE.Points(
    points(phone ? 60 : 160, (i) => [hash(91, i) * MOTE, hash(92, i) * 5, hash(93, i) * MOTE, hash(94, i)]),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { eye: { value: new THREE.Vector3() }, time: { value: 0 }, level: { value: 0 }, color: { value: new THREE.Color("#ffe2b0") }, scale },
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform vec3 eye;
        uniform float time, scale;
        varying float vFade;
        void main() {
          vec3 p = position + vec3(sin(time * 0.21 + seed * 40.0), sin(time * 0.17 + seed * 23.0) * 0.6, cos(time * 0.19 + seed * 31.0)) * 0.6;
          vec3 lo = eye - vec3(${MOTE / 2}.0, 2.0, ${MOTE / 2}.0);
          p.x = lo.x + mod(p.x - lo.x, ${MOTE}.0);
          p.y = lo.y + mod(p.y - lo.y, 5.0);
          p.z = lo.z + mod(p.z - lo.z, ${MOTE}.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          // a glint that comes and goes, as a mote turns in the light
          vFade = 0.5 + 0.5 * sin(time * (0.8 + seed) + seed * 50.0);
          vFade *= smoothstep(${MOTE / 2}.0, 1.5, length(p - eye));
          gl_PointSize = (0.01 + 0.008 * seed) * scale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        uniform float level;
        varying float vFade;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(color, (1.0 - smoothstep(0.1, 0.5, d)) * vFade * level * 0.45);
        }`,
    }),
  );
  motes.frustumCulled = false;

  // ---- pollen over the meadow, drifting on the breeze
  const pollen = new THREE.Points(
    points(phone ? 70 : 180, (i) => [(hash(95, i) - 0.5) * 70, 0.3 + hash(96, i) * 2.6, 12 + hash(97, i) * 36, hash(98, i)]),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, level: { value: 0 }, color: { value: new THREE.Color("#fff6d6") }, scale },
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float time, scale;
        void main() {
          vec3 p = position;
          // drifting east on the breeze, round and round the meadow
          p.x = -35.0 + mod(position.x + 35.0 + time * (0.25 + seed * 0.3), 70.0);
          p.y += sin(time * 0.7 + seed * 20.0) * 0.25;
          p.z += sin(time * 0.3 + seed * 13.0) * 1.5;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 0.03 * scale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        uniform float level;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(color, (1.0 - smoothstep(0.15, 0.5, d)) * 0.8 * level);
        }`,
    }),
  );
  pollen.frustumCulled = false;

  // ---- mist along the river and the valley floor, and over the lake: soft drifting banks
  const mist = new THREE.Points(
    points(phone ? 40 : 90, (i) => {
      const lake = i % 9 === 0;
      return lake ? [-4 + (hash(101, i) - 0.5) * 22, 0.8 + hash(102, i), 24 + (hash(103, i) - 0.5) * 10, hash(104, i)] : [(hash(101, i) - 0.5) * 320, 0.8 + hash(102, i) * 2.5, -48 + hash(103, i) * 26, hash(104, i)];
    }),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, level: { value: 0 }, color: { value: new THREE.Color("#dfe6ee") }, scale, eye: { value: new THREE.Vector3() } },
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float time, scale;
        uniform vec3 eye;
        varying float vFade;
        varying float vSeed;
        void main() {
          vec3 p = position;
          p.x += sin(time * 0.02 + seed * 9.0) * 8.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float d = -mv.z;
          // a bank you are inside of is not drawn as a disc in your face: it fades as you come up to it
          vFade = smoothstep(4.0, 14.0, d) * (1.0 - smoothstep(260.0, 420.0, d));
          vSeed = seed;
          gl_PointSize = min((10.0 + 8.0 * seed) * scale / d, 480.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        uniform float level;
        varying float vFade;
        varying float vSeed;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          // a soft, lumpy bank, wider than tall
          float d = length(c * vec2(1.0, 1.8)) + 0.08 * sin(c.x * 11.0 + vSeed * 30.0) * sin(c.y * 9.0);
          gl_FragColor = vec4(color, (1.0 - smoothstep(0.05, 0.5, d)) * 0.4 * vFade * level);
        }`,
    }),
  );
  mist.frustumCulled = false;

  // ---- raptors circling high over the mountains, on the rising air
  const wing = new THREE.BufferGeometry();
  wing.setAttribute("position", new THREE.Float32BufferAttribute([-1.1, 0.12, 0.1, 0, 0, 0.25, 0, 0, -0.35, 1.1, 0.12, 0.1, 0, 0, 0.25, 0, 0, -0.35], 3));
  const raptorMat = new THREE.MeshBasicMaterial({ color: "#26262b", side: THREE.DoubleSide, fog: true });
  const raptors = new THREE.InstancedMesh(wing, raptorMat, 4);
  const circles: [number, number, number, number, number][] = [
    // centre x, centre z, radius, height, speed (rad/s, sign = way round)
    // over the open valley either way along it, and the hills to the south: where you see the sky from below
    [150, -60, 55, 78, 0.09],
    [120, -40, 34, 66, -0.11],
    [-170, -30, 60, 85, 0.07],
    [-60, 150, 45, 70, -0.08],
  ];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();

  group.add(motes, pollen, mist, raptors);
  group.traverse((o) => (o.raycast = () => {}));
  const u = (o: THREE.Points) => (o.material as THREE.ShaderMaterial).uniforms;

  return {
    object: group,
    /** `px`: the drawing buffer's height in pixels, so the points keep their size in metres */
    resize(px: number, fov: number) {
      scale.value = px / (2 * Math.tan((fov * Math.PI) / 360));
    },
    update(t: number, eye: THREE.Vector3, sunY: number, sun: number, rain: number, fogColor: THREE.Color, reduced: boolean) {
      const time = reduced ? 0 : t;
      const lit = sunlitAir(sunY, sun, rain);
      u(motes).time.value = time;
      u(motes).eye.value.copy(eye);
      u(motes).level.value = lit;
      u(pollen).time.value = time;
      u(pollen).level.value = lit * (eye.z > -20 ? 1 : 0.4);
      u(mist).time.value = time;
      u(mist).level.value = mistLevel(sunY, rain);
      u(mist).color.value.copy(fogColor).lerp(new THREE.Color("#ffffff"), 0.25);
      motes.visible = lit > 0.01;
      pollen.visible = lit > 0.01;
      raptors.visible = sunY > -0.05;
      circles.forEach(([cx, cz, r, h, w], i) => {
        const a = time * w + i * 1.7;
        p.set(cx + Math.cos(a) * r, h + Math.sin(time * 0.05 + i) * 4, cz + Math.sin(a) * r);
        // banking into the turn, gliding; now and then a few beats of the wings
        const beat = Math.max(0, Math.sin(time * 0.5 + i * 2)) ** 8;
        e.set(0, -a + (w > 0 ? 0 : Math.PI), Math.sign(w) * 0.35);
        m.compose(p, q.setFromEuler(e), s.set(2.4, 2.4 * (1 - 0.6 * beat * Math.abs(Math.sin(time * 9))), 2.4));
        raptors.setMatrixAt(i, m);
      });
      raptors.instanceMatrix.needsUpdate = true;
    },
  };
}
