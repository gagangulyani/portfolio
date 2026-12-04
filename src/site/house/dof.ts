import * as THREE from "three";

// Depth of field, the way games use it: none while you walk and look round, so the whole view stays sharp and
// costs nothing extra; once you stop on something (a photo, a plaque, a bust) or the house has walked you to look
// at something, what you look at stays sharp and the rest softens a little, near and far. While it is on, the
// scene is drawn into a picture with its depth, and one pass blurs each pixel by how far it is from the focus.

/** How much depth of field you want now, 0..1: only standing still and paying attention to something. */
export function dofGoal(s: { moving: boolean; aiming: boolean; atSpot: boolean; still: number }) {
  if (s.moving || s.still < 0.4) return 0;
  if (s.aiming) return 1;
  return s.atSpot ? 0.45 : 0;
}

/** Move `level` toward `goal` over about a third of a second. */
export function dofStep(level: number, goal: number, dt: number) {
  const k = Math.min(1, dt / 0.35);
  const next = level + (goal - level) * k;
  return Math.abs(next - goal) < 0.01 ? goal : next;
}

// sixteen taps on a disc, spread evenly (golden angle), nearest first
const TAPS = Array.from({ length: 16 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 16), a = i * 2.39996;
  return `vec2(${(r * Math.cos(a)).toFixed(4)}, ${(r * Math.sin(a)).toFixed(4)})`;
}).join(", ");

export class DepthOfField {
  private rt: THREE.WebGLRenderTarget;
  private quad: THREE.Mesh;
  private ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: THREE.ShaderMaterial;

  constructor() {
    this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.rt.depthTexture = new THREE.DepthTexture(1, 1);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: this.rt.texture },
        tDepth: { value: this.rt.depthTexture },
        focus: { value: 3 },
        amount: { value: 0 },
        near: { value: 0.1 },
        far: { value: 100 },
        px: { value: new THREE.Vector2(1, 1) },
        radius: { value: 9 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tColor, tDepth;
        uniform float focus, amount, near, far, radius;
        uniform vec2 px;
        varying vec2 vUv;
        const vec2 TAPS[16] = vec2[16](${TAPS});
        float dist(vec2 uv) {
          float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
          return 2.0 * near * far / (far + near - z * (far - near));
        }
        // how blurred a point is, 0..1: by how far it is from the focus, relative to the focus, as a lens does
        float coc(float d) { return clamp(abs(d - focus) / max(d, 0.05) * 1.2, 0.0, 1.0) * amount; }
        void main() {
          float c = coc(dist(vUv));
          vec4 sum = texture2D(tColor, vUv);
          float wsum = 1.0;
          for (int i = 0; i < 16; i++) {
            vec2 uv = vUv + TAPS[i] * px * radius * c;
            // a sharp thing in front does not smear over what is behind it
            float w = max(coc(dist(uv)), 0.15);
            sum += texture2D(tColor, uv) * w;
            wsum += w;
          }
          gl_FragColor = sum / wsum;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
  }

  /** Match the canvas's size in device pixels. */
  setSize(w: number, h: number) {
    this.rt.setSize(w, h);
    this.mat.uniforms.px.value.set(1 / w, 1 / h);
    // the blur's reach grows with the picture, about 1% of its height at most
    this.mat.uniforms.radius.value = Math.max(4, h * 0.008);
  }

  /** Draw `scene` focused `focus` metres away, blurred by `amount` (0..1) away from it. */
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: number, amount: number) {
    const u = this.mat.uniforms;
    u.focus.value = focus;
    u.amount.value = amount;
    u.near.value = camera.near;
    u.far.value = camera.far;
    const was = r.getRenderTarget();
    r.setRenderTarget(this.rt);
    r.render(scene, camera);
    r.setRenderTarget(was);
    r.render(this.quad, this.ortho);
  }

  dispose() {
    this.rt.dispose();
    this.rt.depthTexture?.dispose();
    this.mat.dispose();
    this.quad.geometry.dispose();
  }
}
