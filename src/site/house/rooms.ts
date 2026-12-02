import * as THREE from "three";
import { gigs, links, notes, photoSrc, photos, projects, releases, studioClips } from "../content";
import { makeCredenza, makeLamp, makeSpeaker, makeTurntable } from "../three/objects";
import { palette } from "../three/textures";
import {
  M, box, bookshelf, canvasTex, chair, contactShadow, corkboard, cyl, dawScreen, doorLeaf, framed, keyboard,
  monitor, neon, photoPlane, pianoKeys, plant, plaque, rbox, shell, sign, sofa, sticker, table, tripodCamera, type Lazy, type V3,
} from "./kit";

export type RoomId = "hall" | "living" | "work" | "landing" | "studio" | "mosh" | "contact";
export type Action = { page: string } | { spot: string } | { beat: true } | { href: string; cta: string };
export type Hot = { obj: THREE.Object3D; label: string; blurb: string; action: Action };
export type LightDef = { pos: V3; color: string; intensity: number; distance: number };
export type Room = {
  id: RoomId;
  name: string;
  floor: 0 | 1;
  group: THREE.Group;
  lazy: Lazy[];
  lights: LightDef[];
  door?: { inside: V3; outside: V3; pivot: THREE.Object3D; open: number };
  update?: (t: number, dt: number, beat: number) => void;
};
export type Spot = { id: string; room: RoomId; pos: V3; yaw: number; pitch: number; title: string; caption: string; page?: string; href?: string; cta?: string };

const EYE = 1.62;
const UP = 3.2; // upper floor level
const deg = THREE.MathUtils.degToRad;

/** Where you stand, in tour order. yaw 0 looks toward -z, positive turns left. */
export const spots: Spot[] = [
  { id: "hall", room: "hall", pos: [-0.3, EYE, 2.2], yaw: deg(4), pitch: deg(4), title: "Hallway", caption: "Come in. Rooms are behind the doors, and the stairs go up to the studio and the pit." },
  { id: "living", room: "living", pos: [-5.75, EYE, 1.7], yaw: 0, pitch: deg(2), title: "Living room", caption: "Where the community lives: Delhi Devs meetups and the book club.", page: "/community" },
  { id: "living-records", room: "living", pos: [-6.2, 1.55, -0.4], yaw: deg(90), pitch: deg(-9), title: "The record player", caption: "Every job so far, pressed on vinyl. Click the turntable for the full tracklist.", page: "/work" },
  { id: "living-wall", room: "living", pos: [-5.75, EYE, -1.6], yaw: deg(180), pitch: deg(3), title: "Meetup wall", caption: "Photos from meetups I’ve hosted across Delhi NCR.", page: "/community" },
  { id: "work", room: "work", pos: [5.4, 1.5, -2.1], yaw: 0, pitch: deg(-4), title: "Workroom", caption: "Where I build. The screens show MoshGrid, Delhi Devs and my GitHub projects.", page: "/projects" },
  { id: "work-photo", room: "work", pos: [3.4, EYE, -0.9], yaw: deg(-90), pitch: deg(2), title: "Photography corner", caption: "A wall of photos I’ve shot and put on Unsplash. Tap a print to open it there.", page: "/photos" },
  { id: "work-prints", room: "work", pos: [5.9, EYE, -1.0], yaw: deg(180), pitch: deg(1), title: "Big prints", caption: "My favourite shots, printed big: hibiscus from home and a village seen from the mountains. Tap one to open it on Unsplash.", page: "/photos" },
  { id: "landing", room: "landing", pos: [-0.85, UP + EYE, -2.0], yaw: deg(-6), pitch: deg(2), title: "Reading nook", caption: "Things I’ve written, pinned to the board. Click it to read them.", page: "/notes" },
  { id: "studio", room: "studio", pos: [-5.75, UP + 1.5, -2.2], yaw: 0, pitch: deg(-6), title: "Studio", caption: "Where I make music. Hit the speakers to play a beat.", page: "/studio" },
  { id: "studio-making", room: "studio", pos: [-4.9, UP + EYE, -0.4], yaw: deg(-90), pitch: deg(1), title: "3 AM sessions", caption: "Clips of whatever I’m cooking late at night: Phase Plant, Cube, DnB with Indian vocals. Tap one to watch it.", page: "/studio" },
  { id: "studio-wall", room: "studio", pos: [-6.0, UP + EYE, -0.5], yaw: deg(90), pitch: deg(2), title: "Releases", caption: "Four albums and six singles on Spotify since 2021. Tap a sleeve to listen.", page: "/studio" },
  { id: "studio-gigs", room: "studio", pos: [-5.75, UP + EYE, -1.4], yaw: deg(180), pitch: deg(1), title: "Front row", caption: "Lollapalooza, Linkin Park, Tiësto, Zedd, Armin, Flowdan. I go to every gig I can.", page: "/studio" },
  { id: "mosh", room: "mosh", pos: [3.5, UP + EYE, 2.0], yaw: deg(-38), pitch: deg(2), title: "The pit", caption: "MoshGrid: find your friends in the crowd, even when the network dies.", href: links.moshgrid, cta: "Open MoshGrid" },
  { id: "mosh-phones", room: "mosh", pos: [5.75, UP + 1.5, -0.6], yaw: 0, pitch: deg(4), title: "MoshGrid, up close", caption: "Real screens from the app: find a friend, chat with your crew, call for help.", href: links.moshgrid, cta: "Open MoshGrid" },
  { id: "contact", room: "contact", pos: [0, EYE, -5.3], yaw: 0, pitch: deg(2), title: "Say hi", caption: "Write to me about product, side projects, meetups, or which gig you’re going to next. Or book a call.", href: links.email, cta: "Email me" },
];

