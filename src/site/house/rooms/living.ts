import * as THREE from "three";
import { musicPlaying } from "@/lib/music";
import { model, surface } from "../assets";
import { makeCredenza, makeLamp, makeSpeaker, makeTurntable } from "../../three/objects";
import { palette } from "../../three/textures";
import { M, box, canvasTex, contactShadow, cyl, framed, plant, shell, type Lazy } from "../kit";
import { EYE, ROOMS } from "../plan";
import { hot, onWall, dressOpenings, type Ctx, type Room } from "./shared";

// ---------------- living room: community, in the delhidevs.com look ----------------
// Dark brown walls, orange accents, cream; the site's light theme in the morning.
const BG = "#1b110e";
const ORANGE = "#F2711A";
const CREAM = "#f7efe6";
const TICKER = "JOIN THE GROUP ■ MEETUPS IN DELHI NCR ■ SHIP PROJECTS ■ BORN IN DELHI ■ SHARE KNOWLEDGE ■ ";

/** A frame with a hard orange block 0.06 m right and down behind it, as on delhidevs.com. */
function blocked(f: THREE.Object3D, w: number, h: number) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.std(ORANGE, 0.85));
  b.position.set(0.06, -0.06, 0.004);
  g.add(b);
  f.position.z = 0.012;
  g.add(f);
  return g;
}

/** "Developers across / Delhi NCR, in person." with "in person." in orange Georgia italic, on a clear background. */
function ddSign(w: number, h: number) {
  const px = 1024;
  const ph = Math.round((px * h) / w);
  const c = document.createElement("canvas");
  c.width = px;
  c.height = ph;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  let ink = CREAM;
  const draw = () => {
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, px, ph);
    g.textBaseline = "alphabetic";
    g.fillStyle = ink;
    g.font = "800 104px 'Instrument Sans', sans-serif";
    g.fillText("Developers across", 0, ph * 0.42);
    const a = "Delhi NCR, ";
    g.fillText(a, 0, ph * 0.9);
    const x = g.measureText(a).width;
    g.fillStyle = ORANGE;
    g.font = "italic 400 112px Georgia, serif";
    g.fillText("in person.", x, ph * 0.9);
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw);
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.35, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  return {
    mesh,
    setInk: (next: string) => {
      if (next === ink) return;
      ink = next;
      draw();
    },
  };
}

/** The ticker: an orange band with the mono uppercase line, repeated along it. */
function ticker(w: number, h: number) {
  const ph = 128;
  const font = "700 70px 'Courier New', monospace";
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = font;
  const pw = Math.ceil(probe.measureText(TICKER).width);
  const tex = canvasTex(pw, ph, (g) => {
    g.fillStyle = ORANGE;
    g.fillRect(0, 0, pw, ph);
    g.fillStyle = BG;
    g.font = font;
    g.textBaseline = "middle";
    g.fillText(TICKER, 0, ph * 0.54);
  });
  tex.wrapS = THREE.RepeatWrapping;
  // keep the letters their natural shape: one text period is pw/ph times the band height
  tex.repeat.x = w / ((pw / ph) * h);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.3 });
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), tex };
}

/** Cream curtains, 2.6 m tall, gathered either side of a north window at x, on a brass rod. */
function curtains(x: number, width: number, g: THREE.Group) {
  const fab = M.std(CREAM, 1);
  const z = -4.72; // in front of the sill
  [-1, 1].forEach((side) => {
    const cx = x + side * (width / 2 + 0.11);
    [-0.08, -0.03, 0.03, 0.08].forEach((dx, i) => {
      const f = cyl(0.04, 0.05, 2.6, fab, [cx + dx, 1.42, z + (i % 2 ? 0.02 : -0.01)], g, 10);
      f.scale.set(1, 1, 0.7);
    });
    box(0.22, 0.03, 0.14, M.std("#d8c3a5", 0.9), [cx, 1.05, z], g); // tie-back
  });
  cyl(0.012, 0.012, width + 0.7, M.brass(), [x, 2.76, z], g, 10).rotation.z = Math.PI / 2;
  [-1, 1].forEach((s) => {
    cyl(0.025, 0.025, 0.03, M.brass(), [x + s * (width / 2 + 0.36), 2.76, z], g, 12).rotation.z = Math.PI / 2;
    box(0.02, 0.02, 0.22, M.brass(), [x + s * (width / 2 + 0.3), 2.76, -4.83], g);
  });
}

