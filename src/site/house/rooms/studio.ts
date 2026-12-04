import * as THREE from "three";
import { surface } from "../assets";
import { gigs, releases, studioClips } from "../../content";
import { makeSpeaker } from "../../three/objects";
import { M, box, canvasTex, chair, contactShadow, cyl, dawScreen, framed, neon, pianoKeys, plaque, rbox, shell, table, type Lazy } from "../kit";
import { EYE, ROOMS, UP } from "../plan";
import { hot, onWall, addDoorUp, dressOpenings, type Ctx, type Room } from "./shared";

// ---------------- studio: music, 3 AM ----------------
// A dark, closed, treated room. The desk faces the north wall (the short wall, so the room is symmetric about the
// listening axis); the door is to the right of the seat, in view. The DAW screen and the speakers are the focal point.

const N = -4.94; // inner faces of the walls
const W = -8.94;
const E = -2.56;
const CX = -5.75; // the listening axis

/** Soft warm rectangle: the glow that leaks round the edge of a backlit panel. */
let haloTex: THREE.Texture | null = null;
function halo() {
  haloTex ??= canvasTex(128, 192, (g) => {
    g.filter = "blur(14px)";
    g.fillStyle = "#fff";
    g.fillRect(30, 30, 68, 132);
  });
  return haloTex;
}