export const entry: V3 = [0, EYE, 7.2];
export const stairs: { bottom: V3; top: V3; landing: V3 } = {
  bottom: [1.62, EYE, 1.7],
  top: [1.62, UP + EYE, -3.7],
  landing: [0.4, UP + EYE, -4.1],
};

/** A live web page shown on a screen: House puts it in an iframe behind the canvas, seen through `hole`. */
export type LiveScreen = { url: string; hole: THREE.Mesh; w: number; h: number };
type Ctx = { hots: Hot[]; live?: LiveScreen };

function hot(ctx: Ctx, obj: THREE.Object3D, label: string, blurb: string, action: Action) {
  ctx.hots.push({ obj, label, blurb, action });
  return obj;
}

/** Face a wall-hung group into the room. */
function onWall(g: THREE.Object3D, wall: "n" | "s" | "e" | "w", along: number, y: number, plane: number) {
  const alongX = wall === "n" || wall === "s";
  g.position.set(alongX ? along : plane, y, alongX ? plane : along);
  g.rotation.y = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[wall];
  return g;
}

export function buildHouse(ctx: Ctx) {
  const rooms: Room[] = [hall(ctx), living(ctx), work(ctx), landing(ctx), studio(ctx), mosh(ctx), contact(ctx)];
  return rooms;
}

// ---------------- hall ----------------
function hall(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  const wallMat = M.std("#e9e1d1", 0.95);
  g.add(
    shell({
      x0: -2.5, x1: 2.5, z0: -5, z1: 3, y0: 0, h: 6.2, wall: wallMat, ceiling: M.std("#d9d0bf"), skirting: M.walnut(),
      doors: [
        { wall: "w", at: 0.5, width: 1.0, height: 2.25 },
        { wall: "w", at: -3.2, width: 1.0, height: 2.25, bottom: UP },
        { wall: "e", at: 2.0, width: 1.0, height: 2.25 },
        { wall: "e", at: -4.25, width: 1.0, height: 2.25, bottom: UP },
        { wall: "s", at: 0, width: 1.3, height: 2.5 },
        { wall: "n", at: -1.95, width: 0.9, height: 2.25 },
      ],
    }),
  );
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
    const z = 1.0 - c * 0.85;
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
  hot(ctx, lbl("Living room", "Community and records", [-2.43, 2.55, 0.5], Math.PI / 2), "Living room", "Community and records", { spot: "living" });
  hot(ctx, lbl("Workroom", "Code and photography", [2.43, 2.55, 2.0], -Math.PI / 2), "Workroom", "Code and photography", { spot: "work" });
  hot(ctx, lbl("Studio", "Music", [-2.43, UP + 2.55, -3.2], Math.PI / 2), "Studio", "Music", { spot: "studio" });
  hot(ctx, lbl("The pit", "MoshGrid", [2.43, UP + 2.55, -4.25], -Math.PI / 2), "The pit", "MoshGrid", { spot: "mosh" });
  hot(ctx, lbl("Say hi", "Email, calls and DMs", [-1.95, 2.55, -4.93], 0), "Say hi", "Email, calls and DMs", { spot: "contact" });

  // front door, chandelier, console, plant, rug
  const front = doorLeaf(1.3, 2.5, "#3b2a1f");
  front.position.set(-0.65, 0, 2.97);
  g.add(front);
  // facade: dark wood cladding around the front door, a porch lamp, a house sign
  const clad = M.walnut();
  box(1.85, 6.2, 0.04, clad, [-1.575, 3.1, 3.02], g);
  box(1.85, 6.2, 0.04, clad, [1.575, 3.1, 3.02], g);
  box(1.3, 3.7, 0.04, clad, [0, 4.35, 3.02], g);
  box(1.5, 0.08, 0.12, M.brass(), [0, 2.55, 3.06], g);
  const sign_ = plaque("Gagan Deep Singh", "Come on in", 0.9, 0.26);
  sign_.position.set(1.35, 1.6, 3.04);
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
  const console_ = table(1.3, 0.38, 0.82, M.walnut());
  console_.position.set(-1.9, 0, 1.6);
  console_.rotation.y = Math.PI / 2;
  g.add(console_);
  contactShadow(0.7, 1.5, [-1.9, 0, 1.6], g);
  const p = plant(1.1);
  p.position.set(-1.9, 0, -0.6);
  g.add(p);
  contactShadow(0.6, 0.6, [-1.9, 0, -0.6], g);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.4), M.std("#5a2e22", 1));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-0.6, 0.006, 0.8);
  g.add(rug);

  return {
    id: "hall", name: "Hallway", floor: 0, group: g, lazy,
    lights: [
      { pos: [0, 4.8, 0.6], color: "#ffd2a0", intensity: 9, distance: 14 },
      { pos: [-0.9, 2.6, -3.6], color: "#ffe2b8", intensity: 3, distance: 5 },
      { pos: [1.8, 3.0, -1.0], color: "#ffd9a8", intensity: 3, distance: 6 },
    ],
    door: { inside: [0, EYE, 2.1], outside: entry, pivot: front, open: 1.6 },
  };
}