export function buildLiving(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  const wall = surface("plaster-in", { color: BG, tile: 2, roughness: 0.95 });
  // the walls glow a little with their own colour, so they read as #1b110e on screen and not as black
  wall.emissive.set(BG);
  const ceiling = surface("plaster-in", { color: "#160e0b", tile: 2, roughness: 0.95 });
  g.add(shell({ ...ROOMS.living, wall, ceiling, skirting: M.std(ORANGE, 0.6), doors: ROOMS.living.openings }));
  dressOpenings(g, ROOMS.living);

  // daylight patches through the windows
  ROOMS.living.openings.forEach((op) => {
    if (op.kind !== "window") return;
    const bottom = op.bottom ?? 0;
    const z = op.wall === "n" ? ROOMS.living.z0 + 0.03 : ROOMS.living.z1 - 0.03;
    ctx.windows.push({ center: [op.at, bottom + op.height / 2, z], width: op.width, height: op.height, normal: [0, 0, op.wall === "n" ? 1 : -1], floorY: 0 });
  });

  // flat brown shapes on the walls: two circles and a square
  const shapeA = M.std("#3a241c", 0.95);
  const shapeB = M.std("#2c1a14", 0.95);
  const circ = new THREE.Mesh(new THREE.CircleGeometry(0.7, 48), shapeA);
  onWall(circ, "w", -2.3, 1.55, -8.935);
  g.add(circ);
  const sq = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), shapeB);
  onWall(sq, "w", 0.85, 2.15, -8.935);
  g.add(sq);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), shapeA);
  onWall(dot, "e", -2.9, 1.75, -2.565);
  g.add(dot);

  // ---- the focal point: the big meetup photo between the north windows, credenza and turntable under it ----
  const BW = 2.5, BH = 1.44;
  const big = blocked(framed("/shots/dd-meetup-2.jpg", BW, BH, lazy, "canvas"), BW, BH);
  onWall(big, "n", -5.75, 1.95, -4.94);
  g.add(big);
  hot(ctx, big, "Delhi Devs meetups", "The community I run in Delhi NCR", { page: "/community" });
  // wall washer: a brass bar with a warm glow, and the wash it throws down the wall
  box(1.7, 0.035, 0.07, M.brass(), [-5.75, 2.86, -4.9], g);
  box(1.6, 0.008, 0.03, M.glow("#ffd9a8"), [-5.75, 2.84, -4.89], g);
  const washTex = canvasTex(64, 128, (x) => {
    const gr = x.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, "rgba(255,196,130,0.9)");
    gr.addColorStop(1, "rgba(255,196,130,0)");
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 128);
    // soft sides too, so the wash has no edges
    const side = x.createLinearGradient(0, 0, 64, 0);
    side.addColorStop(0, "rgba(0,0,0,0)");
    side.addColorStop(0.5, "rgba(0,0,0,1)");
    side.addColorStop(1, "rgba(0,0,0,0)");
    x.globalCompositeOperation = "destination-in";
    x.fillStyle = side;
    x.fillRect(0, 0, 64, 128);
  });
  const washMat = new THREE.MeshBasicMaterial({ map: washTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.3 });
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.9), washMat);
  wash.position.set(-5.75, 1.9, -4.925);
  wash.raycast = () => {};
  g.add(wash);

  const cred = makeCredenza(2.2);
  cred.position.set(-5.75, 0, -4.68);
  g.add(cred);
  contactShadow(2.5, 0.8, [-5.75, 0, -4.68], g);
  const tt = makeTurntable("Work");
  tt.group.position.set(-5.05, 0.72, -4.68);
  tt.group.scale.setScalar(1.3);
  g.add(tt.group);
  // the record player plays Gagan's own records: hold to play, hold again to pause
  hot(ctx, tt.group, "The record player", "Gagan's own records", { play: "" });
  // records leaning at the other end, low enough to keep the wall under the photo clear: his work so far
  const crate = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const c = [palette.brass, palette.paper, ORANGE, palette.felt, "#D9B98A", "#5A2E22"][i];
    const r = box(0.31, 0.31, 0.006, M.std(c, 0.7), [-6.45 + i * 0.012, 0.88, -4.86 + i * 0.016], crate);
    r.rotation.x = 0.14;
  }
  g.add(crate);
  hot(ctx, crate, "Work", "Every job so far, as a tracklist", { page: "/work" });
  // a small cream vase: the third thing on the credenza
  const vase = model("ceramic-vase", { height: 0.26 });
  vase.position.set(-5.85, 0.72, -4.75);
  g.add(vase);
  const woofers: THREE.Object3D[] = [];
  [-7.1, -4.4].forEach((x) => {
    const sp = makeSpeaker();
    sp.group.position.set(x, 0, -4.66);
    g.add(sp.group);
    woofers.push(...sp.woofers);
    contactShadow(0.5, 0.5, [x, 0, -4.66], g);
    hot(ctx, sp.group, "Play a beat", "Speakers", { beat: true });
  });

  // ---- windows: curtains, a plant by each, and one ordinary thing on each sill ----
  curtains(-8.1, 1.1, g);
  curtains(-3.4, 1.1, g);
  // west sill: a trailing plant spilling over the edge
  const leaf = M.std("#3f6b3c", 0.8);
  cyl(0.075, 0.06, 0.14, M.std("#b0623c", 0.85), [-8.35, 0.57, -4.87], g, 16);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), leaf);
    l.scale.set(1, 0.5, 0.8);
    l.position.set(-8.35 + Math.cos(a) * 0.07, 0.66 + (i % 2) * 0.03, -4.87 + Math.sin(a) * 0.05);
    g.add(l);
  }
  [[-8.42, 0.42], [-8.33, 0.28], [-8.25, 0.36]].forEach(([vx, bottom]) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(vx, 0.64, -4.84),
      new THREE.Vector3(vx, 0.56, -4.75),
      new THREE.Vector3(vx + 0.02, 0.48, -4.74),
      new THREE.Vector3(vx - 0.02, bottom, -4.73),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.006, 5), leaf));
    for (let k = 0; k < 5; k++) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), leaf);
      l.scale.set(1, 0.6, 0.4);
      l.position.copy(curve.getPoint(0.3 + k * 0.17)).add(new THREE.Vector3(k % 2 ? 0.015 : -0.015, 0, 0.005));
      g.add(l);
    }
  });
  // east sill: a stack of meetup name badges, the top one with its orange band, and a lanyard trailing off
  for (let i = 0; i < 5; i++) {
    const card = box(0.1, 0.005, 0.13, M.std(i % 2 ? "#efe4d6" : CREAM, 0.9), [-3.2 + Math.sin(i * 2.1) * 0.01, 0.503 + i * 0.006, -4.87], g);
    card.rotation.y = Math.sin(i * 1.7) * 0.25;
    if (i === 4) {
      box(0.1, 0.001, 0.03, M.std(ORANGE, 0.7), [0, 0.003, -0.045], card);
      box(0.06, 0.001, 0.012, M.std(BG, 0.7), [0, 0.003, 0], card);
    }
  }
  box(0.012, 0.006, 0.4, M.std("#2a2a2a", 0.7), [-3.33, 0.506, -4.86], g).rotation.y = 0.5;
  // floor plants by the windows, two different kinds
  const snake = new THREE.Group();
  cyl(0.16, 0.13, 0.36, M.std("#2b211c", 0.8), [0, 0.18, 0], snake, 20);
  const blade = M.std("#476b3a", 0.75);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const h = 0.55 + ((i * 7) % 5) * 0.09;
    const b = box(0.07, h, 0.012, blade, [Math.cos(a) * 0.06, 0.34 + h / 2, Math.sin(a) * 0.06], snake);
    b.rotation.set(Math.sin(a) * 0.12, a, Math.cos(a) * 0.12);
  }
  snake.position.set(-8.62, 0, -4.38);
  g.add(snake);
  contactShadow(0.5, 0.5, [-8.62, 0, -4.38], g);
  const pl = plant("urn", 1.35);
  pl.position.set(-2.9, 0, -4.4);
  g.add(pl);
  contactShadow(0.55, 0.55, [-2.9, 0, -4.4], g);

  // ---- seating: the sofa off the wall on a rug, facing the photo; two different armchairs angled in ----
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 2.5), M.std(ORANGE, 1));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-5.75, 0.006, -3.0);
  g.add(rug);
  const rugIn = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.2), M.std("#3a2018", 1));
  rugIn.rotation.x = -Math.PI / 2;
  rugIn.position.set(-5.75, 0.008, -3.0);
  g.add(rugIn);
  // a real sofa (Poly Haven sofa_02, 1.8 m as scanned) grown to the rug's 2.2 m
  const s = new THREE.Group();
  s.add(model("sofa", { height: 0.86 }));
  s.position.set(-5.75, 0, -2.3);
  s.rotation.y = Math.PI;
  g.add(s);
  contactShadow(2.8, 1.3, [-5.75, 0, -2.3], g);
  // a round wooden coffee table (Poly Haven coffee_table_round_01), cut down to 0.4 m tall and 1.06 m across
  const coffee = model("coffee-table", { height: 0.4 });
  coffee.position.set(-5.75, 0, -3.35);
  g.add(coffee);
  contactShadow(1.4, 0.85, [-5.75, 0, -3.35], g);
  // on the table, someone just left: a mug, a book face down, a brass bowl
  const mug = new THREE.Group();
  cyl(0.04, 0.036, 0.095, M.std(CREAM, 0.5), [0, 0.0475, 0], mug, 20);
  cyl(0.034, 0.034, 0.002, M.std("#3b2314", 0.3), [0, 0.088, 0], mug, 20);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 8, 16), M.std(CREAM, 0.5));
  handle.position.set(0.045, 0.05, 0);
  mug.add(handle);
  mug.position.set(-5.4, 0.4, -3.22);
  mug.rotation.y = 2.2;
  g.add(mug);
  const book = new THREE.Group();
  [-1, 1].forEach((side) => {
    const half = new THREE.Group();
    box(0.15, 0.01, 0.22, M.std("#c2492a", 0.8), [side * 0.075, 0, 0], half);
    box(0.14, 0.012, 0.21, M.std(palette.paper, 0.95), [side * 0.07, -0.011, 0], half);
    half.rotation.z = side * -0.16;
    book.add(half);
  });
  book.position.set(-6.0, 0.43, -3.4);
  book.rotation.y = 0.35;
  g.add(book);
  const bowl = model("bowl", { height: 0.06 });
  bowl.position.set(-6.15, 0.4, -3.22);
  g.add(bowl);

  // a mid-century lounge chair, and a deep armchair (Poly Haven mid_century_lounge_chair, modern_arm_chair_01)
  const chairW = new THREE.Group().add(model("lounge-chair", { height: 0.95 }));
  chairW.position.set(-7.42, 0, -3.3);
  chairW.rotation.y = THREE.MathUtils.degToRad(62);
  g.add(chairW);
  contactShadow(1.0, 1.0, [-7.42, 0, -3.3], g);
  const chairE = new THREE.Group().add(model("armchair", { height: 0.9 }));
  chairE.position.set(-4.08, 0, -3.3);
  chairE.rotation.y = THREE.MathUtils.degToRad(-62);
  g.add(chairE);
  contactShadow(1.0, 1.0, [-4.08, 0, -3.3], g);
  // a meetup lanyard thrown over the cream chair's arm
  const strap = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.27, 0.5, 0.1),
    new THREE.Vector3(-0.3, 0.62, 0.12),
    new THREE.Vector3(-0.36, 0.625, 0.14),
    new THREE.Vector3(-0.42, 0.6, 0.16),
    new THREE.Vector3(-0.43, 0.45, 0.18),
    new THREE.Vector3(-0.43, 0.32, 0.2),
  ]);
  chairW.add(new THREE.Mesh(new THREE.TubeGeometry(strap, 24, 0.008, 4), M.std(ORANGE, 0.7)));
  const badge = box(0.004, 0.11, 0.08, M.std(CREAM, 0.8), [-0.435, 0.27, 0.2], chairW);
  box(0.002, 0.025, 0.08, M.std(ORANGE, 0.7), [-0.003, 0.03, 0], badge);

  const lamp = makeLamp();
  lamp.group.position.set(-8.3, 0, -2.55); // behind the cream chair's shoulder
  lamp.light.visible = false;
  lamp.light.castShadow = false;
  g.add(lamp.group);
  contactShadow(0.45, 0.45, [-8.3, 0, -2.55], g);

  // ---- west wall: the Delhi Devs sign ----
  const dd = ddSign(2.5, 0.8);
  onWall(dd.mesh, "w", -1.0, 1.85, -8.93);
  g.add(dd.mesh);
  hot(ctx, dd.mesh, "Delhi Devs Rebooted", "Head of Community, May 2025 to now", { page: "/community" });

  // ---- south wall: the ticker above the window, and the meetup gallery ----
  const tk = ticker(6.38, 0.28);
  onWall(tk.mesh, "s", -5.75, 2.72, 2.935);
  g.add(tk.mesh);
  const gallery: [string, number, number][] = [
    ["/me/meetup-selfie.jpg", 1.1, 0.82],
    ["/me/meetup-arch.jpg", 1.05, 0.82],
    ["/me/meetup-kneel.jpg", 1.1, 0.82],
    ["/me/meetup-cafe.jpg", 0.9, 0.68],
    ["/me/meetup-table.jpg", 1.2, 0.68],
    ["/me/friends-selfie.jpg", 0.9, 0.68],
  ];
  // two blocks of three, two over one, either side of the front window (x -6.55..-4.95)
  const slots: [number, number][] = [[-8.05, 1.95], [-7.1, 1.95], [-7.575, 1.02], [-4.4, 1.95], [-3.45, 1.95], [-3.925, 1.02]];
  gallery.forEach(([url, w0, h0], i) => {
    const k = Math.min(1, 0.86 / w0, 0.78 / h0);
    const [x, y] = slots[i];
    const fw = w0 * k, fh = h0 * k;
    const f = blocked(framed(url, fw, fh, lazy, "black"), fw + 0.09, fh + 0.09);
    onWall(f, "s", x, y, 2.94);
    g.add(f);
    hot(ctx, f, "Meetups", "Photos from meetups I’ve hosted", { page: "/community" });
  });

  // ---- light themes: dark at golden hour and night, the site's cream theme in the morning ----
  const dark = { wall: new THREE.Color(BG), ceil: new THREE.Color("#160e0b"), a: new THREE.Color("#3a241c"), b: new THREE.Color("#2c1a14") };
  const light = { wall: new THREE.Color("#fbf5ef"), ceil: new THREE.Color("#f4ebe1"), shape: new THREE.Color("#f2e4d6") };
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  return {
    id: "living", name: "Living room", floor: 0, group: g, lazy,
    lights: [
      // a warm ceiling light over the middle (reaching the photo and the gallery), and the floor lamp's pool
      { pos: [-5.75, 2.25, -1.3], color: "#ffb37a", intensity: 20, distance: 12 },
      { pos: [-8.2, 1.55, -2.5], color: "#ffb866", intensity: 7, distance: 8 },
    ],
    door: { inside: [-3.3, EYE, 0.5], outside: [-1.7, EYE, 0.5] },
    update: (_t, dt, beat) => {
      // the record turns at 33 while there is music, and the arm swings in onto it; still and parked when quiet
      const on = beat > 0 || musicPlaying();
      tt.record.rotation.y -= dt * (on ? 3.5 : 0);
      tt.arm.rotation.y += ((on ? 0.36 : -0.55) - tt.arm.rotation.y) * Math.min(1, dt * 3);
      woofers.forEach((w, i) => w.scale.setScalar(1 + beat * (i % 2 ? 0.06 : 0.12)));
      if (!reduce) tk.tex.offset.x = (tk.tex.offset.x + dt * 0.012) % 1;
    },
    onPreset: (p) => {
      // morning has no city lights and golden hour 0.4, so blend the theme over that range
      const m = THREE.MathUtils.clamp(1 - p.cityLights / 0.4, 0, 1);
      wall.color.copy(dark.wall).lerp(light.wall, m);
      wall.emissive.copy(wall.color).multiplyScalar(1 - 0.85 * m);
      ceiling.color.copy(dark.ceil).lerp(light.ceil, m);
      shapeA.color.copy(dark.a).lerp(light.shape, m);
      shapeB.color.copy(dark.b).lerp(light.shape, m);
      dd.setInk(m > 0.5 ? BG : CREAM);
      washMat.opacity = 0.1 + 0.25 * p.lamps;
    },
  };
}
