import * as THREE from "three";
import type { Preset } from "../daylight";
import type { V3 } from "../kit";
import { chaosDroneAt, hash, scheduler } from "../life";
import type { Side } from "./calm";

// The chaos side, north of the house (behind it, beyond the garden): a distant robot war.
// Giant mechs walking slowly, one fallen and burning, fire on the horizon, smoke, embers, soft flashes,
// tracer arcs, now and then a missile trail, searchlights at night, and swarming drones.
// Always far away and silent: small things happen often, nothing big happens at once.

const FIRE = ["#ff6a1a", "#ffd27a"];

function flameTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 100, 2, 32, 90, 70);
  grad.addColorStop(0, "rgba(255,240,200,1)");
  grad.addColorStop(0.25, "rgba(255,190,90,0.95)");
  grad.addColorStop(0.55, "rgba(255,106,26,0.6)");
  grad.addColorStop(1, "rgba(255,60,10,0)");
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(32, 2);
  g.bezierCurveTo(58, 50, 64, 90, 52, 118);
  g.lineTo(12, 118);
  g.bezierCurveTo(0, 90, 6, 50, 32, 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function softTexture(inner: string, outer: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Vertical gradient for the horizon glow band and the searchlight beams: bright at the bottom, gone at the top. */
function bandTexture() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 64, 0, 0);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 64);
  return new THREE.CanvasTexture(c);
}

/** A mech built from boxes: two legs, a body, a head, and a cannon arm. Returns the parts that move. */
function mech(mat: THREE.Material, scale: number) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const add = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const legs = [-1, 1].map((side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 1.6, 9, 0);
    add(hip, 1.1, 5, 1.3, 0, -2.5, 0);
    const knee = new THREE.Group();
    knee.position.set(0, -5, 0);
    add(knee, 0.9, 4.2, 1.1, 0, -2.1, 0.4);
    add(knee, 1.8, 0.6, 2.6, 0, -4.2, 0.6);
    hip.add(knee);
    root.add(hip);
    return hip;
  });
  body.position.y = 9;
  add(body, 5, 3.2, 3.6, 0, 2, 0);
  add(body, 2, 1.2, 1.8, 0, 4.2, 0.6);
  add(body, 0.7, 0.7, 6, 3.2, 2.4, 2.4);
  add(body, 1.2, 2.4, 1.2, -3.1, 1.4, 0);
  root.add(body);
  root.scale.setScalar(scale);
  return { root, body, legs };
}