// ---------------- living room: community (Delhi Devs colours) ----------------
function living(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  const brown = M.std("#2a1914", 0.95);
  g.add(shell({ x0: -9, x1: -2.5, z0: -5, z1: 3, y0: 0, h: 3.0, wall: brown, ceiling: M.std("#20130f"), skirting: M.std("#F26B2A", 0.6), doors: [{ wall: "e", at: 0.5, width: 1.0, height: 2.25 }] }));
  // orange stripe, a nod to delhidevs.com
  box(6.38, 0.06, 0.02, M.std("#F26B2A", 0.5), [-5.75, 2.55, -4.93], g);

  // the big one: meetup #2 group photo over the sofa
  const big = framed("/shots/dd-meetup-2.jpg", 2.7, 1.55, lazy, "canvas");
  onWall(big, "n", -5.75, 1.75, -4.94);
  g.add(big);
  hot(ctx, big, "Delhi Devs meetups", "The community I run in Delhi NCR", { page: "/community" });
  const s = sofa("#8a4a2c", 2.4);
  s.position.set(-5.75, 0, -4.35);
  g.add(s);
  contactShadow(2.8, 1.3, [-5.75, 0, -4.35], g);
  const coffee = table(1.1, 0.6, 0.4, M.walnut());
  coffee.position.set(-5.75, 0, -3.1);
  g.add(coffee);
  contactShadow(1.4, 0.9, [-5.75, 0, -3.1], g);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.6), M.std("#F26B2A", 1));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-5.75, 0.006, -3.2);
  g.add(rug);
  const rugIn = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.3), M.std("#3a2018", 1));
  rugIn.rotation.x = -Math.PI / 2;
  rugIn.position.set(-5.75, 0.008, -3.2);
  g.add(rugIn);

  // west wall: credenza, turntable (work), speakers, Delhi Devs sign
  const cred = makeCredenza(2.4);
  cred.rotation.y = Math.PI / 2;
  cred.position.set(-8.68, 0, -0.4);
  g.add(cred);
  contactShadow(0.9, 2.8, [-8.68, 0, -0.4], g);
  const tt = makeTurntable("Work");
  tt.group.position.set(-8.62, 0.72, -0.4);
  tt.group.rotation.y = Math.PI / 2;
  tt.group.scale.setScalar(1.3);
  g.add(tt.group);
  hot(ctx, tt.group, "Work", "Every job so far, as a tracklist", { page: "/work" });
  const woofers: THREE.Object3D[] = [];
  [-2.1, 1.3].forEach((z) => {
    const sp = makeSpeaker();
    sp.group.position.set(-8.55, 0, z);
    sp.group.rotation.y = Math.PI / 2;
    g.add(sp.group);
    woofers.push(...sp.woofers);
    contactShadow(0.5, 0.5, [-8.55, 0, z], g);
    hot(ctx, sp.group, "Play a beat", "Speakers", { beat: true });
  });
  const records: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const c = [palette.brass, palette.paper, "#F26B2A", palette.felt, "#D9B98A", "#5A2E22"][i];
    const r = box(0.006, 0.31, 0.31, M.std(c, 0.7), [-8.48 + i * 0.014, 0.88, 0.45 + i * 0.012], g);
    r.rotation.z = -0.12;
    records.push(r);
  }
  const dd = sign(
    [
      { text: "Developers across", font: "800 92px 'Instrument Sans', sans-serif", color: "#f9f2ec", y: 0.28 },
      { text: "Delhi NCR, in person.", font: "italic 400 92px Gloock, Georgia, serif", color: "#F26B2A", y: 0.62 },
    ],
    2.2, 0.7, "#1B110E",
  );
  onWall(dd, "w", -0.4, 1.95, -8.93);
  g.add(dd);
  hot(ctx, dd, "Delhi Devs Rebooted", "Head of Community, May 2025 to now", { page: "/community" });

  // front wall gallery (z = 3, faces -z)
  const gallery: [string, number, number, number, number][] = [
    ["/me/meetup-selfie.jpg", 1.1, 0.82, -7.6, 1.75],
    ["/me/meetup-arch.jpg", 1.05, 0.82, -6.3, 1.75],
    ["/me/meetup-kneel.jpg", 1.1, 0.82, -5.0, 1.75],
    ["/me/meetup-cafe.jpg", 0.9, 0.68, -3.8, 1.85],
    ["/shots/dd-meetup-1.jpg", 1.3, 0.73, -7.0, 0.82],
    ["/me/meetup-table.jpg", 1.2, 0.68, -5.4, 0.82],
    ["/me/friends-selfie.jpg", 0.9, 0.68, -3.95, 0.82],
  ];
  gallery.forEach(([url, w, h, x, y]) => {
    const f = framed(url, w, h, lazy, "black");
    onWall(f, "s", x, y + 0.2, 2.93);
    g.add(f);
    hot(ctx, f, "Meetups", "Photos from meetups I’ve hosted", { page: "/community" });
  });
  const lamp = makeLamp();
  lamp.group.position.set(-3.2, 0, -4.4);
  lamp.light.visible = false;
  lamp.light.castShadow = false;
  g.add(lamp.group);
  const pl = plant(1.3);
  pl.position.set(-8.4, 0, -4.4);
  g.add(pl);

  return {
    id: "living", name: "Living room", floor: 0, group: g, lazy,
    lights: [
      { pos: [-5.75, 2.6, -2.5], color: "#ffb37a", intensity: 12, distance: 10 },
      { pos: [-5.75, 2.5, 1.4], color: "#ffd2a8", intensity: 8, distance: 6 },
      { pos: [-3.2, 1.5, -4.4], color: "#ffb866", intensity: 4, distance: 5 },
      { pos: [-7.5, 2.4, 1.5], color: "#ffcf9a", intensity: 5, distance: 7 },
    ],
    door: { inside: [-3.3, EYE, 0.5], outside: [-1.7, EYE, 0.5], pivot: addDoor(g, -2.5, 0.5, "w", "#a4472a"), open: 1.75 },
    update: (_t, dt, beat) => {
      tt.record.rotation.y -= dt * (beat > 0 ? 3.5 : 1.2);
      woofers.forEach((w, i) => w.scale.setScalar(1 + beat * (i % 2 ? 0.06 : 0.12)));
    },
  };
}

let spillTex: THREE.CanvasTexture | null = null;
/** Warm light fading out across the floor from under a door. */
function spillTexture() {
  if (spillTex) return spillTex;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const x = c.getContext("2d")!;
  const gr = x.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, "rgba(255,190,110,0.9)");
  gr.addColorStop(1, "rgba(255,190,110,0)");
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  spillTex = new THREE.CanvasTexture(c);
  spillTex.colorSpace = THREE.SRGBColorSpace;
  return spillTex;
}

