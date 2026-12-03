import * as THREE from "three";
import { surface } from "../assets";
import { gigs, photos } from "../../content";
import { palette } from "../../three/textures";
import { M, box, canvasTex, contactShadow, cyl, doorLeaf, framed, plant, plaque, rbox, shell, sign, table, windowUnit, type Lazy, type V3 } from "../kit";
import { EYE, ROOMS, UP } from "../plan";
import { dressOpenings, entry, hot, onWall, type Ctx, type Room } from "./shared";

// ---------------- hall ----------------
export function buildHall(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  const wallMat = surface("plaster-in", { color: "#e9e1d1", tile: 2, roughness: 0.95 });
  // an Indian hall: a pale marble floor
  g.add(shell({ ...ROOMS.hall, wall: wallMat, floor: surface("marble", { color: "#efe9df", tile: 1.6, roughness: 0.6 }), skirting: M.walnut(), doors: ROOMS.hall.openings }));
  dressOpenings(g, ROOMS.hall, { arches: true });
  // ceiling, with a skylight over the stairs
  const ceil = M.std("#d9d0bf");
  const cy = 6.25;
  const sky = { x0: 0.9, x1: 2.4, z0: -3.0, z1: 0.5 };
  box(sky.x0 + 2.5, 0.1, 8, ceil, [(-2.5 + sky.x0) / 2, cy, -1], g);
  box(2.5 - sky.x1, 0.1, 8, ceil, [(sky.x1 + 2.5) / 2, cy, -1], g);
  box(sky.x1 - sky.x0, 0.1, sky.z0 + 5, ceil, [(sky.x0 + sky.x1) / 2, cy, (-5 + sky.z0) / 2], g);
  box(sky.x1 - sky.x0, 0.1, 3 - sky.z1, ceil, [(sky.x0 + sky.x1) / 2, cy, (sky.z1 + 3) / 2], g);
  const skylight = windowUnit(sky.x1 - sky.x0, sky.z1 - sky.z0, M.walnut());
  skylight.remove(skylight.getObjectByName("sill")!);
  skylight.rotation.x = Math.PI / 2; // lying flat, looking down into the hall
  skylight.position.set((sky.x0 + sky.x1) / 2, cy + 0.05, sky.z0);
  g.add(skylight);

  // felt wainscot
  // (stops short of the doorway to the contact room)
  box(3.84, 1.0, 0.02, M.std(palette.felt, 0.9), [0.51, 0.5, -4.93], g);
  box(3.84, 0.03, 0.04, M.brass(), [0.51, 1.0, -4.92], g);

  // upper landing slab (with a hole for the stairs)
  const slab = M.std("#cfc6b5", 0.9);
  box(3.3, 0.2, 3.5, slab, [-0.85, UP - 0.1, -3.25], g);
  box(1.7, 0.2, 1.52, slab, [1.65, UP - 0.1, -4.24], g);
  box(3.3, 0.02, 3.5, M.walnut(), [-0.85, UP + 0.005, -3.25], g);
  box(1.7, 0.02, 1.52, M.walnut(), [1.65, UP + 0.005, -4.24], g);

  // stairs
  const stepMat = M.walnut();
  for (let i = 0; i < 16; i++) {
    const top = (i + 1) * 0.2;
    const z = 1.0 - (i + 0.5) * 0.28;
    box(1.5, top, 0.28, stepMat, [1.62, top / 2, z], g);
    box(1.52, 0.025, 0.3, M.std("#3a2a1f", 0.5), [1.62, top + 0.012, z + 0.005], g);
  }
  // railings: stairs edge, landing edge
  const rail = M.brass();
  for (let i = 0; i <= 16; i += 2) {
    const y = i * 0.2;
    const z = 1.0 - i * 0.28;
    cyl(0.012, 0.012, 0.95, rail, [0.88, y + 0.475, z], g, 8);
  }
  const len = Math.hypot(16 * 0.28, 16 * 0.2);
  const hr = cyl(0.02, 0.02, len, rail, [0.88, 1.6 + 0.95, 1.0 - 8 * 0.28], g, 10);
  hr.rotation.x = -Math.atan2(16 * 0.28, 16 * 0.2);
  // landing guard rails
  box(3.3, 0.04, 0.04, rail, [-0.85, UP + 0.95, -1.52], g);
  box(0.04, 0.04, 2.0, rail, [0.82, UP + 0.95, -2.5], g);
  for (let x = -2.4; x <= 0.8; x += 0.32) cyl(0.01, 0.01, 0.95, rail, [x, UP + 0.475, -1.52], g, 6);
  for (let z = -3.4; z <= -1.5; z += 0.32) cyl(0.01, 0.01, 0.95, rail, [0.82, UP + 0.475, z], g, 6);
  // invisible hit slab lying along the stairs (not a tall box, so it doesn't cover the photos on the wall)
  const stairHit = box(1.5, 0.6, 5.5, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }), [1.62, 1.85, -1.24], g);
  stairHit.rotation.x = Math.atan2(UP, 4.48);
  hot(ctx, stairHit, "Upstairs", "Reading nook, studio and the pit", { spot: "landing" });

  // name plaque and big portrait on the back wall, under the landing
  const portrait = framed("/me/portrait-arms-crossed.jpg", 2.1, 1.37, lazy, "brass");
  onWall(portrait, "n", -0.25, 1.95, -4.92);
  g.add(portrait);
  const name = plaque("Gagan Deep Singh", "Product engineer, indie hacker, meetup host", 1.3, 0.34);
  onWall(name, "n", -0.25, 0.98 + 0.25, -4.9);
  name.position.y = 0.82;
  name.position.z += 0.03;
  g.add(name);

  // salon wall up the stairs (east wall, inside face x = 2.43): group photos and solos, two rows following the slope
  // sized so framed photos (+0.09 border) leave a gap in 0.85 m columns, and the top row clears the 6.2 m ceiling
  const L: [number, number] = [0.7, 0.52];
  const P: [number, number] = [0.44, 0.58];
  // each photo opens the post it came from
  const li = (urn: string) => ({ href: `https://www.linkedin.com/feed/update/urn:li:${urn}/`, cta: "Open on LinkedIn" });
  const axwell = gigs.find((x) => x.img === "/music/gig-axwell-selfie.jpg")!;
  type Pic = [string, [number, number], string, { href: string; cta: string }];
  const salon: Pic[][] = [
    [["/me/meetup-selfie.jpg", L, "My mental health meetup", li("activity:7368167348442230785")], ["/me/selfie-rock-on.jpg", L, "“You will never become a software engineer”", li("ugcPost:7338557791860600832")]],
    [["/me/lollapalooza.jpg", L, "Five days of January", li("activity:7438602376690769920")], ["/me/meetup-cafe.jpg", L, "The book club", li("activity:7520205368854003712")]],
    [["/me/meetup-arch.jpg", L, "Not making friends at meetups", li("activity:7365778013008924672")], ["/me/pikachu.jpg", P, "The presence of absence", li("ugcPost:7318743022278438912")]],
    [["/me/airport-mumbai.jpg", L, "Starting something new", li("activity:7472251054038990849")], ["/me/meetup-kneel.jpg", L, "My first mental health meetup", li("activity:7353065479353065477")]],
    [["/me/friends-selfie.jpg", L, "GitTogether", li("ugcPost:7277677278136836097")], ["/me/peace.jpg", P, "Something I learned the hard way", li("activity:7265021879562756096")]],
    [["/me/devfest-grow.jpg", P, "DevFest Noida", li("ugcPost:7271230004066185218")], [axwell.img, P, axwell.title, { href: axwell.href, cta: "Watch on Instagram" }]],
  ];
  const rise = (z: number) => THREE.MathUtils.clamp((1 - z) * (0.2 / 0.28), 0, UP);
  salon.forEach((col, c) => {
    const z = 0.75 - c * 0.8;
    col.forEach(([url, [w, h], title, link], r) => {
      const f = framed(url, w, h, lazy, (c + r) % 2 ? "black" : "walnut");
      onWall(f, "e", z, 1.7 + r * 0.88 + rise(z), 2.43);
      g.add(f);
      hot(ctx, f, title, "A post of mine", link);
    });
  });
  // a big group photo high on the west wall, seen from the hall and the landing
  const bigGroup = framed("/me/meetup-table.jpg", 2.4, 1.35, lazy, "brass");
  onWall(bigGroup, "w", 1.3, 4.45, -2.43);
  g.add(bigGroup);
  hot(ctx, bigGroup, "Delhi Devs Rebooted, meetup #1", "A post of mine", { href: "https://www.linkedin.com/feed/update/urn:li:ugcPost:7354946301274304512/", cta: "Open on LinkedIn" });

  // door labels
  const lbl = (title: string, sub: string, pos: V3, ry: number) => {
    const p = plaque(title, sub, 0.7, 0.2);
    p.position.set(...pos);
    p.rotation.y = ry;
    g.add(p);
    return p;
  };
  hot(ctx, lbl("Living room", "Community and records", [-2.43, 2.98, 0.5], Math.PI / 2), "Living room", "Community and records", { spot: "living" });
  hot(ctx, lbl("Workroom", "Code and photography", [2.43, 2.88, 2.0], -Math.PI / 2), "Workroom", "Code and photography", { spot: "work" });
  hot(ctx, lbl("Studio", "Music", [-2.43, UP + 2.55, -3.2], Math.PI / 2), "Studio", "Music", { spot: "studio" });
  hot(ctx, lbl("The pit", "MoshGrid", [2.43, UP + 2.55, -4.25], -Math.PI / 2), "The pit", "MoshGrid", { spot: "mosh" });
  hot(ctx, lbl("Say hi", "Email, calls and DMs", [-1.95, 2.55, -4.93], 0), "Say hi", "Email, calls and DMs", { spot: "contact" });

  // front door, chandelier, console, plant, rug
  const front = doorLeaf(1.3, 2.5, "#3b2a1f");
  front.position.set(-0.65, 0, 2.97);
  g.add(front);
  // facade: dark wood cladding around the front door, a porch lamp, a house sign
  const clad = M.walnut();
  // either side of the door, cut around the two front windows (x 1.4..2.1, y 0.9..2.5)
  for (const sx of [-1, 1]) {
    box(0.75, 6.2, 0.04, clad, [sx * 1.025, 3.1, 3.02], g);
    box(0.4, 6.2, 0.04, clad, [sx * 2.3, 3.1, 3.02], g);
    box(0.7, 0.9, 0.04, clad, [sx * 1.75, 0.45, 3.02], g);
    box(0.7, 3.7, 0.04, clad, [sx * 1.75, 4.35, 3.02], g);
  }
  box(1.3, 3.7, 0.04, clad, [0, 4.35, 3.02], g);
  box(1.5, 0.08, 0.12, M.brass(), [0, 2.55, 3.06], g);
  const sign_ = plaque("Gagan Deep Singh", "Come on in", 0.9, 0.26);
  sign_.position.set(1.75, 2.8, 3.04);
  g.add(sign_);
  const porchLamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), M.glow("#ffd9a0"));
  porchLamp.position.set(-1.0, 2.2, 3.15);
  g.add(porchLamp);
  const chand = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.02, 8, 48), M.brass());
  ring.rotation.x = Math.PI / 2;
  chand.add(ring);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), M.glow("#ffd9a0"));
    b.position.set(Math.cos(a) * 0.55, -0.05, Math.sin(a) * 0.55);
    chand.add(b);
  }
  cyl(0.006, 0.006, 1.2, M.brass(), [0, 0.6, 0], chand, 6);
  chand.position.set(0, 5.0, 0.6);
  g.add(chand);
  // console on the west wall, between the living-room arch (casing ends z 1.79) and the front wall (z 3).
  // Built along local x, turned so local +x runs north along the wall and local +z faces into the hall.
  const console_ = new THREE.Group();
  console_.add(table(1.1, 0.35, 0.8, M.walnut()));
  console_.position.set(-2.42 + 0.175, 0, 2.37); // back against the skirting (wall face x -2.44)
  console_.rotation.y = Math.PI / 2;
  g.add(console_);
  contactShadow(0.5, 1.25, [-2.245, 0, 2.37], g);
  const top = 0.8;
  // a small plant at the north end
  const cp = plant(0.42);
  cp.position.set(0.44, top, -0.02);
  console_.add(cp);
  // a ceramic bowl, and the keys dropped beside it instead of in it
  const bowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: "#c9b79a", roughness: 0.5, side: THREE.DoubleSide }),
  );
  bowl.scale.set(1, 0.6, 1);
  bowl.position.set(0.14, top + 0.066, 0.02);
  console_.add(bowl);
  const keys = new THREE.Group();
  const kring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.003, 6, 16), M.brass());
  kring.rotation.x = Math.PI / 2;
  keys.add(kring);
  box(0.06, 0.004, 0.018, M.std("#b8bcc0", 0.3, 0.9), [0.045, 0, 0.006], keys).rotation.y = -0.3;
  box(0.05, 0.004, 0.016, M.brass(), [0.03, 0, -0.03], keys).rotation.y = 0.7;
  rbox(0.035, 0.01, 0.022, 0.004, M.std("#2a2a2a", 0.6), [-0.035, 0.002, 0.012], keys);
  keys.position.set(-0.02, top + 0.004, 0.09);
  keys.rotation.y = 0.5;
  keys.scale.setScalar(1.4);
  console_.add(keys);
  // (free spot at local x -0.16, world z ~2.53, for the hourglass: Task 12b)
  // table lamp at the south end: emissive shade, no light of its own
  const lampMat = new THREE.MeshStandardMaterial({ color: "#efe2c6", roughness: 0.9, side: THREE.DoubleSide, emissive: "#ffb35c", emissiveIntensity: 0.7 });
  cyl(0.065, 0.075, 0.025, M.brass(), [-0.4, top + 0.0125, 0], console_);
  cyl(0.01, 0.01, 0.3, M.brass(), [-0.4, top + 0.175, 0], console_, 8);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 0.17, 32, 1, true), lampMat);
  shade.position.set(-0.4, top + 0.38, 0);
  console_.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), M.glow("#ffe2b0"));
  bulb.position.set(-0.4, top + 0.33, 0);
  console_.add(bulb);
  // round brass-framed mirror above, at eye height (its etched line goes on in Task 12b)
  const mirror = new THREE.Group();
  const glassTex = canvasTex(256, 256, (c) => {
    // painted reflection (bare metal with nothing to reflect renders nearly black): wall-warm top, darker lower down
    const gr = c.createLinearGradient(0, 0, 256, 256);
    gr.addColorStop(0, "#d9d3c6");
    gr.addColorStop(0.55, "#9c958a");
    gr.addColorStop(1, "#5d544b");
    c.fillStyle = gr;
    c.fillRect(0, 0, 256, 256);
    const hl = c.createLinearGradient(40, 0, 140, 256);
    hl.addColorStop(0, "rgba(255,255,255,0)");
    hl.addColorStop(0.45, "rgba(255,255,255,0.28)");
    hl.addColorStop(0.6, "rgba(255,255,255,0)");
    c.fillStyle = hl;
    c.fillRect(0, 0, 256, 256);
  });
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.38, 48), new THREE.MeshStandardMaterial({ map: glassTex, roughness: 0.12, metalness: 0.35 }));
  glass.position.z = 0.012;
  mirror.add(glass);
  mirror.add(new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.022, 10, 64), M.brass()));
  onWall(mirror, "w", 2.37, 1.6, -2.43);
  g.add(mirror);

  // bench inside the front wall, east of the door, under the east front window. (The east wall has no room for
  // it: the workroom arch casing runs to z 2.89, 0.11 m from the corner.) Clear of the arch's walk strip (z <= 2.45).
  // Local -z is the front of the seat, facing north into the hall.
  const bench = new THREE.Group();
  const bw = M.walnut();
  rbox(1.0, 0.05, 0.4, 0.01, bw, [0, 0.425, 0], bench);
  box(0.04, 0.4, 0.36, bw, [-0.44, 0.2, 0], bench);
  box(0.04, 0.4, 0.36, bw, [0.44, 0.2, 0], bench);
  box(0.84, 0.03, 0.3, bw, [0, 0.12, 0], bench); // low shelf
  // tote bag slumped on the seat
  const tote = new THREE.Group();
  rbox(0.34, 0.3, 0.1, 0.03, M.std("#d8c9a8", 1), [0, 0.15, 0], tote);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 6, 20, Math.PI), M.std("#b9a682", 1));
  strap.position.set(0, 0.3, 0);
  tote.add(strap);
  tote.position.set(-0.18, 0.44, 0.08);
  tote.rotation.set(0.16, 0.25, 0);
  bench.add(tote);
  // shoes: one pair, one kicked askew
  const shoe = (x: number, z: number, ry: number) => {
    const s = new THREE.Group();
    rbox(0.1, 0.07, 0.26, 0.03, M.std("#3a4a5c", 0.9), [0, 0.05, 0], s);
    box(0.105, 0.018, 0.265, M.std("#efe9de", 0.8), [0, 0.009, 0], s);
    s.position.set(x, 0, z);
    s.rotation.y = ry;
    bench.add(s);
  };
  shoe(0.06, -0.24, 0.12);
  shoe(0.24, -0.3, -0.6);
  // closed umbrella leaning in the corner by the bench
  const umb = new THREE.Group();
  cyl(0.04, 0.008, 0.62, M.std("#20363a", 0.7), [0, 0.38, 0], umb, 12);
  cyl(0.006, 0.006, 0.12, M.std("#888888", 0.4, 0.8), [0, 0.03, 0], umb, 6);
  cyl(0.006, 0.006, 0.14, M.walnut(), [0, 0.75, 0], umb, 6);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 16, Math.PI), M.walnut());
  hook.position.set(0.035, 0.82, 0);
  hook.rotation.z = Math.PI;
  umb.add(hook);
  umb.position.set(0.66, 0, 0.08);
  umb.rotation.z = -0.12;
  bench.add(umb);
  bench.position.set(1.6, 0, 2.72); // back against the front wall (inner face z 2.94)
  g.add(bench);
  contactShadow(1.2, 0.55, [1.6, 0, 2.72], g);

  // porch: a stone path to the hedge gap, low path lights in a rhythm toward the door, planters and a doormat
  box(1.1, 0.01, 8.2, M.std("#6f675c", 1), [0, 0, 7.15], g);
  const postMat = M.std("#2b2724", 0.6, 0.4);
  const postGlow = M.glow("#ffd9a0");
  for (const [x, z] of [[-0.85, 4.3], [0.85, 5.5], [-0.85, 6.7], [0.85, 7.9]]) {
    cyl(0.03, 0.035, 0.34, postMat, [x, 0.17, z], g, 10);
    cyl(0.045, 0.045, 0.06, postGlow, [x, 0.37, z], g, 14);
    cyl(0.07, 0.07, 0.015, postMat, [x, 0.405, z], g, 14);
  }
  // two different planters either side of the door: a round pot with a leafy plant, a square box with a clipped ball
  const pl1 = plant(0.95);
  pl1.position.set(-1.05, 0, 3.35);
  g.add(pl1);
  box(0.42, 0.42, 0.42, M.std("#4a4038", 0.9), [1.05, 0.21, 3.35], g);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), M.std("#2f5a3a", 0.9));
  ball.position.set(1.05, 0.62, 3.35);
  g.add(ball);
  box(0.95, 0.016, 0.55, M.std("#7a5a3a", 1), [0, 0.012, 3.38], g);

  const p = plant(1.1);
  p.position.set(-1.9, 0, -1.3);
  g.add(p);
  contactShadow(0.6, 0.6, [-1.9, 0, -1.3], g);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.4), M.std("#5a2e22", 1));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-0.6, 0.006, 0.8);
  g.add(rug);

  // daylight patches: the two front windows (facing the calm side) and the skylight over the stairs
  for (const x of [-1.75, 1.75]) ctx.windows.push({ center: [x, 1.7, 3], width: 0.7, height: 1.6, normal: [0, 0, -1], floorY: 0 });
  ctx.windows.push({ center: [(sky.x0 + sky.x1) / 2, cy, (sky.z0 + sky.z1) / 2], width: sky.x1 - sky.x0, height: sky.z1 - sky.z0, normal: [0, -1, 0], floorY: 0 });

  return {
    id: "hall", name: "Hallway", floor: 0, group: g, lazy,
    lights: [
      { pos: [0, 4.8, 0.6], color: "#ffd2a0", intensity: 9, distance: 14 },
      { pos: [-0.9, 2.6, -3.6], color: "#ffe2b8", intensity: 3, distance: 5 },
    ],
    door: { inside: [0, EYE, 2.1], outside: entry, pivot: front, open: 1.6 },
  };
}