/** A beam that fades upward, for the searchlight passing over the clerestory. */
function beamTex() {
  return canvasTex(64, 256, (g) => {
    const gr = g.createLinearGradient(0, 256, 0, 0);
    gr.addColorStop(0, "rgba(255,255,255,0.9)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.filter = "blur(6px)";
    g.fillRect(20, 0, 24, 256);
  });
}

/** The row of production clips on the east wall, along z: the first one's centre, the step, each photo's width. It
 * starts clear of the note beside the door (see DOOR_NOTE in citadel.ts). */
export const CLIP_ROW = { first: -1.65, step: 0.75, w: 0.5 };

export function buildStudio(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  g.add(shell({ ...ROOMS.studio, wall: surface("plaster-in", { color: "#0e1311", tile: 2, roughness: 0.95 }), ceiling: surface("plaster-in", { color: "#090c0b", tile: 2 }), doors: ROOMS.studio.openings }));
  dressOpenings(g, ROOMS.studio, { frame: M.std("#0b0f0d", 0.6) });

  // ---- acoustic treatment: 0.6 x 1.2 felt panels, backlit, at the first reflection points
  const felt = M.std("#1d2420", 1);
  const glowMat = new THREE.MeshBasicMaterial({
    map: halo(), color: "#ffa65a", transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const panel = (wall: "n" | "e" | "w", along: number, y: number) => {
    const p = new THREE.Group();
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.55), glowMat);
    glow.position.z = 0.004;
    glow.raycast = () => {};
    p.add(glow);
    rbox(0.6, 1.2, 0.05, 0.012, felt, [0, 0, 0.045], p);
    onWall(p, wall, along, y, wall === "n" ? N : wall === "w" ? W : E);
    g.add(p);
  };
  // front wall, behind the screen and the speakers, staggered (below the clerestory)
  panel("n", -7.75, UP + 1.35);
  panel("n", -6.45, UP + 1.55);
  panel("n", -5.05, UP + 1.45);
  panel("n", -3.75, UP + 1.3);
  // side walls: where the seat sees the speakers in a mirror, plus one further back on each
  panel("w", -4.45, UP + 1.25);
  panel("w", -3.85, UP + 1.6); // left plain for the chalk quote
  panel("w", 0.85, UP + 1.4);
  panel("e", -4.35, UP + 1.45);
  panel("e", 2.2, UP + 1.3);

  // ---- desk, DAW screen, keys
  const desk = table(1.3, 0.9, 0.76, M.walnut());
  desk.position.set(CX, UP, -4.4);
  g.add(desk);
  contactShadow(1.8, 1.2, [CX, UP, -4.4], g);
  const mon = new THREE.Group();
  rbox(0.98, 0.52, 0.03, 0.008, M.std("#0a0a0a", 0.4), [0, 0, 0], mon);
  const daw = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.47), new THREE.MeshBasicMaterial({ map: dawScreen(), toneMapped: false }));
  daw.position.z = 0.016;
  mon.add(daw);
  cyl(0.02, 0.02, 0.2, M.std("#111", 0.4, 0.6), [0, -0.33, -0.03], mon, 12);
  rbox(0.26, 0.015, 0.18, 0.005, M.std("#111", 0.4, 0.6), [0, -0.435, 0], mon);
  mon.position.set(CX, UP + 0.76 + 0.443, -4.62);
  g.add(mon);
  // the screen's light falling on the desk in front of it
  const spill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.5),
    new THREE.MeshBasicMaterial({ map: halo(), color: "#6c8cd5", transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(CX, UP + 0.762, -4.3);
  spill.raycast = () => {};
  g.add(spill);
  const keys = pianoKeys(3);
  keys.position.set(CX, UP + 0.76, -4.08);
  g.add(keys);
  hot(ctx, keys, "Studio", "Music I make", { page: "/studio" });
  hot(ctx, daw, "Studio", "Music I make", { page: "/studio" });

  // ---- speakers on stands: upper driver at ear height, an equilateral triangle with the seat, toed in at the ear
  const ear = { x: CX, z: -3.05 };
  const side = 1.7;
  const sz = ear.z - (side * Math.sqrt(3)) / 2;
  const woofers: THREE.Object3D[] = [];
  const standMat = M.std("#141414", 0.5, 0.5);
  [CX - side / 2, CX + side / 2].forEach((x) => {
    const sp = makeSpeaker();
    const s = 0.9;
    const base = UP + 1.2 - 0.84 * s;
    sp.group.scale.setScalar(s);
    sp.group.position.set(x, base, sz);
    sp.group.rotation.y = Math.atan2(ear.x - x, ear.z - sz);
    g.add(sp.group);
    woofers.push(...sp.woofers);
    cyl(0.035, 0.035, base - UP, standMat, [x, (UP + base) / 2, sz], g, 12);
    cyl(0.16, 0.17, 0.025, standMat, [x, UP + 0.0125, sz], g, 24);
    contactShadow(0.5, 0.5, [x, UP, sz], g);
    const led = cyl(0.006, 0.006, 0.004, M.glow("#ffb45a"), [0, 0.6, 0.142], sp.group, 8);
    led.rotation.x = Math.PI / 2;
    hot(ctx, sp.group, "Play a beat", "Studio monitors", { beat: true });
  });

  // ---- on the desk, in threes: interface, headphones, mug (and the ring it left)
  rbox(0.24, 0.06, 0.15, 0.01, M.std("#b23a2e", 0.5), [-5.3, UP + 0.79, -4.42], g);
  for (let i = 0; i < 3; i++) cyl(0.012, 0.012, 0.015, M.brass(), [-5.37 + i * 0.07, UP + 0.825, -4.36], g, 12);
  const phones = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 8, 24, Math.PI), M.std("#1a1a1a", 0.4));
  phones.position.set(-6.18, UP + 0.775, -4.3);
  phones.rotation.set(-Math.PI / 2, 0, 0.5);
  g.add(phones);
  const mug = new THREE.Group();
  cyl(0.04, 0.036, 0.1, M.std("#d9cbb2", 0.6), [0, 0.05, 0], mug, 20);
  cyl(0.034, 0.034, 0.002, M.std("#2a1a10", 0.3), [0, 0.092, 0], mug, 20);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 8, 16), M.std("#d9cbb2", 0.6));
  handle.position.set(0.045, 0.05, 0);
  mug.add(handle);
  mug.position.set(-5.22, UP + 0.76, -4.12);
  mug.rotation.y = -0.7;
  g.add(mug);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.03, 0.037, 32),
    new THREE.MeshBasicMaterial({ color: "#2a160c", transparent: true, opacity: 0.55, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(-5.36, UP + 0.761, -3.99);
  g.add(ring);

  // ---- the chair, pushed back a little, with a hoodie over it
  const ch = chair("#1F3B33");
  ch.position.set(CX + 0.55, UP, ear.z + 0.15); // rolled aside, as if just stood up; keeps the keys in view
  ch.rotation.y = 0.5;
  g.add(ch);
  const cloth = M.std("#3b3834", 1);
  rbox(0.5, 0.07, 0.14, 0.03, cloth, [0, 1.1, 0.25], ch); // folded over the top of the back
  rbox(0.46, 0.42, 0.04, 0.02, cloth, [0, 0.88, 0.3], ch); // hanging down behind
  const hood = rbox(0.26, 0.16, 0.12, 0.05, cloth, [-0.06, 0.98, 0.35], ch);
  hood.rotation.x = 0.3;
  const sleeve = rbox(0.09, 0.5, 0.08, 0.035, cloth, [0.27, 0.78, 0.22], ch);
  sleeve.rotation.z = 0.18;
  contactShadow(0.7, 0.7, [CX + 0.55, UP, ear.z + 0.15], g);

  // ---- vocal mic on a floor stand left of the desk; cables coiled by the right speaker
  const mic = new THREE.Group();
  cyl(0.14, 0.14, 0.02, standMat, [0, 0.01, 0], mic, 20);
  cyl(0.01, 0.01, 1.45, M.std("#222", 0.3, 0.7), [0, 0.73, 0], mic, 8);
  const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.09, 6, 12), M.std("#2b2b2b", 0.3, 0.8));
  capsule.position.set(0, 1.52, 0.02);
  mic.add(capsule);
  const pop = new THREE.Mesh(
    new THREE.CircleGeometry(0.07, 24),
    new THREE.MeshStandardMaterial({ color: "#111", transparent: true, opacity: 0.6, side: THREE.DoubleSide, forceSinglePass: true }),
  );
  pop.position.set(0, 1.52, 0.13);
  mic.add(pop);
  mic.position.set(-7.4, UP, -4.2);
  mic.rotation.y = 0.6;
  g.add(mic);
  const cable = M.std("#151515", 0.6);
  ([[0.16, -4.62, -3.95, 0.1], [0.12, -4.5, -4.05, -0.15], [0.09, -4.7, -4.12, 0.2]] as const).forEach(([r, x, z, tilt], i) => {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(r, 0.009, 6, 32), cable);
    coil.rotation.set(-Math.PI / 2 + tilt, 0, 0);
    coil.position.set(x, UP + 0.012 + i * 0.016, z);
    g.add(coil);
  });

  // ---- west wall: every release as a record sleeve with the vinyl peeking out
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
    // hold to play it in the house (a feature on someone else's record only links out)
    hot(ctx, sleeve, r.title, `${r.kind}, ${r.year}`, r.kind === "Feature" ? { href: r.href, cta: "Listen on Spotify" } : { play: r.title, href: r.href, cta: "Listen on Spotify" });
  });
  const wrapped = framed("/me/spotify-wrapped.jpg", 0.95, 0.95, lazy, "brass");
  onWall(wrapped, "w", 1.85, UP + 1.65, -8.93);
  g.add(wrapped);
  hot(ctx, wrapped, "Spotify Wrapped", "1.26K listeners across 76 countries", { page: "/studio" });
  const artist = plaque("On Spotify", "Gagan Deep Singh", 0.75, 0.22);
  onWall(artist, "w", -1.55, UP + 0.72, -8.93);
  g.add(artist);

  // ---- east wall: late-night production clips, under a picture light (the room's lamps don't reach this far)
  const wash = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.6),
    new THREE.MeshBasicMaterial({ map: halo(), color: "#ffb470", transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  onWall(wash, "e", CLIP_ROW.first + ((studioClips.length - 1) * CLIP_ROW.step) / 2, UP + 1.65, E - 0.004);
  wash.raycast = () => {};
  g.add(wash);
  const mid = CLIP_ROW.first + ((studioClips.length - 1) * CLIP_ROW.step) / 2;
  box(0.06, 0.025, 3.8, M.brass(), [E - 0.05, UP + 2.25, mid], g);
  box(0.006, 0.01, 3.7, M.glow("#ffd9a0"), [E - 0.06, UP + 2.232, mid], g);
  studioClips.forEach((c, i) => {
    const f = framed(c.img, CLIP_ROW.w, 0.89, lazy, "black");
    onWall(f, "e", CLIP_ROW.first + i * CLIP_ROW.step, UP + 1.6, -2.57);
    g.add(f);
    hot(ctx, f, c.title, "From the studio", { href: c.href, cta: "Watch on Instagram" });
  });

  // ---- south wall: front row at gigs
  gigs.forEach((c, i) => {
    const f = framed(c.img, 0.52, 0.92, lazy, i % 3 === 1 ? "brass" : "black");
    onWall(f, "s", -8.55 + i * 0.62, UP + 1.55 + (i % 2) * 0.08, 2.93);
    g.add(f);
    hot(ctx, f, c.title, "Front row", { href: c.href, cta: "Watch on Instagram" });
  });
  const front = neon("I go to every gig I can", "#ffcf8a", 3.0, 0.32);
  front.position.set(CX, UP + 2.55, 2.9);
  front.rotation.y = Math.PI;
  g.add(front);
  const onAir = neon("ON AIR", "#ff4d3d", 1.0, 0.3);
  onAir.position.set(-8.15, UP + 2.55, -4.9);
  g.add(onAir);

  // ---- the back of the room: a pendant over a pouf and a crate of records
  const pend = new THREE.Group();
  cyl(0.004, 0.004, 0.9, M.std("#111"), [0, 0.55, 0], pend, 6);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.2, 32, 1, true), M.std("#1a1a1a", 0.6, 0.3));
  shade.material.side = THREE.DoubleSide;
  pend.add(shade);
  cyl(0.17, 0.17, 0.005, M.glow("#ffc98a"), [0, -0.09, 0], pend, 32);
  pend.position.set(-7.5, UP + 2.2, 1.2);
  g.add(pend);
  cyl(0.3, 0.32, 0.38, M.std("#3a2a22", 0.95), [-7.55, UP + 0.19, 1.3], g, 28);
  contactShadow(0.9, 0.9, [-7.55, UP, 1.3], g);
  const crate = new THREE.Group();
  rbox(0.4, 0.3, 0.36, 0.01, M.walnut(), [0, 0.15, 0], crate);
  ["#c9a45c", "#2b4a40", "#8a3b2e"].forEach((c, i) => {
    const lp = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.31, 0.006), M.std(c, 0.7));
    lp.position.set(0, 0.3, -0.1 + i * 0.08);
    lp.rotation.x = -0.15 + i * 0.12;
    crate.add(lp);
  });
  crate.position.set(-6.75, UP, 2.2);
  crate.rotation.y = -0.4;
  g.add(crate);
  contactShadow(0.6, 0.6, [-6.75, UP, 2.2], g);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), M.std("#1c2e28", 1));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(CX, UP + 0.006, -2.6);
  g.add(rug);

  // ---- the clerestory: a slit of night sky, and a searchlight that sweeps past now and then
  ctx.windows.push({ center: [CX, UP + 2.45, N], width: 3.0, height: 0.5, normal: [0, 0, 1], floorY: UP });
  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTex(), color: "#dfe8ff", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3), beamMat);
  beam.geometry.translate(0, 1.5, 0);
  beam.position.set(CX, UP + 1.0, -5.4);
  beam.raycast = () => {};
  g.add(beam);
  let night = 1;

  return {
    id: "studio", name: "Studio", floor: 1, group: g, lazy,
    lights: [
      { pos: [CX, UP + 1.9, -3.6], color: "#ffaa66", intensity: 4.5, distance: 4.2 },
      { pos: [-7.3, UP + 1.9, 1.0], color: "#ffc48a", intensity: 8, distance: 6.5 },
    ],
    door: { inside: [-3.3, UP + EYE, -3.2], outside: [-1.7, UP + EYE, -3.2], pivot: addDoorUp(g, -2.5, -3.2, "w", "#2f6a52"), open: 1.75 },
    update: (t, _dt, beat) => {
      woofers.forEach((w, i) => w.scale.setScalar(1 + beat * (i % 2 ? 0.06 : 0.12)));
      // one slow pass every 23 s: the beam leans across the slit and is gone
      const ph = (t % 23) / 23;
      const k = Math.min(1, ph / 0.3);
      beam.rotation.z = 0.9 - k * 1.8;
      beamMat.opacity = (ph < 0.3 ? Math.sin(k * Math.PI) : 0) * 0.6 * night;
    },
    onPreset: (p) => {
      night = p.cityLights;
      glowMat.opacity = 0.2 + 0.45 * p.lamps;
    },
  };
}