/**
 * Hang a painted door in a wall opening, hinged to swing into the side room. On the hall side it gets a walnut
 * frame and a strip of warm light under it, so a closed door still reads as a door and not a dark hole.
 */
function addDoor(g: THREE.Group, x: number, z: number, side: "w" | "e" | "n", paint: string, y = 0, W = 1.0) {
  const H = 2.25;
  // the side room is hidden while its door is shut, so the doorway is flagged to live with the hall instead
  const dw = new THREE.Group();
  dw.userData.doorway = true;
  g.add(dw);
  const leaf = doorLeaf(W, H, undefined, paint);
  const frame = M.walnut();
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.04, 0.55),
    new THREE.MeshBasicMaterial({ map: spillTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5, toneMapped: false }),
  );
  if (side === "n") {
    // wall along x at z, room beyond toward -z, hall toward +z; (x, z) is the middle of the opening
    leaf.position.set(x - W / 2, y, z - 0.03);
    const fz = z + 0.075;
    box(0.09, H + 0.09, 0.03, frame, [x - W / 2 - 0.045, y + (H + 0.09) / 2, fz], dw);
    box(0.09, H + 0.09, 0.03, frame, [x + W / 2 + 0.045, y + (H + 0.09) / 2, fz], dw);
    box(W + 0.18, 0.09, 0.03, frame, [x, y + H + 0.045, fz], dw);
    box(W - 0.06, 0.014, 0.04, M.glow("#ffc27a"), [x, y + 0.007, z + 0.01], dw);
    pool.rotation.set(-Math.PI / 2, 0, 0); // bright edge at the door
    pool.position.set(x, y + 0.004, z + 0.08 + 0.275);
  } else {
    // opening spans z-W/2..z+W/2 on the wall at x
    leaf.position.set(x + (side === "w" ? -0.03 : 0.03), y, z + (side === "w" ? W / 2 : -W / 2));
    leaf.rotation.y = side === "w" ? Math.PI / 2 : -Math.PI / 2;
    const out = side === "w" ? 1 : -1; // towards the hall
    const fx = x + out * 0.075;
    box(0.03, H + 0.09, 0.09, frame, [fx, y + (H + 0.09) / 2, z - W / 2 - 0.045], dw);
    box(0.03, H + 0.09, 0.09, frame, [fx, y + (H + 0.09) / 2, z + W / 2 + 0.045], dw);
    box(0.03, 0.09, W + 0.18, frame, [fx, y + H + 0.045, z], dw);
    // light from the room beyond: a bright gap at the threshold and a soft pool on the hall floor
    box(0.04, 0.014, W - 0.06, M.glow("#ffc27a"), [x + out * 0.01, y + 0.007, z], dw);
    pool.rotation.set(-Math.PI / 2, 0, out > 0 ? Math.PI / 2 : -Math.PI / 2); // bright edge at the door
    pool.position.set(x + out * (0.08 + 0.275), y + 0.004, z);
  }
  dw.add(leaf);
  dw.add(pool);
  return leaf;
}

