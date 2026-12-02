import * as THREE from "three";
import { links } from "../../content";
import { M, box, canvasTex, contactShadow, cyl, neon, plant, rbox, shell, sign, type Lazy } from "../kit";
import { EYE, ROOMS } from "../plan";
import { hot, addDoor, dressOpenings, type Ctx, type Room, type Action } from "./shared";

// ---------------- contact: say hi ----------------
// The engawa: a glass room on the seam between the calm garden and the storm beyond it. Two chairs face the glass,
// the view is the art, plants inside the glass pull the garden in, and the lamps stay low so the outside light rules.

/** Pale stone tiles with soft grout, a little uneven in tone. */
function stoneFloor(w: number, d: number) {
  const tex = canvasTex(512, 512, (g) => {
    const tones = ["#d8d2c4", "#d3ccbd", "#dcd6c9", "#d6cfc0"];
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        g.fillStyle = tones[i * 2 + j];
        g.fillRect(i * 256, j * 256, 256, 256);
      }
    g.strokeStyle = "rgba(120,110,95,0.45)";
    g.lineWidth = 3;
    for (const v of [0, 256, 512]) {
      g.beginPath(); g.moveTo(v, 0); g.lineTo(v, 512); g.stroke();
      g.beginPath(); g.moveTo(0, v); g.lineTo(512, v); g.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(w / 1.2, d / 1.2);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
}

const leafMat = (c: string) => M.std(c, 0.8);

/** A tall fiddle-leaf fig: a thin trunk with big paddle leaves. */
function fiddleLeaf(h: number) {
  const g = new THREE.Group();
  cyl(0.2, 0.15, 0.4, M.std("#3b3a37", 0.7), [0, 0.2, 0], g);
  cyl(0.025, 0.035, h - 0.4, M.std("#5a4430", 0.9), [0, 0.4 + (h - 0.4) / 2, 0], g, 8);
  const leaf = leafMat("#2e5a34");
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const y = 0.9 + (i / 14) * (h - 0.9);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), leaf);
    l.scale.set(1, 1.5, 0.12);
    l.position.set(Math.cos(a) * 0.14, y, Math.sin(a) * 0.14);
    l.rotation.set(0.5, -a + Math.PI / 2, 0.3);
    g.add(l);
  }
  return g;
}

/** Snake plant: stiff upright blades in a low pot. */
function snakePlant(h: number) {
  const g = new THREE.Group();
  cyl(0.15, 0.13, 0.28, M.std("#b7a68c", 0.9), [0, 0.14, 0], g);
  const blade = leafMat("#3d6b3a");
  for (let i = 0; i < 9; i++) {
    const a = i * 2.1;
    const bh = h * (0.6 + ((i * 37) % 10) / 25);
    const b = box(0.06, bh, 0.012, blade, [Math.cos(a) * 0.07, 0.28 + bh / 2, Math.sin(a) * 0.07], g);
    b.rotation.set(Math.sin(a) * 0.12, a, Math.cos(a) * 0.12);
  }
  return g;
}

/** A fern: many thin fronds arching out of a pot. */
function fern(r: number, potColor = "#8c5a3c") {
  const g = new THREE.Group();
  cyl(0.14, 0.11, 0.24, M.std(potColor, 0.9), [0, 0.12, 0], g);
  const frond = leafMat("#4f7d3c");
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), frond);
    f.scale.set(0.32, 0.06, 1);
    f.position.set(Math.cos(a) * r * 0.6, 0.3 + (i % 2) * 0.05, Math.sin(a) * r * 0.6);
    f.rotation.set(-0.35, Math.PI / 2 - a, 0);
    g.add(f);
  }
  return g;
}

/** A pot hung from the ceiling on three cords, with trailing stems. */
function hangingPlant(top: number, drop: number) {
  const g = new THREE.Group();
  const y = top - drop;
  cyl(0.13, 0.09, 0.16, M.std("#e9e2d4", 0.9), [0, y, 0], g);
  const cord = M.std("#6b5a48", 0.9);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const c = cyl(0.004, 0.004, drop, cord, [Math.cos(a) * 0.06, y + drop / 2, Math.sin(a) * 0.06], g, 4);
    c.rotation.set(Math.sin(a) * 0.07, 0, -Math.cos(a) * 0.07);
  }
  const leaf = leafMat("#4a7f3f");
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const len = 0.35 + ((i * 3) % 5) * 0.09;
    for (let k = 0; k < 5; k++) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), leaf);
      l.scale.set(1, 0.6, 0.3);
      const t = k / 4;
      l.position.set(Math.cos(a) * (0.12 + t * 0.03), y + 0.06 - t * len, Math.sin(a) * (0.12 + t * 0.03));
      g.add(l);
    }
  }
  return g;
}

