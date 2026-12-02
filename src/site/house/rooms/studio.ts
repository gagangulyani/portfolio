import * as THREE from "three";
import { gigs, releases, studioClips } from "../../content";
import { makeSpeaker } from "../../three/objects";
import { palette } from "../../three/textures";
import { M, chair, contactShadow, cyl, dawScreen, framed, neon, pianoKeys, plaque, rbox, shell, table, type Lazy } from "../kit";
import { EYE, ROOMS, UP } from "../plan";
import { hot, onWall, addDoorUp, dressOpenings, type Ctx, type Room } from "./shared";

// ---------------- studio: music ----------------
export function buildStudio(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  g.add(shell({ ...ROOMS.studio, wall: M.std("#121a17", 0.95), ceiling: M.std("#0e1311"), doors: ROOMS.studio.openings }));
  dressOpenings(g, ROOMS.studio, { frame: M.std("#0b0f0d", 0.6) });
  // acoustic panels on back + west walls
  const panelMat = M.std(palette.felt, 0.95);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) {
    if (r === 0 && c > 2 && c < 6) continue; // leave space behind the desk screen
    rbox(0.66, 0.66, 0.05, 0.02, panelMat, [-8.6 + c * 0.7, UP + 0.75 + r * 0.72 + (r ? 0.3 : 0), -4.93], g);
  }
  // desk, DAW screen, keys, monitors, interface, mic
  const desk = table(2.6, 0.85, 0.76, M.walnut());
  desk.position.set(-5.75, UP, -4.35);
  g.add(desk);
  contactShadow(3, 1.3, [-5.75, UP, -4.35], g);
  const daw = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshBasicMaterial({ map: dawScreen(), toneMapped: false }));
  rbox(1.14, 0.59, 0.03, 0.008, M.std("#141414", 0.4), [-5.75, UP + 1.38, -4.6], g);
  daw.position.set(-5.75, UP + 1.38, -4.584);
  g.add(daw);
  const keys = pianoKeys(4);
  keys.position.set(-5.75, UP + 0.76, -4.0);
  g.add(keys);
  hot(ctx, keys, "Studio", "Music I make", { page: "/studio" });
  hot(ctx, daw, "Studio", "Music I make", { page: "/studio" });
  const woofers: THREE.Object3D[] = [];
  [-7.0, -4.5].forEach((x) => {
    const sp = makeSpeaker();
    sp.group.scale.setScalar(0.62);
    sp.group.position.set(x, UP + 0.76 - 0.34, -4.45);
    sp.group.rotation.y = x < -5.75 ? 0.25 : -0.25;
    g.add(sp.group);
    woofers.push(...sp.woofers);
    hot(ctx, sp.group, "Play a beat", "Studio monitors", { beat: true });
  });
  rbox(0.26, 0.06, 0.16, 0.01, M.std("#b23a2e", 0.5), [-4.9, UP + 0.79, -4.2], g);
  for (let i = 0; i < 3; i++) cyl(0.012, 0.012, 0.015, M.brass(), [-4.98 + i * 0.07, UP + 0.825, -4.18], g, 12);
  const mic = new THREE.Group();
  cyl(0.008, 0.008, 0.6, M.std("#222", 0.3, 0.7), [0, 0.3, 0], mic, 8);
  const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.09, 6, 12), M.std("#2b2b2b", 0.3, 0.8));
  capsule.position.set(0, 0.65, 0.02);
  mic.add(capsule);
  mic.position.set(-6.9, UP + 0.76, -4.05);
  g.add(mic);
  const phones = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 8, 24, Math.PI), M.std("#1a1a1a", 0.4));
  phones.position.set(-4.6, UP + 0.82, -3.98);
  phones.rotation.x = -Math.PI / 2;
  g.add(phones);
  const ch = chair("#1F3B33");
  ch.position.set(-5.75, UP, -3.35);
  g.add(ch);
  contactShadow(0.7, 0.7, [-5.75, UP, -3.35], g);

  // west wall: every release as a record sleeve with the vinyl peeking out
  const sleeveMat = M.std("#0d0d0d", 0.35);
  releases.forEach((r, i) => {
    const row = i < 6 ? 0 : 1;
    const col = row ? i - 6 : i;
    const z = -3.2 + col * 0.66 + (row ? 0.33 : 0);
    const y = UP + (row ? 1.3 : 2.05);
    const sleeve = framed(r.cover, 0.52, 0.52, lazy, "canvas");
    const disc = cyl(0.24, 0.24, 0.01, sleeveMat, [0.15, 0.03, 0.01], sleeve, 48);
    disc.rotation.x = Math.PI / 2;
    onWall(sleeve, "w", z, y, -8.94);
    g.add(sleeve);
    hot(ctx, sleeve, r.title, `${r.kind}, ${r.year}`, { href: r.href, cta: "Listen on Spotify" });
  });
  const wrapped = framed("/me/spotify-wrapped.jpg", 0.95, 0.95, lazy, "brass");
  onWall(wrapped, "w", 1.85, UP + 1.65, -8.93);
  g.add(wrapped);
  hot(ctx, wrapped, "Spotify Wrapped", "1.26K listeners across 76 countries", { page: "/studio" });
  const artist = plaque("On Spotify", "Gagan Deep Singh", 0.75, 0.22);
  onWall(artist, "w", -1.55, UP + 0.72, -8.93);
  g.add(artist);

  // east wall: late-night production clips
  studioClips.forEach((c, i) => {
    const f = framed(c.img, 0.5, 0.89, lazy, "black");
    onWall(f, "e", -2.0 + i * 0.8, UP + 1.6, -2.57);
    g.add(f);
    hot(ctx, f, c.title, "From the studio", { href: c.href, cta: "Watch on Instagram" });
  });

  // south wall: front row at gigs
  gigs.forEach((c, i) => {
    const f = framed(c.img, 0.52, 0.92, lazy, i % 3 === 1 ? "brass" : "black");
    onWall(f, "s", -8.55 + i * 0.62, UP + 1.55 + (i % 2) * 0.08, 2.93);
    g.add(f);
    hot(ctx, f, c.title, "Front row", { href: c.href, cta: "Watch on Instagram" });
  });
  const front = neon("I go to every gig I can", "#ffcf8a", 3.0, 0.32);
  front.position.set(-5.75, UP + 2.55, 2.9);
  front.rotation.y = Math.PI;
  g.add(front);
  const onAir = neon("ON AIR", "#ff4d3d", 1.0, 0.3);
  onAir.position.set(-8.15, UP + 2.55, -4.9);
  g.add(onAir);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), M.std("#2B4A40", 1));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-5.75, UP + 0.006, -2.8);
  g.add(rug);

  return {
    id: "studio", name: "Studio", floor: 1, group: g, lazy,
    lights: [
      { pos: [-5.75, UP + 2.4, -3.0], color: "#ffcf9a", intensity: 6, distance: 7 },
      { pos: [-5.75, UP + 2.5, -4.6], color: "#ff4d3d", intensity: 1.5, distance: 3 },
      { pos: [-7.6, UP + 2.4, -0.6], color: "#ffdcb0", intensity: 10, distance: 7 },
      { pos: [-5.75, UP + 2.4, 1.8], color: "#ffd0a0", intensity: 9, distance: 6 },
      { pos: [-3.4, UP + 2.4, -0.4], color: "#ffe0bc", intensity: 7, distance: 5 },
    ],
    door: { inside: [-3.3, UP + EYE, -3.2], outside: [-1.7, UP + EYE, -3.2], pivot: addDoorUp(g, -2.5, -3.2, "w", "#2f6a52"), open: 1.75 },
    update: (_t, _dt, beat) => {
      woofers.forEach((w, i) => w.scale.setScalar(1 + beat * (i % 2 ? 0.06 : 0.12)));
    },
  };
}