// ---------------- workroom: code + photography ----------------
function work(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  const slate = M.std("#232a31", 0.95);
  g.add(shell({ x0: 2.5, x1: 9, z0: -5, z1: 3, y0: 0, h: 3.0, wall: slate, ceiling: M.std("#1b2026"), skirting: M.walnut(), doors: [{ wall: "w", at: 2.0, width: 1.0, height: 2.25 }] }));

  // pegboard of projects on the back wall
  const pegTex = canvasTex(1024, 512, (c) => {
    c.fillStyle = "#c7b08a";
    c.fillRect(0, 0, 1024, 512);
    c.fillStyle = "rgba(60,40,20,0.55)";
    for (let x = 16; x < 1024; x += 32) for (let y = 16; y < 512; y += 32) {
      c.beginPath();
      c.arc(x, y, 4, 0, Math.PI * 2);
      c.fill();
    }
  });
  const peg = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.0), new THREE.MeshStandardMaterial({ map: pegTex, roughness: 0.9 }));
  peg.position.set(5.75, 1.95, -4.93);
  g.add(peg);
  const cards: [string, number, number, number, number][] = [
    ["Deslop My Feed", 1.0, 0.5, 4.2, 2.45],
    ["Job Search Skill", 1.0, 0.5, 5.35, 2.5],
    ["Rental Search", 1.0, 0.5, 6.5, 2.45],
    ["COVID Text Extractor", 0.8, 0.4, 7.55, 2.3],
    ["Psych-Up", 0.72, 0.36, 3.95, 1.75],
  ];
  cards.forEach(([title, w, h, x, y]) => {
    const pr = projects.find((q) => q.title === title)!;
    const f = framed(pr.img!, w, h, lazy, "black");
    f.position.set(x, y, -4.92);
    g.add(f);
    hot(ctx, f, pr.title, pr.kind, pr.live ? { href: pr.live, cta: "Open it" } : { href: pr.href, cta: "Source on GitHub" });
  });

  // desk with screens
  const desk = table(2.4, 0.8, 0.75, M.walnut(), M.std("#1a1a1a", 0.4, 0.6));
  desk.position.set(5.75, 0, -4.35);
  g.add(desk);
  contactShadow(2.8, 1.2, [5.75, 0, -4.35], g);
  const wide = monitor("/shots/site-moshgrid.jpg", 1.05, 0.55, lazy);
  wide.position.set(5.6, 0.75 + 0.22 + 0.28, -4.5);
  g.add(wide);
  // the live moshgrid.vercel.app shows through this: it writes transparent pixels over the screenshot
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.55), new THREE.MeshBasicMaterial({ color: 0, opacity: 0, blending: THREE.NoBlending }));
  hole.position.z = 0.017;
  hole.visible = false;
  wide.add(hole);
  ctx.live = { url: links.moshgrid, hole, w: 1.05, h: 0.55 };
  hot(ctx, wide, "MoshGrid", "The app I’m building", { href: links.moshgrid, cta: "Open MoshGrid" });
  const side = monitor("/shots/gh-deslopmyfeed.jpg", 0.56, 0.28, lazy);
  side.position.set(6.7, 0.75 + 0.22 + 0.14, -4.4);
  side.rotation.y = -0.45;
  g.add(side);
  hot(ctx, side, "Deslop My Feed", "Chrome extension", { href: "https://github.com/gagangulyani/deslopmyfeed", cta: "Source on GitHub" });
  // laptop showing delhidevs.com
  const lap = new THREE.Group();
  rbox(0.42, 0.015, 0.28, 0.006, M.std("#8a8d91", 0.3, 0.8), [0, 0.008, 0], lap);
  const lid = new THREE.Group();
  rbox(0.42, 0.28, 0.01, 0.006, M.std("#8a8d91", 0.3, 0.8), [0, 0.14, 0], lid);
  const sc = photoPlane("/shots/site-delhidevs.jpg", 0.39, 0.25, lazy, { emissive: true });
  sc.position.set(0, 0.14, 0.006);
  lid.add(sc);
  lid.position.set(0, 0.015, -0.14);
  lid.rotation.x = -0.25;
  lap.add(lid);
  lap.position.set(4.55, 0.75, -4.3);
  lap.rotation.y = 0.35;
  g.add(lap);
  hot(ctx, lap, "Delhi Devs Rebooted", "The community site", { page: "/community" });
  const kb = keyboard();
  kb.position.set(5.6, 0.75, -4.0);
  g.add(kb);
  cyl(0.04, 0.035, 0.1, M.std("#e9e1d1", 0.6), [6.3, 0.8, -4.0], g);
  const ch = chair("#2c3e50");
  ch.position.set(5.6, 0, -3.3);
  ch.rotation.y = 0.2;
  g.add(ch);
  contactShadow(0.7, 0.7, [5.6, 0, -3.3], g);
  // desk-at-night photo of me, and DevFest
  const meDesk = framed("/me/desk-bugs.jpg", 0.75, 0.64, lazy, "walnut");
  onWall(meDesk, "w", -1.6, 1.75, 2.57);
  g.add(meDesk);
  const devfest = framed("/me/devfest-grow.jpg", 0.5, 0.67, lazy, "walnut");
  onWall(devfest, "w", -0.55, 1.75, 2.57);
  g.add(devfest);

  // photography corner. South wall: three big gallery canvases. East wall: two rows of prints, plus stickers.
  const unsplash = (p: (typeof photos)[number]) => ({ href: `https://unsplash.com/photos/${p.page}`, cta: "View on Unsplash" });
  const byId = (id: string) => photos.find((p) => p.id === id)!;
  const big: [string, number, number, number][] = [
    // photo, width, height, x along the south wall
    ["photo-1603211077322-4cb94866394d", 0.96, 1.28, 3.6],
    ["photo-1638714210581-4a8a896b060a", 2.3, 1.73, 5.9],
    ["photo-1601378638511-d946021b9920", 0.96, 1.28, 8.2],
  ];
  big.forEach(([id, w, h, x]) => {
    const p = byId(id);
    const f = framed(photoSrc(p.id, 1600), w, h, lazy, "canvas");
    onWall(f, "s", x, 1.78, 2.93);
    g.add(f);
    hot(ctx, f, p.alt, "Shot by me, on Unsplash", unsplash(p));
    // brass picture light above each canvas
    const top = 1.78 + h / 2 + 0.1;
    box(w * 0.45, 0.035, 0.05, M.brass(), [x, top, 2.86], g);
    box(w * 0.42, 0.008, 0.03, M.glow("#ffd9a0"), [x, top - 0.02, 2.85], g);
    cyl(0.008, 0.008, 0.1, M.brass(), [x, top + 0.02, 2.9], g, 8).rotation.x = Math.PI / 2;
  });
  // a credenza under the big one, with two small prints leaning on it, and a plant
  const sideboard = makeCredenza(2.2);
  sideboard.position.set(5.9, 0, 2.62);
  sideboard.rotation.y = Math.PI;
  g.add(sideboard);
  contactShadow(2.5, 0.8, [5.9, 0, 2.62], g);
  const leaning: [string, number][] = [["photo-1609878008485-25a4788868e8", 5.35], ["photo-1608495503401-abab342a54dc", 6.5]];
  leaning.forEach(([id, x], i) => {
    const p = byId(id);
    const f = framed(photoSrc(p.id, 700), 0.42, 0.32, lazy, i ? "walnut" : "black");
    f.position.set(x, 0.72 + 0.2, 2.76);
    f.rotation.set(-0.12, Math.PI, 0);
    g.add(f);
    hot(ctx, f, p.alt, "Shot by me, on Unsplash", unsplash(p));
  });
  const fern = plant(1.1);
  fern.position.set(4.55, 0, 2.55);
  g.add(fern);
  const bigIds = new Set([...big.map(([id]) => id), ...leaning.map(([id]) => id)]);

  const rowY = [2.15, 1.2];
  const rowH = 0.72;
  const gap = 0.16;
  const span = 7.0; // z -4.5 .. 2.5
  const rows: { p: (typeof photos)[number]; w: number }[][] = rowY.map(() => []);
  let r = 0;
  let used = 0;
  for (const p of photos.filter((q) => !bigIds.has(q.id))) {
    const w = rowH * p.ratio;
    if (used + w > span && r < rowY.length - 1) {
      r++;
      used = 0;
    }
    if (used + w > span) break;
    rows[r].push({ p, w });
    used += w + gap;
  }
  const corners: V3[] = [];
  rows.forEach((row, ri) => {
    const total = row.reduce((a, x) => a + x.w, 0) + gap * (row.length - 1);
    let z = -1.0 - total / 2;
    row.forEach(({ p, w }, i) => {
      const y = rowY[ri] + (((i * 7 + ri * 3) % 5) - 2) * 0.02;
      const f = framed(photoSrc(p.id, 700), w, rowH, lazy, i % 3 === 1 ? "black" : "walnut");
      onWall(f, "e", z + w / 2, y, 8.93);
      g.add(f);
      hot(ctx, f, p.alt, "Shot by me, on Unsplash", unsplash(p));
      if ((i + ri) % 2 === 0) corners.push([8.88, y + rowH / 2 + 0.02, z + w - 0.04]);
      z += w + gap;
    });
  });
  const stickers: [string, string, string, number, number, "pill" | "circle" | "rect"][] = [
    ["MoshGrid", "#0a0a0a", "#D4FF3A", 0.26, 0.09, "pill"],
    ["Delhi Devs", "#E8622C", "#fff", 0.26, 0.09, "pill"],
    ["LOLLA\n2026", "#FF5CDB", "#fff", 0.16, 0.16, "circle"],
    ["golden\nhour", "#F2B544", "#3a2208", 0.15, 0.15, "circle"],
    ["deslop\nmy feed", "#F4E04D", "#222", 0.17, 0.12, "rect"],
    ["book club\n(no reading)", "#1F3B33", "#EFE8DA", 0.24, 0.12, "rect"],
    ["f/1.8", "#111", "#fff", 0.18, 0.08, "pill"],
    ["I ♥ Bluetooth", "#2E6BF0", "#fff", 0.28, 0.08, "pill"],
    ["Noida", "#C9A45C", "#1a140e", 0.17, 0.08, "pill"],
    ["Avicii\nforever", "#e9e1d1", "#111", 0.15, 0.15, "circle"],
    ["git push\n--force?", "#C0392B", "#fff", 0.2, 0.11, "rect"],
    ["shot on\nUnsplash", "#fff", "#111", 0.19, 0.11, "rect"],
  ];
  corners.forEach((pos, i) => {
    const [text, bg, fg, w, h, shape] = stickers[i % stickers.length];
    const st = sticker(text, bg, fg, w, h, shape);
    st.position.set(...pos);
    st.rotation.set(0, -Math.PI / 2, (((i * 53) % 11) - 5) * 0.05);
    g.add(st);
  });
  const tri = tripodCamera();
  tri.position.set(7.9, 0, -2.4);
  tri.rotation.y = -Math.PI / 2 - 0.4;
  g.add(tri);
  contactShadow(0.7, 0.7, [7.9, 0, -2.4], g);
  hot(ctx, tri, "Photos", "Shot by me, on Unsplash", { page: "/photos" });
  const pl = plant(1.2);
  pl.position.set(8.5, 0, -4.4);
  g.add(pl);

  return {
    id: "work", name: "Workroom", floor: 0, group: g, lazy,
    lights: [
      { pos: [5.75, 2.5, -3.0], color: "#e8eefc", intensity: 7, distance: 8 },
      { pos: [7.6, 2.4, 1.0], color: "#ffe2bf", intensity: 6, distance: 7 },
      { pos: [4.0, 2.4, 2.0], color: "#ffd9a8", intensity: 3, distance: 6 },
    ],
    door: { inside: [3.3, EYE, 2.0], outside: [1.7, EYE, 2.0], pivot: addDoor(g, 2.5, 2.0, "e", "#3f5f78"), open: 1.75 },
  };
}