/** A low wooden lounge chair with a cream cushion and a blanket over one arm. Faces -z. */
function loungeChair() {
  const g = new THREE.Group();
  const wood = M.std("#8a6444", 0.6);
  [-0.26, 0.26].forEach((x) => {
    box(0.05, 0.05, 0.66, wood, [x, 0.48, 0], g); // arm
    box(0.05, 0.46, 0.05, wood, [x, 0.23, -0.28], g);
    box(0.05, 0.46, 0.05, wood, [x, 0.23, 0.28], g);
  });
  const cushion = M.std("#eee4d0", 0.95);
  rbox(0.48, 0.1, 0.56, 0.04, cushion, [0, 0.32, 0], g);
  const back = rbox(0.48, 0.5, 0.08, 0.04, cushion, [0, 0.6, 0.27], g);
  back.rotation.x = -0.25;
  // the blanket thrown over the arm: someone was just sitting here
  const wool = M.std("#7a4a3a", 0.95);
  box(0.16, 0.02, 0.5, wool, [0.27, 0.515, 0.02], g);
  box(0.012, 0.24, 0.44, wool, [0.35, 0.4, 0.02], g);
  return g;
}

/** A plain dark wooden side chair with a woven seat. Faces -z. */
function sideChair() {
  const g = new THREE.Group();
  const wood = M.std("#3a2c22", 0.55);
  [-0.2, 0.2].forEach((x) => [-0.19, 0.19].forEach((z) => box(0.035, 0.44, 0.035, wood, [x, 0.22, z], g)));
  box(0.44, 0.04, 0.42, M.std("#c2a26e", 0.95), [0, 0.46, 0], g);
  [-0.2, 0.2].forEach((x) => box(0.035, 0.42, 0.035, wood, [x, 0.69, 0.19], g));
  box(0.44, 0.09, 0.03, wood, [0, 0.86, 0.19], g);
  box(0.44, 0.05, 0.03, wood, [0, 0.66, 0.19], g);
  return g;
}