export function buildChaos(reduced: boolean): Side {
  const group = new THREE.Group();
  group.name = "chaos";
  const silhouette = new THREE.MeshBasicMaterial({ color: "#1a1a22" });

  // scorched ground from the garden's edge to the horizon (the fog fades it into the haze)
  const groundMat = new THREE.MeshStandardMaterial({ color: "#2a2420", roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 84), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.03, -57.9);
  group.add(ground);

  // --- mechs walking slowly on arcs at 70-95 m, north: giant, but far enough to watch safely (Burke's sublime
  // needs the distance; up close they would just be a threat)
  const mechs = [0, 1, 2, 3].map((i) => {
    const m = mech(silhouette, 0.9 + hash(i, 1) * 0.7);
    const radius = 70 + hash(i, 2) * 25;
    const a0 = Math.PI + (i - 1.5) * 0.42 + (hash(i, 3) - 0.5) * 0.2;
    const dir = hash(i, 4) < 0.5 ? -1 : 1;
    group.add(m.root);
    return { ...m, radius, a0, dir, phase: hash(i, 5) * 6 };
  });
  const mechPos = (i: number, t: number): V3 => {
    const k = mechs[i];
    const a = k.a0 + (k.dir * 0.15 * t) / k.radius;
    return [Math.sin(a) * k.radius, 0, Math.cos(a) * k.radius];
  };

  // --- the fallen mech: lying on its side, burning
  const fallen = mech(silhouette, 1.2);
  fallen.root.rotation.set(0, 0.6, Math.PI / 2 - 0.15);
  fallen.root.position.set(-20, 1.5, -74);
  group.add(fallen.root);

  // --- fire: flickering columns, the horizon glow band, embers
  const flameTex = flameTexture();
  const fireSites: { pos: V3; size: number }[] = [
    { pos: [-20, 3, -72], size: 9 }, { pos: [-16, 2, -76], size: 6 }, { pos: [-24, 2, -73], size: 5 },
    { pos: [26, 2, -70], size: 7 }, { pos: [8, 2, -78], size: 5 }, { pos: [-40, 2, -66], size: 6 },
    // two city rooftops quietly burning
    { pos: [-22, 12, -24], size: 3 }, { pos: [24, 10, -22], size: 2.6 },
  ];
  const fires = fireSites.map((s, i) => {
    const mat = new THREE.SpriteMaterial({ map: flameTex, color: FIRE[i % 2], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
    const sp = new THREE.Sprite(mat);
    sp.position.set(s.pos[0], s.pos[1] + s.size * 0.45, s.pos[2]);
    sp.scale.set(s.size * 0.55, s.size, 1);
    group.add(sp);
    return { sp, mat, size: s.size, base: s.pos };
  });
  // the two burning buildings under the rooftop fires
  const blockMat = new THREE.MeshBasicMaterial({ color: "#14141a" });
  for (const [x, h, z] of [[-22, 12, -24], [24, 10, -22]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(4, h, 4), blockMat);
    b.position.set(x, h / 2, z);
    group.add(b);
  }

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(84, 84, 14, 48, 1, true, Math.PI * 0.62, Math.PI * 0.76),
    new THREE.MeshBasicMaterial({ map: bandTexture(), color: "#ff6a1a", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, fog: false }),
  );
  band.position.y = 6;
  group.add(band);
  const bandMat = band.material as THREE.MeshBasicMaterial;

  const nEmber = 200;
  const emberPos = new Float32Array(nEmber * 3);
  const emberSeed = (i: number, t: number) => {
    const s = fireSites[i % 6];
    const life = (t * (0.08 + hash(i, 9) * 0.06) + hash(i, 8)) % 1;
    return [s.pos[0] + (hash(i, 6) - 0.5) * 6 + Math.sin(t * 0.5 + i) * life * 3, s.pos[1] + life * 26, s.pos[2] + (hash(i, 7) - 0.5) * 6];
  };
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({ map: softTexture("rgba(255,255,255,1)", "rgba(255,255,255,0)"), color: "#ffb35c", size: 0.55, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  group.add(new THREE.Points(emberGeo, emberMat));

  // --- smoke: soft columns that lean with the wind
  const smokeTex = softTexture("rgba(255,255,255,0.9)", "rgba(255,255,255,0)");
  const smokeMat = new THREE.SpriteMaterial({ map: smokeTex, color: "#2a2628", transparent: true, depthWrite: false, opacity: 0.6 });
  const smoke = fireSites.slice(0, 4).flatMap((s, c) =>
    [0, 1, 2].map((k) => {
      const sp = new THREE.Sprite(smokeMat);
      group.add(sp);
      return { sp, c, k, base: s.pos };
    }),
  );
  const placeSmoke = (t: number) =>
    smoke.forEach(({ sp, c, k, base }) => {
      const life = (t * 0.025 + k / 3 + hash(c, 3)) % 1;
      const h = 6 + life * 34;
      sp.position.set(base[0] + life * life * 14, base[1] + h, base[2] - life * 4);
      sp.scale.setScalar(7 + life * 20); // three big puffs a column: each sprite is a draw call on a phone
    });

  // --- events: soft flashes, tracer arcs, missile trails
  const flashTex = softTexture("rgba(255,240,210,1)", "rgba(255,120,40,0)");
  const flashes = [0, 1, 2, 3].map(() => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
    sp.scale.setScalar(18);
    group.add(sp);
    return sp;
  });
  const arcLine = (color: string, segments: number) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(segments * 3), 3));
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    group.add(line);
    return { line, geo, mat, segments };
  };
  const tracers = [0, 1, 2, 3, 4, 5].map(() => arcLine("#ffb35c", 24));
  const missile = arcLine("#e8e2da", 48);
  const events = scheduler(11, 3, [3, 12]);

  // --- searchlights: two slow beams over the city, night only
  const beamMat = new THREE.MeshBasicMaterial({ map: bandTexture(), color: "#cfdcff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const beams = [[-20, -40], [18, -44]].map(([x, z]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0, z);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(6, 0.3, 60, 24, 1, true), beamMat);
    cone.position.y = 30;
    // the texture is bright at the bottom (the lamp) and fades upward
    pivot.add(cone);
    group.add(pivot);
    return pivot;
  });

  // --- drones: three busy swarms with blinking lights
  const nDrone = 24;
  const drones = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.14, 0.6), new THREE.MeshBasicMaterial({ color: "#101014" }), nDrone);
  const blinks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 6, 4), new THREE.MeshBasicMaterial({ color: "#ff3b30", fog: false }), nDrone);
  group.add(drones, blinks);

  // --- clouds, their undersides lit orange by the fires
  const cloudTex = softTexture("rgba(255,255,255,0.85)", "rgba(255,255,255,0)");
  const cloudMat = new THREE.SpriteMaterial({ map: cloudTex, color: "#55505a", transparent: true, depthWrite: false, opacity: 0.55, fog: false });
  // six wide banks rather than ten: each sprite is a draw call on a phone
  const clouds = [0, 1, 2, 3, 4, 5].map((i) => {
    const sp = new THREE.Sprite(cloudMat);
    sp.scale.set(38 + hash(i, 1) * 24, 8 + hash(i, 2) * 5, 1);
    group.add(sp);
    return { sp, x0: -70 + hash(i, 3) * 140, y: 30 + hash(i, 4) * 12, z: -40 - hash(i, 5) * 30 };
  });

  group.traverse((o) => (o.raycast = () => {}));

  const level = { glow: 1, tracers: 1, flashes: 1, smoke: 0.4, search: 1 };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(1, 1, 1), p3 = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3(), tmp = new THREE.Vector3();

  const step = (t: number) => {
    mechs.forEach((k, i) => {
      const [x, , z] = mechPos(i, t);
      const sway = reduced ? 0 : Math.sin(t * 0.9 + k.phase);
      k.root.position.set(x, 0, z);
      k.root.rotation.y = Math.atan2(x, z) + Math.PI / 2 * k.dir;
      k.body.position.x = sway * 0.4;
      k.legs[0].rotation.x = sway * 0.25;
      k.legs[1].rotation.x = -sway * 0.25;
    });
    fires.forEach((f, i) => {
      const fl = reduced ? 1 : 0.85 + 0.15 * Math.sin(t * 7 + i * 1.7) * Math.sin(t * 3.1 + i);
      f.sp.scale.set(f.size * 0.55 * (2 - fl), f.size * fl, 1);
    });
    for (let i = 0; i < nEmber; i++) emberPos.set(emberSeed(i, reduced ? 0 : t), i * 3);
    emberGeo.attributes.position.needsUpdate = true;
    placeSmoke(reduced ? 0 : t);
    for (let i = 0; i < nDrone; i++) {
      const d = chaosDroneAt(i, reduced ? 0 : t);
      drones.setMatrixAt(i, m4.compose(p3.set(...d), q.identity(), s3.set(1, 1, 1)));
      const on = reduced || (t * 0.83 + hash(i, 1)) % 1 < 0.25 ? 1 : 0;
      blinks.setMatrixAt(i, m4.compose(p3.set(d[0], d[1] - 0.2, d[2]), q.identity(), s3.setScalar(on)));
    }
    drones.instanceMatrix.needsUpdate = blinks.instanceMatrix.needsUpdate = true;
    clouds.forEach((c) => c.sp.position.set(((c.x0 + t * 0.4 + 90) % 180) - 90, c.y, c.z));
    beams.forEach((bm, i) => {
      bm.rotation.z = Math.sin(t * 0.12 + i * 2) * 0.45;
      bm.rotation.x = Math.cos(t * 0.09 + i) * 0.25;
    });

    // events
    flashes.forEach((f) => ((f.material as THREE.SpriteMaterial).opacity = 0));
    tracers.forEach((tr) => (tr.mat.opacity = 0));
    missile.mat.opacity = 0;
    if (reduced) return;
    let nf = 0, nt = 0;
    for (const id of events(t)) {
      const e = events.event(id);
      const u = (t - e.start) / e.length;
      const env = Math.sin(Math.PI * u);
      const from = Math.floor(hash(id, 1) * 4), to = (from + 1 + Math.floor(hash(id, 2) * 3)) % 4;
      if (e.kind < 0.45 && nf < flashes.length) {
        const f = flashes[nf++];
        f.position.set(...mechPos(from, t)).setY(8 + hash(id, 3) * 10);
        (f.material as THREE.SpriteMaterial).opacity = env * 0.8 * level.flashes;
      } else if (e.kind < 0.92 && nt < tracers.length) {
        const tr = tracers[nt++];
        a.set(...mechPos(from, t)).setY(14);
        b.set(...mechPos(to, t)).setY(10);
        mid.addVectors(a, b).multiplyScalar(0.5).setY(26 + hash(id, 4) * 10);
        const pos = tr.geo.attributes.position as THREE.BufferAttribute;
        const head = Math.min(1, u * 1.6);
        for (let k = 0; k < tr.segments; k++) {
          const w = Math.max(0, head - 0.35) + (k / (tr.segments - 1)) * Math.min(head, 0.35);
          tmp.copy(a).multiplyScalar((1 - w) * (1 - w)).addScaledVector(mid, 2 * w * (1 - w)).addScaledVector(b, w * w);
          pos.setXYZ(k, tmp.x, tmp.y, tmp.z);
        }
        pos.needsUpdate = true;
        tr.mat.opacity = env * level.tracers;
      } else {
        // a missile trail curving slowly across the northern sky
        a.set(-60 + hash(id, 5) * 30, 8, -70);
        b.set(50 - hash(id, 6) * 30, 12, -60);
        mid.set(0, 48 + hash(id, 7) * 10, -55);
        const pos = missile.geo.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < missile.segments; k++) {
          const w = (k / (missile.segments - 1)) * u;
          tmp.copy(a).multiplyScalar((1 - w) * (1 - w)).addScaledVector(mid, 2 * w * (1 - w)).addScaledVector(b, w * w);
          pos.setXYZ(k, tmp.x, tmp.y, tmp.z);
        }
        pos.needsUpdate = true;
        missile.mat.opacity = env * 0.7 * level.tracers;
      }
    }
  };
  step(0);

  return {
    group,
    update(t) {
      step(t);
    },
    onPreset(pr) {
      // levels follow the evening: cityLights is 0 in the morning, 0.4 at golden hour, 1 at night
      const ev = pr.cityLights;
      level.glow = 0.3 + 0.7 * ev;
      level.tracers = level.flashes = 0.2 + 0.8 * ev;
      level.smoke = 0.8 - 0.4 * ev;
      level.search = Math.max(0, (ev - 0.2) / 0.8);
      silhouette.color.set(pr.skyHorizon).multiplyScalar(0.12);
      fires.forEach((f) => (f.mat.opacity = 0.55 + 0.45 * level.glow));
      bandMat.opacity = 0.25 * level.glow;
      emberMat.opacity = 0.4 + 0.6 * level.glow;
      smokeMat.opacity = 0.6 * level.smoke + 0.15;
      smokeMat.color.set(pr.stars > 0.5 ? "#2a2024" : "#4a4448");
      beamMat.opacity = 0.1 * level.search;
      beams.forEach((bm) => (bm.visible = level.search > 0.01));
      // cloud undersides: grey by day, lit orange by the fires at night
      cloudMat.color.set(pr.skyHorizon).lerp(new THREE.Color("#ff7a2a"), 0.15 + 0.35 * level.glow * ev).multiplyScalar(0.55 + 0.45 * pr.hemi);
    },
  };
}
