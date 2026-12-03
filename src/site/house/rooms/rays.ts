import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Preset, WindowDef } from "../daylight";
import { lightVolume, roomBoxFor, type LightVolume } from "../shaft";

// Sun rays: the light coming in through each window the sun shines through, drawn as the sides of its volume (see
// shaft.ts) from the opening to where it meets the floor or a wall, with a little dust drifting in it. Faked with
// additive faces (a real volumetric pass is too slow on phones): each face fades in just inside the opening, out at
// its far end, toward its edges and when seen edge-on, and near your eye, so no edge of it ever shows as a line.

const DUST = 60;

function shaftMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { color: { value: new THREE.Color() }, opacity: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 shaft; // x: across the face 0..1, y: along the light 0 (window)..1 (end), z: 1 if it ends on the floor
      attribute float strength;
      varying vec3 vShaft;
      varying float vNear;
      varying float vStrength;
      varying float vFace;
      void main() {
        vShaft = shaft;
        vStrength = strength;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vNear = distance(w.xyz, cameraPosition);
        // seen edge-on a face would be a hard line: fade it out
        vFace = abs(dot(normalize(mat3(modelMatrix) * normal), normalize(cameraPosition - w.xyz)));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float opacity;
      varying vec3 vShaft;
      varying float vNear;
      varying float vStrength;
      varying float vFace;
      void main() {
        float u = vShaft.x, along = vShaft.y;
        float side = smoothstep(0.0, 0.35, u) * smoothstep(1.0, 0.65, u);
        // rises just inside the opening (no bright band on the sill), thins as it goes; where it meets the floor it
        // hands over to the patch of light there, and where it meets a wall it fades out before it gets there
        float start = smoothstep(0.0, 0.12, along);
        float fall = mix(1.0, 0.45, along);
        float end = mix(1.0 - smoothstep(0.45, 1.0, along), 1.0 - 0.6 * smoothstep(0.75, 1.0, along), vShaft.z);
        float near = smoothstep(0.4, 1.6, vNear);
        float a = side * start * fall * end * near * smoothstep(0.15, 0.6, vFace) * opacity * vStrength;
        gl_FragColor = vec4(color * a, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** The four sides of one window's light volume as one geometry (two triangles per side). */
export function volumeGeometry(v: LightVolume) {
  const pos: number[] = [], shaft: number[] = [], strength: number[] = [], index: number[] = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const base = pos.length / 3;
    pos.push(...v.win[i], ...v.win[j], ...v.end[j], ...v.end[i]);
    shaft.push(0, 0, +v.floor[i], 1, 0, +v.floor[j], 1, 1, +v.floor[j], 0, 1, +v.floor[i]);
    strength.push(v.strength, v.strength, v.strength, v.strength);
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("shaft", new THREE.Float32BufferAttribute(shaft, 3));
  g.setAttribute("strength", new THREE.Float32BufferAttribute(strength, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/**
 * Every lit window's light, baked into one mesh whenever the light changes, so all the rays together are a single
 * draw call. The dust drifts in the lit volumes.
 */
export function buildRays(windows: WindowDef[], reduced: boolean) {
  const group = new THREE.Group();
  group.name = "rays";
  const mat = shaftMaterial();
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  group.add(mesh);
  const shafts = windows.map((def) => ({ def, box: roomBoxFor(def), vol: null as LightVolume | null }));

  // dust: a few motes, each living in one lit volume, drifting slowly
  const dustPos = new Float32Array(DUST * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const dg = dot.getContext("2d")!;
  const grad = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  dg.fillStyle = grad;
  dg.fillRect(0, 0, 32, 32);
  const dustMat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), size: 0.025, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  group.add(dust);
  const seeds = Array.from({ length: DUST }, (_, i) => [((i * 0.6180339) % 1), ((i * 0.4142135) % 1), ((i * 0.7320508) % 1)]);
  let lit: LightVolume[] = [];

  return {
    group,
    onPreset(p: Preset) {
      const strength = p.patch * (1 - p.stars);
      shafts.forEach((s) => (s.vol = strength > 0.01 ? lightVolume(s.def, p.sunDir, s.box) : null));
      lit = shafts.flatMap((s) => (s.vol ? [s.vol] : []));
      const parts = lit.map(volumeGeometry);
      mesh.geometry.dispose();
      mesh.geometry = parts.length ? mergeGeometries(parts) : new THREE.BufferGeometry();
      parts.forEach((g) => g.dispose());
      mesh.visible = parts.length > 0;
      mat.uniforms.color.value.set(p.patchColor);
      mat.uniforms.opacity.value = strength * 0.22;
      dustMat.color.set(p.patchColor);
      dustMat.opacity = lit.length ? Math.min(1, strength * 2) : 0;
      dust.visible = lit.length > 0;
      place(0);
    },
    update(t: number) {
      if (!lit.length || reduced) return;
      place(t);
    },
  };

  function place(t: number) {
    if (!lit.length) return;
    for (let i = 0; i < DUST; i++) {
      const v = lit[i % lit.length];
      const [u, w, r] = seeds[i];
      const along = (w + t * 0.01 * (0.5 + r)) % 1; // drifting down the light, slowly
      // a point across the window (u, r), carried `along` the way to its end
      for (let k = 0; k < 3; k++) {
        const at = (q: number[][]) => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - r) + (q[3][k] * (1 - u) + q[2][k] * u) * r;
        dustPos[i * 3 + k] = at(v.win) + (at(v.end) - at(v.win)) * (0.1 + 0.8 * along);
      }
      dustPos[i * 3 + 1] += Math.sin(t * 0.3 + i) * 0.05;
    }
    dustGeo.attributes.position.needsUpdate = true;
  }
}

