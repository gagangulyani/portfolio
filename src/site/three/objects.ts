import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { palette, vinylTexture, walnutTexture } from "./textures";

// Procedural props for the listening room. Units are metres.

export const mats = {
  walnut: () => new THREE.MeshStandardMaterial({ map: walnutTexture(Math.random() * 10), roughness: 0.55, metalness: 0 }),
  brass: () => new THREE.MeshStandardMaterial({ color: palette.brass, roughness: 0.28, metalness: 1 }),
  felt: () => new THREE.MeshStandardMaterial({ color: palette.felt, roughness: 1 }),
  ink: () => new THREE.MeshStandardMaterial({ color: "#111", roughness: 0.4, metalness: 0.2 }),
  paper: () => new THREE.MeshStandardMaterial({ color: palette.paper, roughness: 0.9 }),
};

const shadow = <T extends THREE.Object3D>(o: T) => {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return o;
};

/** Turntable with a spinning record. Returns the group and the record to spin. */
export function makeTurntable(label = "Work") {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.08, 0.36, 4, 0.012), mats.walnut());
  plinth.position.y = 0.04;
  g.add(plinth);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.004, 0.34), mats.ink());
  top.position.y = 0.082;
  g.add(top);

  const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.016, 64), mats.brass());
  platter.position.set(-0.05, 0.092, 0);
  g.add(platter);

  const record = makeRecord(label, 0.145);
  record.position.set(-0.05, 0.102, 0);
  g.add(record);

  // tonearm
  const arm = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.05, 24), mats.brass());
  post.position.y = 0.025;
  arm.add(post);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.24, 12), mats.brass());
  tube.rotation.z = Math.PI / 2;
  tube.position.set(-0.12, 0.05, 0);
  arm.add(tube);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.018), mats.ink());
  head.position.set(-0.24, 0.046, 0);
  arm.add(head);
  const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 20), mats.ink());
  weight.rotation.z = Math.PI / 2;
  weight.position.set(0.03, 0.05, 0);
  arm.add(weight);
  arm.position.set(0.17, 0.084, -0.1);
  arm.rotation.y = -0.55;
  g.add(arm);

  // knobs
  [-0.17, -0.12].forEach((x) => {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.012, 20), mats.brass());
    k.position.set(x, 0.09, 0.15);
    g.add(k);
  });
  return { group: shadow(g), record, arm };
}

/** A single vinyl record lying flat (Y up). */
export function makeRecord(label: string, radius = 0.15, labelColor?: string) {
  const tex = vinylTexture(label, "Gagan Deep Singh", labelColor);
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, 0.003, 96),
    [
      new THREE.MeshStandardMaterial({ color: "#0c0b0a", roughness: 0.3 }),
      new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.25 }),
      new THREE.MeshStandardMaterial({ color: "#0c0b0a" }),
    ],
  );
  return disc;
}

/** Bookshelf speaker on a brass stand. Returns woofer meshes to pulse on the beat. */
export function makeSpeaker() {
  const g = new THREE.Group();
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 16), mats.brass());
  stand.position.y = 0.275;
  g.add(stand);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.02, 32), mats.brass());
  foot.position.y = 0.01;
  g.add(foot);
  const box = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.46, 0.28, 4, 0.015), mats.walnut());
  box.position.y = 0.55 + 0.23;
  g.add(box);
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.42), mats.felt());
  grille.position.set(0, 0.78, 0.141);
  g.add(grille);
  const woofers: THREE.Object3D[] = [];
  [
    [0.84, 0.085],
    [0.64, 0.05],
  ].forEach(([y, r]) => {
    const w = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 12, 48), mats.brass());
    w.add(ring);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(r * 0.95, 0.04, 48, 1, true),
      new THREE.MeshStandardMaterial({ color: "#1b1a18", roughness: 0.8, side: THREE.DoubleSide }),
    );
    cone.rotation.x = -Math.PI / 2;
    cone.position.z = -0.012;
    w.add(cone);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.28, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mats.ink());
    cap.rotation.x = Math.PI / 2;
    w.add(cap);
    w.position.set(0, y, 0.146);
    g.add(w);
    woofers.push(w);
  });
  return { group: shadow(g), woofers };
}

/** Credenza (sideboard) with brass legs. Top surface is at y = 0.72. */
export function makeCredenza(width = 2.4) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(width, 0.54, 0.5, 4, 0.02), mats.walnut());
  body.position.y = 0.18 + 0.27;
  g.add(body);
  // door seams and brass pulls
  for (let i = 1; i < 4; i++) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.48, 0.004), mats.ink());
    seam.position.set(-width / 2 + (width / 4) * i, 0.45, 0.251);
    g.add(seam);
  }
  for (let i = 0; i < 4; i++) {
    const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 12), mats.brass());
    pull.position.set(-width / 2 + (width / 4) * (i + 0.5) + (i % 2 ? -0.2 : 0.2), 0.45, 0.262);
    g.add(pull);
  }
  [
    [-width / 2 + 0.1, -0.18],
    [width / 2 - 0.1, -0.18],
    [-width / 2 + 0.1, 0.18],
    [width / 2 - 0.1, 0.18],
  ].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.18, 16), mats.brass());
    leg.position.set(x, 0.09, z);
    g.add(leg);
  });
  return shadow(g);
}

/** Brass floor lamp with a warm light inside the shade. */
export function makeLamp() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 40), mats.brass());
  base.position.y = 0.015;
  g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 16), mats.brass());
  pole.position.y = 0.75;
  g.add(pole);
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.24, 0.3, 48, 1, true),
    new THREE.MeshStandardMaterial({ color: "#E8D9B8", roughness: 0.9, side: THREE.DoubleSide, emissive: "#FFB35C", emissiveIntensity: 0.55 }),
  );
  shade.position.y = 1.55;
  g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), new THREE.MeshBasicMaterial({ color: "#FFE2B0" }));
  bulb.position.y = 1.48;
  g.add(bulb);
  const light = new THREE.PointLight("#FFB866", 3.2, 7, 1.6);
  light.position.y = 1.45;
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.bias = -0.002;
  g.add(light);
  return { group: g, light, shade };
}
