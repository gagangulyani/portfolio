import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { box, corkboard, framed, monitor, photoPlane, type Lazy } from "../house/kit";
import { makeRecord } from "./objects";
import { palette } from "./textures";

// A small 3D object for page headers, made from my own stuff: a record sleeve with my cover art,
// framed photos or screenshots that change every few seconds, a corkboard of notes.
// Drag to turn it; it settles back.

type Pic = { src: string; ratio: number };
export type MiniKind =
  | { type: "sleeve"; cover: string; label: string }
  | { type: "prints"; pics: Pic[] }
  | { type: "screens"; pics: Pic[] }
  | { type: "cork"; notes: string[] };

export class Mini {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
  private pivot = new THREE.Group();
  private spinner: THREE.Object3D;
  private clock = new THREE.Clock();
  private raf = 0;
  private running = false;
  private drag: { x: number; y: number } | null = null;
  private tilt = new THREE.Vector2(0, 0);
  private tiltGoal = new THREE.Vector2(0, 0);
  private reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private cleanups: (() => void)[] = [];
  private slides: THREE.Object3D[] = [];

  constructor(private host: HTMLElement, private kind: MiniKind) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    pmrem.dispose();
    this.scene.add(new THREE.HemisphereLight("#ffe9c9", "#2a1e16", 0.25));
    const key = new THREE.DirectionalLight("#FFE6C4", 1.8);
    key.position.set(1, 2, 2.5);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(palette.brass, 2);
    rim.position.set(-2, 0.5, -1);
    this.scene.add(rim);

    const lazy: Lazy[] = [];
    this.spinner = new THREE.Group();
    if (kind.type === "sleeve") {
      // my cover art on a sleeve, the record half out of it and spinning
      const rec = makeRecord(kind.label, 0.42);
      rec.rotation.x = Math.PI / 2;
      this.spinner.add(rec);
      this.spinner.position.set(0.32, 0, -0.03);
      this.pivot.add(this.spinner);
      box(0.9, 0.9, 0.02, new THREE.MeshStandardMaterial({ color: "#111", roughness: 0.7 }), [-0.12, 0, 0], this.pivot);
      const cover = photoPlane(kind.cover, 0.9, 0.9, lazy);
      cover.position.set(-0.12, 0, 0.011);
      this.pivot.add(cover);
      this.camera.position.set(0.1, 0, 2.6);
    } else if (kind.type === "cork") {
      this.pivot.add(corkboard(kind.notes.slice(0, 8), 1.6, 1.0));
      this.camera.position.set(0, 0, 3.0);
    } else {
      // a stack of framed prints or screens; one shows at a time
      kind.pics.forEach((p, i) => {
        const h = p.ratio >= 1 ? 1.1 / p.ratio : 1.1;
        const w = h * p.ratio;
        const o = kind.type === "prints" ? framed(p.src, w, h, lazy, i % 2 ? "black" : "walnut") : monitor(p.src, w, h, lazy);
        if (kind.type === "screens") o.position.y = 0.12;
        o.visible = i === 0;
        this.slides.push(o);
        this.pivot.add(o);
      });
      this.camera.position.set(0, 0, kind.type === "screens" ? 2.2 : 2.5);
    }
    lazy.forEach((l) => l.load());
    this.scene.add(this.pivot);

    const el = this.renderer.domElement;
    el.style.touchAction = "pan-y";
    const down = (e: PointerEvent) => {
      this.drag = { x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!this.drag) return;
      this.tiltGoal.x = THREE.MathUtils.clamp((e.clientY - this.drag.y) * 0.01, -0.7, 0.7);
      this.tiltGoal.y = THREE.MathUtils.clamp((e.clientX - this.drag.x) * 0.01, -1.2, 1.2);
      if (this.reduceMotion) this.tick();
    };
    const up = () => {
      this.drag = null;
      this.tiltGoal.set(0, 0);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(host);
    const io = new IntersectionObserver(([en]) => this.setRunning(en.isIntersecting));
    io.observe(host);
    this.cleanups.push(() => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      ro.disconnect();
      io.disconnect();
    });
    this.resize();
  }

  private resize() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.tick(0);
  }

  private setRunning(on: boolean) {
    if (this.reduceMotion || on === this.running) return;
    this.running = on;
    if (on) {
      this.clock.getDelta();
      const loop = () => {
        this.tick();
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    } else cancelAnimationFrame(this.raf);
  }

  private tick(forceDt?: number) {
    const dt = forceDt ?? Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    this.tilt.lerp(this.tiltGoal, 0.12);
    if (this.slides.length > 1) {
      const n = Math.floor(t / 3.5) % this.slides.length;
      this.slides.forEach((o, i) => (o.visible = i === n));
    }
    if (this.kind.type === "sleeve") {
      this.spinner.rotation.z -= dt * 0.9;
      this.pivot.rotation.set(this.tilt.x, -0.3 + Math.sin(t * 0.4) * 0.15 + this.tilt.y, 0);
    } else {
      this.pivot.rotation.set(this.tilt.x + Math.sin(t * 0.6) * 0.05, -0.35 + Math.sin(t * 0.4) * 0.25 + this.tilt.y, 0.04);
      this.pivot.position.y = Math.sin(t * 0.9) * 0.03;
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.setRunning(false);
    this.cleanups.forEach((c) => c());
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((mt) => {
        (mt as THREE.MeshStandardMaterial).map?.dispose();
        mt.dispose();
      });
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