// ---------------- landing: reading nook / notes ----------------
function landing(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  const pinned = notes.slice(0, 12);
  const board = corkboard(pinned.map((n) => n.title), 3.0, 1.6);
  board.position.set(-0.9, UP + 1.65, -4.92);
  g.add(board);
  hot(ctx, board, "Notes", "Things I’ve written on LinkedIn and my blog", { page: "/notes" });
  // one invisible hit area per pinned card, so each opens its own post (grid matches corkboard())
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const cols = 4;
  const cw = 3.0 / cols;
  const ch = 1.6 / Math.ceil(pinned.length / cols);
  pinned.forEach((n, i) => {
    const x = -0.9 - 1.5 + (i % cols) * cw + cw / 2;
    const y = UP + 1.65 + 0.8 - Math.floor(i / cols) * ch - ch / 2;
    const card = box(cw * 0.8, ch * 0.76, 0.01, hitMat, [x, y, -4.88], g);
    hot(ctx, card, n.title, `${n.when}, on ${n.source}`, { href: n.href, cta: n.source === "Blog" ? "Read on the blog" : "Read on LinkedIn" });
  });
  const shelf = bookshelf(1.1, 2.0, ["#1F3B33", "#5A2E22", "#C9A45C", "#EFE8DA", "#3b4a63", "#8a4a2c"]);
  shelf.position.set(-2.25, UP, -2.0);
  shelf.rotation.y = Math.PI / 2;
  g.add(shelf);
  hot(ctx, shelf, "Notes", "Blog posts and books that helped", { page: "/notes" });
  const arm = sofa("#1F3B33", 0.95);
  // by the lamp, against the guard rail and facing the board, clear of the way in from the stairs
  arm.position.set(-0.1, UP, -2.05);
  arm.rotation.y = Math.PI;
  arm.scale.set(1, 1, 0.95);
  g.add(arm);
  const lamp = makeLamp();
  lamp.group.position.set(0.55, UP, -2.0);
  lamp.light.visible = false;
  g.add(lamp.group);
  return {
    id: "landing", name: "Reading nook", floor: 1, group: g, lazy,
    lights: [
      { pos: [-0.9, UP + 2.6, -3.2], color: "#ffd9a8", intensity: 6, distance: 7 },
      { pos: [0.55, UP + 1.5, -2.0], color: "#ffb866", intensity: 3, distance: 4 },
      { pos: [0, 4.8, 0.6], color: "#ffd2a0", intensity: 5, distance: 10 },
    ],
  };
}