export function buildGarden(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  const R = ROOMS.contact;
  const W = R.x1 - R.x0;
  const D = R.z1 - R.z0;
  g.add(shell({ ...R, wall: M.std("#d6ccba", 0.95), floor: stoneFloor(W, D), ceiling: M.std("#c9b392", 0.9), skirting: M.std("#6b4e36", 0.7), doors: R.openings }));
  dressOpenings(g, R);

  // the roof: cedar battens under a pale ceiling, so the room reads as a roofed deck edge
  const cedar = M.std("#a37b55", 0.8);
  for (let x = R.x0 + 0.4; x < R.x1 - 0.2; x += 0.6) box(0.07, 0.08, D - 0.12, cedar, [x, R.h - 0.04, (R.z0 + R.z1) / 2], g);

  // slim black mullions: the north glass in three panes, the middle one framing the storm; one on each side wall
  const frame = M.std("#16191c", 0.5, 0.3);
  [-1.5, 1.5].forEach((x) => box(0.035, 2.4, 0.06, frame, [x, 1.5, R.z0 + 0.03], g));
  [R.x0 + 0.03, R.x1 - 0.03].forEach((x) => box(0.06, 2.4, 0.035, frame, [x, 1.5, -7], g));

  // daylight through all three glass walls (normals point into the room)
  ctx.windows.push(
    { center: [0, 1.5, R.z0], width: 4.9, height: 2.4, normal: [0, 0, 1], floorY: 0 },
    { center: [R.x1, 1.5, -7], width: 3.9, height: 2.4, normal: [-1, 0, 0], floorY: 0 },
    { center: [R.x0, 1.5, -7], width: 3.9, height: 2.4, normal: [1, 0, 0], floorY: 0 },
  );

  // a cedar ledge along the foot of the north glass, the inside edge of the deck. Its middle stays bare.
  box(W - 0.12, 0.3, 0.3, cedar, [0, 0.15, R.z0 + 0.21], g);

  const hi = neon("Say hi", "#ffc27a", 1.7, 0.5);
  // over the door wall, facing the garden, for when you turn to leave
  hi.position.set(0.5, 2.55, -5.08);
  hi.rotation.y = Math.PI;
  g.add(hi);

  // ---- the seat: two different chairs side by side facing the glass, a small round table between them ----
  const lounge = loungeChair();
  lounge.position.set(-1.98, 0, -8.25);
  lounge.rotation.y = -0.08;
  g.add(lounge);
  const side = sideChair();
  side.position.set(-0.86, 0, -8.2);
  side.rotation.y = 0.12;
  g.add(side);
  const tx = -1.42, tz = -8.25, ty = 0.58;
  cyl(0.25, 0.25, 0.035, M.walnut(), [tx, ty - 0.0175, tz], g, 32);
  cyl(0.025, 0.025, ty - 0.04, M.std("#2a2622", 0.5, 0.4), [tx, (ty - 0.04) / 2 + 0.02, tz], g, 12);
  cyl(0.16, 0.18, 0.02, M.std("#2a2622", 0.5, 0.4), [tx, 0.01, tz], g);
  contactShadow(1.9, 0.9, [tx, 0, tz + 0.05], g, 0.4);
  // on the table, in threes: the letter, its envelope, a cup of tea gone cold
  const letter = box(0.2, 0.004, 0.27, M.std("#f4efe6", 0.8), [tx - 0.04, ty + 0.002, tz + 0.05], g);
  letter.rotation.y = 0.35;
  hot(ctx, letter, "Write to me", links.emailLabel, { href: links.email, cta: "Email me" });
  const env = box(0.22, 0.006, 0.12, M.std("#c9a45c", 0.7), [tx + 0.06, ty + 0.003, tz - 0.13], g);
  env.rotation.y = -0.25;
  cyl(0.04, 0.032, 0.07, M.std("#e9e4da", 0.4), [tx + 0.15, ty + 0.035, tz + 0.13], g, 16);
  cyl(0.034, 0.034, 0.004, M.std("#7a4b22", 0.2), [tx + 0.15, ty + 0.068, tz + 0.13], g, 16);

  // a paper floor lantern by the lounge chair: the one lamp, kept low
  const paper = new THREE.MeshStandardMaterial({ color: "#f2e6cf", roughness: 0.9, emissive: "#ffc98a", emissiveIntensity: 0.6 });
  const lantern = new THREE.Group();
  box(0.26, 0.42, 0.26, paper, [0, 0.27, 0], lantern);
  const lwood = M.std("#3a2c22", 0.6);
  [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => box(0.02, 0.5, 0.02, lwood, [sx * 0.135, 0.25, sz * 0.135], lantern)));
  box(0.29, 0.02, 0.29, lwood, [0, 0.49, 0], lantern);
  lantern.position.set(-2.22, 0, -7.55);
  g.add(lantern);

  // ---- the cards: a low freestanding pinboard, under the line of the view, turned toward the tour stop.
  // Two columns, so it also fits a phone's narrow view. ----
  type Card = [string, string, string, string, Action];
  const cards: Card[] = [
    ["Email", links.emailLabel, "#efe8da", "#1a140e", { href: links.email, cta: "Email me" }],
    ["Book a call", "Pick a time on Calendly", "#c9a45c", "#1a140e", { href: links.calendly, cta: "Book a call" }],
    ["LinkedIn", "Posts and DMs", "#2f5f8a", "#f4efe6", { href: links.linkedin, cta: "Open LinkedIn" }],
    ["X", "@GaganGulyani", "#121212", "#f4efe6", { href: links.x, cta: "Open X" }],
    ["GitHub", "gagangulyani", "#2b2f36", "#f4efe6", { href: links.github, cta: "Open GitHub" }],
    ["Instagram", "@gagan_gulyani", "#8e2b5a", "#f4efe6", { href: links.instagram, cta: "Open Instagram" }],
  ];
  const cw = 0.4, chh = 0.26, gap = 0.045;
  const bw = 2 * cw + 3 * gap, bh = 3 * chh + 4 * gap;
  const board = new THREE.Group();
  const oak = M.std("#9c7a55", 0.7);
  const by = 0.4 + bh / 2; // middle of the board; its top stays under 1.4 m, below the storm on the horizon
  box(bw, bh, 0.03, M.std("#ece3d1", 0.95), [0, by, 0], board);
  box(bw + 0.08, 0.04, 0.05, oak, [0, by + bh / 2 + 0.02, 0], board);
  box(bw + 0.08, 0.04, 0.05, oak, [0, by - bh / 2 - 0.02, 0], board);
  const postH = by + bh / 2 + 0.04;
  [-1, 1].forEach((s) => {
    box(0.04, postH, 0.05, oak, [s * (bw / 2 + 0.02), postH / 2, 0], board);
    box(0.05, 0.03, 0.36, oak, [s * (bw / 2 + 0.02), 0.015, 0], board); // feet
  });
  cards.forEach(([title, sub, bg, fg, action], i) => {
    const c = i % 2;
    const r = Math.floor(i / 2);
    const card = sign(
      [
        { text: title, font: "400 150px Gloock, Georgia, serif", color: fg, y: 0.38 },
        { text: sub, font: "600 80px 'Instrument Sans', sans-serif", color: fg, y: 0.75 },
      ],
      cw, chh, bg,
    );
    card.position.set(-bw / 2 + gap + cw / 2 + c * (cw + gap), by + bh / 2 - gap - chh / 2 - r * (chh + gap), 0.02);
    card.rotation.z = [0.02, -0.015, 0.01, -0.02, 0.015, -0.01][i];
    // a brass pin, part of the card so a tap on it still counts
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), M.brass());
    pin.position.set(0, chh / 2 - 0.03, 0.008);
    card.add(pin);
    board.add(card);
    hot(ctx, card, title, sub, action);
  });
  const bx = 0.8, bz = -8.35;
  board.position.set(bx, 0, bz);
  board.rotation.y = Math.atan2(0 - bx, -5.6 - bz); // face the contact tour stop
  g.add(board);

  // ---- plants, inside the glass so the garden comes in: eight, each a different size ----
  const put = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    g.add(o);
  };
  put(fiddleLeaf(1.9), -2.12, 0, -6.55, 0.4);
  put(plant(1.15), 2.12, 0, -8.55, 1.1);
  put(snakePlant(0.75), 2.15, 0, -7.25);
  put(fern(0.38), 2.08, 0, -6.05, 0.5);
  put(hangingPlant(R.h, 0.85), -1.95, 0, -8.55);
  // on the ledge: a moss ball in a shallow bowl, and a small leafy plant
  cyl(0.14, 0.1, 0.07, M.std("#d9cfbd", 0.9), [-1.1, 0.335, -8.83], g, 20);
  const moss = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), new THREE.MeshStandardMaterial({ color: "#5a7d3a", roughness: 1, flatShading: true }));
  moss.position.set(-1.1, 0.44, -8.83);
  g.add(moss);
  put(plant(0.45), -0.62, 0.3, -8.83, 2.0);
  // a sprig in a bud vase on the table
  cyl(0.022, 0.03, 0.12, M.std("#5f7f8a", 0.3), [tx - 0.16, ty + 0.06, tz - 0.07], g, 12);
  const sprig = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), leafMat("#5c8a46"));
  sprig.scale.set(0.5, 1.4, 0.5);
  sprig.position.set(tx - 0.16, ty + 0.17, tz - 0.07);
  g.add(sprig);

  return {
    id: "contact", name: "Say hi", floor: 0, group: g, lazy,
    lights: [
      // both low and dim: one warm by the chairs, one soft fill at table height, so the daylight leads
      { pos: [-2.0, 0.55, -7.55], color: "#ffcf96", intensity: 3, distance: 4 },
      { pos: [0.5, 1.1, -7.3], color: "#ffe2c2", intensity: 3, distance: 6 },
    ],
    door: { inside: [-1.95, EYE, -5.8], outside: [-1.95, EYE, -4.2], pivot: addDoor(g, -1.95, -5, "n", "#c9a45c", 0, 0.9), open: 1.75 },
    onPreset(p) {
      paper.emissiveIntensity = 0.25 + 0.75 * p.lamps;
    },
  };
}
