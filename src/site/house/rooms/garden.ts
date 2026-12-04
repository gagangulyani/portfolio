import * as THREE from "three";
import { model, surface } from "../assets";
import { links } from "../../content";
import { M, box, canvasTex, contactShadow, cyl, neon, plant, shell, sign, type Lazy } from "../kit";
import { EYE, ROOMS } from "../plan";
import { hot, addDoor, dressOpenings, type Ctx, type Room, type Action } from "./shared";

// ---------------- contact: say hi ----------------
// The engawa: a glass room on the seam between the calm garden and the mountains beyond it. Two chairs face the glass,
// the view is the art, plants inside the glass pull the garden in, and the lamps stay low so the outside light rules.

const leafMat = (c: string) => M.std(c, 0.8);

/** A potted plant hung from the ceiling (`top`) on three cords, `drop` metres down. */
function hangingPlant(top: number, drop: number) {
  const g = new THREE.Group();
  const y = top - drop;
  // a real leafy plant in its pot (Poly Haven, CC0), hung on three cords
  const pl = plant("leafy", 0.42);
  pl.position.y = y - 0.12;
  g.add(pl);
  const cord = M.std("#6b5a48", 0.9);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const c = cyl(0.004, 0.004, drop, cord, [Math.cos(a) * 0.06, y + drop / 2, Math.sin(a) * 0.06], g, 4);
    c.rotation.set(Math.sin(a) * 0.07, 0, -Math.cos(a) * 0.07);
  }
  return g;
}


export function buildGarden(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  const R = ROOMS.contact;
  const W = R.x1 - R.x0;
  const D = R.z1 - R.z0;
  g.add(shell({ ...R, wall: surface("plaster-in", { color: "#d6ccba", tile: 2, roughness: 0.95 }), floor: surface("marble", { color: "#e3dccf", tile: 1.2, roughness: 0.7 }), ceiling: surface("plaster-in", { color: "#c9b392", tile: 2 }), skirting: M.std("#6b4e36", 0.7), doors: R.openings }));
  dressOpenings(g, R);

  // the roof: cedar battens under a pale ceiling, so the room reads as a roofed deck edge
  const cedar = M.std("#a37b55", 0.8);
  for (let x = R.x0 + 0.4; x < R.x1 - 0.2; x += 0.6) box(0.07, 0.08, D - 0.12, cedar, [x, R.h - 0.04, (R.z0 + R.z1) / 2], g);

  // slim black mullions, one on each side wall; the north glass's middle is the back door, its pane slid open
  // across the outside of the east pane, so the mountain still shows through the gap
  const frame = M.std("#16191c", 0.5, 0.3);
  const DW = 1.3, DH = 2.7;
  [-DW / 2, DW / 2].forEach((x) => box(0.05, DH, 0.07, frame, [x, DH / 2, R.z0 + 0.03], g));
  box(DW + 0.1, 0.05, 0.07, frame, [0, DH, R.z0 + 0.03], g);
  box(DW - 0.04, 0.02, 0.12, M.std("#3a2c22", 0.6), [0, 0.01, R.z0], g); // the threshold
  const slid = new THREE.Group();
  const paneGlass = new THREE.MeshStandardMaterial({ color: "#cfe0e4", roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.14, depthWrite: false });
  box(DW - 0.06, DH - 0.06, 0.01, paneGlass, [0, DH / 2, 0], slid);
  [-1, 1].forEach((sx) => box(0.04, DH, 0.04, frame, [sx * (DW / 2 - 0.02), DH / 2, 0], slid));
  [0.02, DH - 0.02].forEach((y) => box(DW, 0.04, 0.04, frame, [0, y, 0], slid));
  slid.position.set(DW, 0, R.z0 - 0.07);
  g.add(slid);
  [R.x0 + 0.03, R.x1 - 0.03].forEach((x) => box(0.06, 2.4, 0.035, frame, [x, 1.5, -7], g));

  // daylight through all three glass walls (normals point into the room)
  ctx.windows.push(
    { center: [0, 1.5, R.z0], width: 4.9, height: 2.4, normal: [0, 0, 1], floorY: 0 },
    { center: [R.x1, 1.5, -7], width: 3.9, height: 2.4, normal: [-1, 0, 0], floorY: 0 },
    { center: [R.x0, 1.5, -7], width: 3.9, height: 2.4, normal: [1, 0, 0], floorY: 0 },
  );

  // a cedar ledge along the foot of the north glass, the inside edge of the deck, either side of the back door
  const lw = (W - 0.12 - DW - 0.1) / 2;
  [-1, 1].forEach((sx) => box(lw, 0.3, 0.3, cedar, [sx * (DW / 2 + 0.05 + lw / 2), 0.15, R.z0 + 0.21], g));

  const hi = neon("Say hi", "#ffc27a", 1.7, 0.5);
  // over the door wall, facing the garden, for when you turn to leave
  hi.position.set(0.5, 2.55, -5.08);
  hi.rotation.y = Math.PI;
  g.add(hi);

  // ---- the seat: two different chairs side by side facing the glass, a small round table between them ----
  // a mid-century lounge chair and a deep armchair (Poly Haven), turned to face the glass
  const lounge = new THREE.Group().add(model("lounge-chair", { height: 0.85 }).rotateY(Math.PI));
  lounge.position.set(-1.98, 0, -8.25);
  lounge.rotation.y = -0.08;
  g.add(lounge);
  const side = new THREE.Group().add(model("armchair", { height: 0.82 }).rotateY(Math.PI));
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
  const by = 0.4 + bh / 2; // middle of the board; its top stays under 1.4 m, below the mountain on the horizon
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
  const bx = 1.15, bz = -8.3; // east of the back door
  board.position.set(bx, 0, bz);
  board.rotation.y = Math.atan2(0 - bx, -5.6 - bz); // face the contact tour stop
  g.add(board);

  // ---- plants, inside the glass so the garden comes in: eight, each a different size ----
  const put = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    g.add(o);
  };
  put(plant("urn", 1.8), -1.85, 0, -6.55, 0.4); // its leaves reach 0.53 m: clear of the west glass (x -2.5)
  put(plant("urn", 1.1), 2.12, 0, -8.55, 1.1);
  put(plant("leafy", 0.75), 2.15, 0, -7.25);
  put(plant("aloe", 0.3), 2.08, 0, -6.05, 0.5);
  put(hangingPlant(R.h, 0.85), -1.95, 0, -8.55);
  // on the ledge: a moss ball in a shallow bowl, and a small leafy plant
  cyl(0.14, 0.1, 0.07, M.std("#d9cfbd", 0.9), [-1.62, 0.335, -8.83], g, 20);
  const moss = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), new THREE.MeshStandardMaterial({ color: "#5a7d3a", roughness: 1 }));
  moss.position.set(-1.62, 0.44, -8.83);
  g.add(moss);
  put(plant("leafy", 0.42), -2.05, 0.3, -8.79, 2.0);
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
    door: { inside: [-1.95, EYE, -5.8], outside: [-1.95, EYE, -4.2], pivot: addDoor(g, -1.95, -5, "n", "#c9a45c", 0, 0.9), open: 1.75,
      // coming to the back door from the deck: the room shows, and its curtains drop, before you step in
      near: [[0, EYE, -9.9], [0, EYE, -11.6]] },
    onPreset(p) {
      paper.emissiveIntensity = 0.25 + 0.75 * p.lamps;
    },
  };
}