// ---------------- studio: music ----------------
function studio(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  g.add(shell({ x0: -9, x1: -2.5, z0: -5, z1: 3, y0: UP, h: 3.0, wall: M.std("#121a17", 0.95), ceiling: M.std("#0e1311"), doors: [{ wall: "e", at: -3.2, width: 1.0, height: 2.25 }] }));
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
  onAir.position.set(-5.75, UP + 2.55, -4.9);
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

function addDoorUp(g: THREE.Group, x: number, z: number, side: "w" | "e", paint: string) {
  return addDoor(g, x, z, side, paint, UP);
}

// ---------------- the pit: MoshGrid ----------------
function mosh(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  g.add(shell({ x0: 2.5, x1: 9, z0: -5, z1: 3, y0: UP, h: 3.0, wall: M.std("#050505", 1), floor: M.std("#0b0b0b", 0.6), ceiling: M.std("#030303"), doors: [{ wall: "w", at: -4.25, width: 1.0, height: 2.25 }] }));

  // the poi flower from the bottom of moshgrid.vercel.app: one curve, e^(-3it) + e^(5it), drawn twice
  // (cyan, and magenta turned 22°), a magenta ball riding the magenta trail, a white hub, slowly spinning
  const R = 1.0;
  class Poi extends THREE.Curve<THREE.Vector3> {
    constructor(private turn: number) {
      super();
    }
    getPoint(u: number, out = new THREE.Vector3()) {
      const t = u * Math.PI * 2;
      const x = (Math.cos(-3 * t) + Math.cos(5 * t)) * 0.5 * R;
      const y = -(Math.sin(-3 * t) + Math.sin(5 * t)) * 0.5 * R; // svg y points down
      const c = Math.cos(this.turn);
      const s = Math.sin(this.turn);
      return out.set(x * c - y * s, x * s + y * c, 0);
    }
  }
  const loops = new THREE.Group();
  const pinkTrail = new Poi(-deg(22)); // svg rotate(22) is clockwise on screen
  [
    { curve: new Poi(0), color: "#3DF2FF" },
    { curve: pinkTrail, color: "#FF5CDB" },
  ].forEach(({ curve, color }, i) => {
    loops.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 720, 0.028, 8, true), M.glow(color)));
    const halo = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 360, 0.09, 8, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    );
    halo.position.z = -0.01 - i * 0.005;
    loops.add(halo);
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), M.glow("#FF5CDB"));
  const ballHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 20, 14),
    new THREE.MeshBasicMaterial({ color: "#FF5CDB", transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  );
  ball.add(ballHalo);
  loops.add(ball);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), M.glow("#ffffff"));
  hub.position.z = 0.03;
  loops.add(hub);
  loops.position.set(5.75, UP + 1.65, -4.4);
  g.add(loops);

  // giant phones with real app screens, either side of the flower so it floats alone like on the site
  const screens = ["/shots/moshgrid-group.webp", "/shots/moshgrid-compass.webp", "/shots/moshgrid-help_alert.webp"];
  const phoneAt: { x: number; z: number; ry: number }[] = [
    { x: 3.75, z: -4.0, ry: 0.35 },
    { x: 7.75, z: -4.0, ry: -0.35 },
    { x: 8.45, z: -2.7, ry: -1.0 },
  ];
  const phones: THREE.Group[] = [];
  screens.forEach((url, i) => {
    const p = new THREE.Group();
    rbox(0.62, 1.3, 0.05, 0.06, M.std("#111", 0.3, 0.5), [0, 0, 0], p);
    const s = photoPlane(url, 0.56, 1.17, lazy, { emissive: true });
    s.position.z = 0.026;
    p.add(s);
    p.position.set(phoneAt[i].x, UP + 1.55, phoneAt[i].z);
    p.rotation.y = phoneAt[i].ry;
    g.add(p);
    phones.push(p);
    hot(ctx, p, "MoshGrid", "Find and message friends at gigs", { href: links.moshgrid, cta: "Open MoshGrid" });
  });

  const n1 = neon("Find your friends", "#C6FF3D", 3.2, 0.5, "700 108px 'Geist Mono', 'Courier New', monospace");
  onWall(n1, "e", -1.0, UP + 2.15, 8.92);
  g.add(n1);
  const n2 = neon("in the crowd.", "#ffffff", 3.2, 0.5, "700 108px 'Geist Mono', 'Courier New', monospace");
  onWall(n2, "e", -1.0, UP + 1.6, 8.92);
  g.add(n2);
  hot(ctx, n1, "MoshGrid", "Works with no signal", { href: links.moshgrid, cta: "Open MoshGrid" });

  // crowd of phone lights on the floor
  const count = 700;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    pos[i * 3] = 2.8 + Math.random() * 5.9;
    pos[i * 3 + 1] = UP + 0.9 + Math.random() * 0.9;
    pos[i * 3 + 2] = -2.6 + Math.random() * 5.3;
    c.set(["#ffffff", "#C6FF3D", "#3DF2FF", "#FF5CDB"][i % 4]);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const dot = canvasTex(64, 64, (x) => {
    const r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = r;
    x.fillRect(0, 0, 64, 64);
  });
  const ptsMat = new THREE.PointsMaterial({ size: 0.06, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const pts = new THREE.Points(geo, ptsMat);
  g.add(pts);
  // mesh lines between a few "friends"
  const friends: V3[] = [[3.8, UP + 1.6, -1.4], [4.6, UP + 1.5, 0.6], [6.9, UP + 1.7, 0.4], [7.6, UP + 1.5, -1.2], [6.6, UP + 1.6, 1.9]];
  const lp = new Float32Array([0, 1, 1, 2, 2, 3, 1, 4, 4, 3, 0, 2].flatMap((i) => friends[i]));
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.BufferAttribute(lp, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: "#FF5CDB", transparent: true, opacity: 0.7, toneMapped: false })));
  friends.forEach((f) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), M.glow("#FF5CDB"));
    s.position.set(...f);
    g.add(s);
  });

  return {
    id: "mosh", name: "The pit", floor: 1, group: g, lazy,
    lights: [
      { pos: [5.75, UP + 1.8, -3.0], color: "#FF5CDB", intensity: 5, distance: 6 },
      { pos: [7.5, UP + 2.2, 0.5], color: "#3DF2FF", intensity: 4, distance: 7 },
      { pos: [4.0, UP + 2.2, 1.5], color: "#C6FF3D", intensity: 2, distance: 6 },
    ],
    door: { inside: [3.3, UP + EYE, -4.25], outside: [1.7, UP + EYE, -4.25], pivot: addDoorUp(g, 2.5, -4.25, "e", "#8e2b3a"), open: 1.75 },
    update: (t, _dt, beat) => {
      loops.rotation.z = -(t / 48) * Math.PI * 2; // one clockwise turn every 48 s, like the site
      pinkTrail.getPointAt((t / 7) % 1, ball.position); // the ball goes round its trail every 7 s
      hub.scale.setScalar(1 + beat * 0.35);
      ptsMat.size = 0.06 + beat * 0.05 + Math.sin(t * 3) * 0.006;
      phones.forEach((p, i) => (p.position.y = UP + 1.55 + Math.sin(t * 1.2 + i) * 0.025));
    },
  };
}

