import * as THREE from "three";
import { hash } from "../life";

// Rain all round you, wherever you are: streaks falling at 9 m/s in a box that moves with you (each drop keeps its
// place in the world as you walk through it), slanted by the wind, none under the house's roof. How many fall is
// the weather's rain, 0..1.

const S = 36, H = 18;

export function buildRain(phone: boolean) {
  const n = phone ? 1400 : 3600;
  const seed = new Float32Array(n * 2 * 4);
  for (let i = 0; i < n; i++) {
    const s = [hash(51, i), hash(52, i), hash(53, i), hash(54, i)];
    seed.set(s, i * 8);
    seed.set(s, i * 8 + 4);
  }
  const end = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) end[i * 2 + 1] = 1;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 2 * 3), 3));
  geo.setAttribute("seed", new THREE.Float32BufferAttribute(seed, 4));
  geo.setAttribute("end", new THREE.Float32BufferAttribute(end, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { eye: { value: new THREE.Vector3() }, time: { value: 0 }, rain: { value: 0 }, wind: { value: 1 }, color: { value: new THREE.Color("#c9d2dc") }, flash: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      attribute float end;
      uniform vec3 eye;
      uniform float time, rain, wind;
      varying vec3 vWorld;
      varying float vKeep;
      void main() {
        float lo = eye.x - ${S / 2}.0, back = eye.z - ${S / 2}.0, bottom = eye.y - 6.0;
        vec3 p;
        p.x = lo + mod(seed.x * ${S}.0 - lo, ${S}.0);
        p.z = back + mod(seed.z * ${S}.0 - back, ${S}.0);
        p.y = bottom + mod(seed.y * ${H}.0 - time * 9.0 - bottom, ${H}.0);
        // each streak 0.55 m long, leaning with the wind
        vec3 dir = normalize(vec3(0.12 * wind, 1.0, 0.05 * wind));
        p += dir * end * 0.55;
        vWorld = p;
        vKeep = step(seed.w, rain);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float flash;
      varying vec3 vWorld;
      varying float vKeep;
      bool roofed(vec3 p) {
        bool house = (p.x > -9.4 && p.x < 9.4 && p.z > -5.4 && p.z < 3.4) || (p.x > -2.9 && p.x < 2.9 && p.z > -10.4 && p.z < -5.0);
        bool stoa = p.x > -16.2 && p.x < 16.2 && p.z > -72.6 && p.z < -65.4 && p.y > 29.0;
        return (house && p.y < 7.2) || (stoa && p.y < 35.0);
      }
      void main() {
        if (vKeep < 0.5 || roofed(vWorld)) discard;
        gl_FragColor = vec4(color + flash * 0.4, 0.38);
        #include <colorspace_fragment>
      }`,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.raycast = () => {};
  const u = mat.uniforms;
  return {
    object: lines,
    update(t: number, eye: THREE.Vector3, rain: number, wind: number, flash: number, reduced: boolean) {
      lines.visible = rain > 0.01;
      u.eye.value.copy(eye);
      u.time.value = reduced ? 0 : t;
      u.rain.value = rain;
      u.wind.value = wind;
      u.flash.value = flash;
    },
    tint(c: THREE.Color) {
      u.color.value.copy(c);
    },
  };
}