// ---------------- contact: say hi ----------------
function contact(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  const ink = M.std("#1f2b33", 0.95);
  g.add(shell({ x0: -2.5, x1: 2.5, z0: -9, z1: -5, y0: 0, h: 3.0, wall: ink, ceiling: M.std("#172027"), skirting: M.brass(), doors: [{ wall: "s", at: -1.95, width: 0.9, height: 2.25 }] }));

  const hi = neon("Say hi", "#ffc27a", 1.7, 0.5);
  hi.position.set(0, 2.55, -8.92);
  g.add(hi);

  // postcards on the back wall, each one a way to reach me
  type Card = [string, string, string, string, Action];
  const cards: Card[] = [
    ["Email", links.emailLabel, "#efe8da", "#1a140e", { href: links.email, cta: "Email me" }],
    ["Book a call", "Pick a time on Calendly", "#c9a45c", "#1a140e", { href: links.calendly, cta: "Book a call" }],
    ["LinkedIn", "Posts and DMs", "#2f5f8a", "#f4efe6", { href: links.linkedin, cta: "Open LinkedIn" }],
    ["X", "@GaganGulyani", "#121212", "#f4efe6", { href: links.x, cta: "Open X" }],
    ["GitHub", "gagangulyani", "#2b2f36", "#f4efe6", { href: links.github, cta: "Open GitHub" }],
    ["Instagram", "@gagan_gulyani", "#8e2b5a", "#f4efe6", { href: links.instagram, cta: "Open Instagram" }],
  ];
  cards.forEach(([title, sub, bg, fg, action], i) => {
    const c = i % 3;
    const r = Math.floor(i / 3);
    const w = 1.05;
    const h = 0.66;
    const card = sign(
      [
        { text: title, font: "400 150px Gloock, Georgia, serif", color: fg, y: 0.4 },
        { text: sub, font: "600 62px 'Instrument Sans', sans-serif", color: fg, y: 0.74 },
      ],
      w, h, bg,
    );
    card.position.set((c - 1) * 1.22, 1.75 - r * 0.84, -8.92);
    card.rotation.z = [0.02, -0.015, 0.01, -0.02, 0.015, -0.01][i];
    g.add(card);
    // a brass pin on each card
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), M.brass());
    pin.position.set(card.position.x, card.position.y + h / 2 - 0.06, -8.9);
    g.add(pin);
    hot(ctx, card, title, sub, action);
  });

  // a writing desk with a letter, under a wall lamp, by the east wall
  const desk = table(1.3, 0.65, 0.76, M.walnut());
  desk.position.set(1.7, 0, -6.6);
  desk.rotation.y = -Math.PI / 2;
  g.add(desk);
  contactShadow(1.5, 0.8, [1.7, 0.01, -6.6], g);
  const ch = chair("#7a2a35");
  ch.position.set(1.05, 0, -6.6);
  ch.rotation.y = -Math.PI / 2;
  g.add(ch);
  const letter = box(0.3, 0.004, 0.21, M.std("#f4efe6", 0.8), [1.75, 0.765, -6.55], g);
  letter.rotation.y = 0.25;
  hot(ctx, letter, "Write to me", links.emailLabel, { href: links.email, cta: "Email me" });
  const env = box(0.24, 0.006, 0.14, M.std("#c9a45c", 0.7), [1.6, 0.77, -6.95], g);
  env.rotation.y = -0.2;

  // mail slots by the door
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++) box(0.22, 0.16, 0.25, M.walnut(), [-2.33, 1.2 + r * 0.18, -6.2 - c * 0.24], g);
  const pl = plant(1.1);
  pl.position.set(-2.0, 0, -8.5);
  g.add(pl);

  return {
    id: "contact", name: "Say hi", floor: 0, group: g, lazy,
    lights: [
      { pos: [0, 2.6, -7.2], color: "#ffd2a8", intensity: 10, distance: 8 },
      { pos: [1.9, 1.8, -6.6], color: "#ffb866", intensity: 4, distance: 4 },
    ],
    door: { inside: [-1.95, EYE, -5.8], outside: [-1.95, EYE, -4.2], pivot: addDoor(g, -1.95, -5, "n", "#c9a45c", 0, 0.9), open: 1.75 },
  };
}
