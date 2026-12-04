import * as THREE from "three";
import { notes } from "../../content";
import { byId, type Reminder } from "../../stoic";
import { M, box, canvasTex, cyl, rbox, type V3 } from "../kit";
import { UP } from "../plan";
import { deg, hot, type Ctx, type Room } from "./shared";

// The inner citadel: the stoic reminders written onto the house itself (a lintel, the mirror, plates under the
// windows, a note, chalk, a sticker) plus three objects: the hourglass, the stoic books and the rooftop telescope.
// Small type, found rather than pushed. Each one opens a card with the line, who wrote it and where.

type Face = { pos: V3; ry: number; rx?: number };

/** Break `text` into lines that fit `maxW` pixels in the canvas's current font. */
function wrap(g: CanvasRenderingContext2D, text: string, maxW: number) {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > maxW && line) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** A flat panel of text, `w` x `h` metres, wrapped and centred. `px` is the font size per metre of height. */
function textPanel(text: string, w: number, h: number, o: { bg?: (g: CanvasRenderingContext2D, W: number, H: number) => void; color: string; font: (px: number) => string; size: number; pad?: number }) {
  const W = 1024;
  const H = Math.round((W * h) / w);
  const tex = canvasTex(W, H, (g) => {
    o.bg?.(g, W, H);
    const px = Math.round((o.size / h) * H);
    g.font = o.font(px);
    g.fillStyle = o.color;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const lines = wrap(g, text, W * (1 - 2 * (o.pad ?? 0.08)));
    const lh = px * 1.25;
    lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * lh));
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: !o.bg, roughness: 0.6 }));
  return m;
}

const serif = (px: number) => `400 ${px}px Gloock, Georgia, serif`;
const caps = (px: number) => `600 ${px}px 'Instrument Sans', sans-serif`;
const hand = (px: number) => `italic 400 ${px}px Georgia, serif`;

/** Brushed brass, painted in (bare metal with nothing to reflect renders nearly black). */
const brassFace = (g: CanvasRenderingContext2D, W: number, H: number) => {
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, "#e9cf8e");
  gr.addColorStop(1, "#b38a45");
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
};

function place(obj: THREE.Object3D, f: Face) {
  obj.position.set(...f.pos);
  obj.rotation.set(f.rx ?? 0, f.ry, 0, "YXZ");
  return obj;
}

/** Hook a reminder onto an object: the card shows the line, and the author and work, plus the owner's post if any. */
function remind(ctx: Ctx, obj: THREE.Object3D, r: Reminder, tap?: () => void) {
  hot(ctx, obj, r.text, `${r.author}, ${r.work}`, r.href ? { href: r.href, cta: "Read my post" } : { note: true, tap });
}

/** A brass plate with engraved capitals. */
function plate(text: string, w: number, h: number, size = 0.045) {
  const g = new THREE.Group();
  rbox(w + 0.02, h + 0.02, 0.012, 0.004, M.brass(), [0, 0, 0], g);
  const t = textPanel(text.toUpperCase(), w, h, { bg: brassFace, color: "#3a2a12", font: caps, size, pad: 0.05 });
  t.position.z = 0.007;
  g.add(t);
  return g;
}

/** The note on the studio's east wall, just right of the door as you leave: its centre along z and its width. */
export const DOOR_NOTE = { z: -2.25, w: 0.34 };

export function placeReminders(ctx: Ctx, rooms: Room[]) {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const room = (id: Room["id"]) => rooms.find((r) => r.id === id)!;
  const add = (id: Room["id"], o: THREE.Object3D) => room(id).group.add(o);
  const chain = (id: Room["id"], fn: (t: number, dt: number) => void) => {
    const r = room(id);
    const prev = r.update;
    r.update = (t, dt, beat) => {
      prev?.(t, dt, beat);
      fn(t, dt);
    };
  };

  // --- over the front door, outside: "Look within"
  const lintel = byId("lintel");
  const lp = plate(lintel.card!, 1.24, 0.12, 0.042);
  add("hall", place(lp, { pos: [0, 2.74, 3.06], ry: 0 }));
  remind(ctx, lp, lintel);

  // --- etched low on the hall mirror, over your own reflection
  const mirror = byId("mirror");
  const etch = textPanel(mirror.card!, 0.56, 0.14, { color: "rgba(255,250,236,0.85)", font: hand, size: 0.042 });
  add("hall", place(etch, { pos: [-2.405, 1.36, 2.37], ry: Math.PI / 2 }));
  remind(ctx, etch, mirror);

  // --- the hourglass on the console: turns over every 4 minutes (memento mori)
  const glass = new THREE.Group();
  const frame = M.brass();
  for (const y of [0, 0.22]) cyl(0.055, 0.055, 0.012, frame, [0, y, 0], glass, 20);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    cyl(0.005, 0.005, 0.22, frame, [Math.cos(a) * 0.045, 0.11, Math.sin(a) * 0.045], glass, 6);
  }
  const bulbMat = new THREE.MeshStandardMaterial({ color: "#dfe9f2", transparent: true, opacity: 0.3, roughness: 0.05 });
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 16, 1, true), bulbMat);
  top.position.y = 0.16;
  top.rotation.x = Math.PI;
  const bottom = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 16, 1, true), bulbMat);
  bottom.position.y = 0.06;
  glass.add(top, bottom);
  const sand = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.04, 16), M.std("#d9b98a", 0.9));
  sand.position.y = 0.026;
  glass.add(sand);
  const pivot = new THREE.Group();
  pivot.position.set(-2.25, 0.8 + 0.117, 2.53);
  glass.position.y = -0.117;
  pivot.add(glass);
  add("hall", pivot);
  remind(ctx, glass, byId("hourglass"));
  chain("hall", (t) => {
    // a 1.5 s turn every 240 s
    const k = Math.floor(t / 240);
    const u = reduce ? 1 : THREE.MathUtils.clamp((t - k * 240) / 1.5, 0, 1);
    pivot.rotation.z = (k - 1 + THREE.MathUtils.smoothstep(u, 0, 1)) * Math.PI;
  });

  // --- "Up to you." under the windows that face the calm; "Not up to you." under those that face the mountain
  const power = byId("power");
  const under: [Room["id"], string, Face][] = [
    ["living", "Not up to you.", { pos: [-7.78, 0.37, -4.93], ry: 0 }], // beside the trailing plant
    ["living", "Not up to you.", { pos: [-3.4, 0.37, -4.93], ry: 0 }],
    ["work", "Not up to you.", { pos: [3.4, 0.37, -4.93], ry: 0 }],
    ["work", "Not up to you.", { pos: [8.1, 0.37, -4.93], ry: 0 }],
    ["living", "Up to you.", { pos: [-5.75, 0.77, 2.93], ry: Math.PI }],
    ["hall", "Up to you.", { pos: [-1.75, 0.77, 2.93], ry: Math.PI }],
  ];
  under.forEach(([id, text, f]) => {
    const p = plate(text, 0.34, 0.07, 0.04);
    add(id, place(p, f));
    remind(ctx, p, power);
  });

  // --- living room: under the meetup photo
  const together = byId("together");
  const tp = plate(together.card!, 0.62, 0.08, 0.036);
  add("living", place(tp, { pos: [-5.75, 1.08, -4.92], ry: 0 }));
  remind(ctx, tp, together);

  // --- workroom: a sticky note on the corner of the MoshGrid monitor
  const screen = ctx.hots.find((h) => h.label === "MoshGrid" && room("work").group.getObjectById(h.obj.id))?.obj;
  const hour = byId("hour");
  const note = textPanel(hour.text, 0.2, 0.2, {
    bg: (g, W, H) => {
      g.fillStyle = "#f4dc7a";
      g.fillRect(0, 0, W, H);
    },
    color: "#2a2416",
    font: hand,
    size: 0.036,
  });
  if (screen) {
    note.position.set(0.47, -0.2, 0.03);
    note.rotation.z = -0.06;
    screen.add(note);
  } else add("work", place(note, { pos: [5.0, 1.4, -4.9], ry: 0 }));
  remind(ctx, note, hour);

  // --- reading nook: the stoic books on top of the shelf, and a card sticking out of the Enchiridion
  const post = (title: string) => notes.find((n) => n.title === title)!.href;
  const books: [string, string, string][] = [
    ["Meditations", "#5a2e22", post("How to deal with anger, the stoic way")],
    ["Letters from a Stoic", "#1f3b33", post("How to deal with anxiety, the stoic way")],
    ["Enchiridion", "#c9a45c", post("How to deal with anger, the stoic way")],
    ["Breakfast with Seneca", "#efe8da", post("How to deal with anger, the stoic way")],
  ];
  const shelfTop = UP + 2.02;
  books.forEach(([title, color, href], i) => {
    const b = new THREE.Group();
    const h = 0.24 + (i % 2) * 0.03;
    box(0.045, h, 0.17, M.std(color, 0.8), [0, h / 2, 0], b);
    const spine = textPanel(title, h * 0.92, 0.04, { color: color === "#efe8da" || color === "#c9a45c" ? "#2a1d10" : "#f2e6cf", font: serif, size: 0.026 });
    spine.rotation.set(0, Math.PI / 2, Math.PI / 2);
    spine.position.set(0.0235, h / 2, 0);
    b.add(spine);
    b.position.set(-2.25, shelfTop, -2.2 + i * 0.06);
    b.rotation.y = i === 3 ? 0.18 : 0;
    add("landing", b);
    hot(ctx, b, title, "On the stoics: a post of mine", { href, cta: "Read my post" });
  });
  const opinions = byId("opinions");
  const card = textPanel(opinions.text, 0.16, 0.16, {
    bg: (g, W, H) => {
      g.fillStyle = "#f7efe6";
      g.fillRect(0, 0, W, H);
    },
    color: "#2a1d10",
    font: hand,
    size: 0.018,
  });
  add("landing", place(card, { pos: [-2.2, shelfTop + 0.32, -2.08], ry: Math.PI / 2, rx: -0.15 }));
  remind(ctx, card, opinions);

  // --- studio: chalk on the plain panel beside the seat, and a note by the door
  const change = byId("change");
  const chalk = textPanel(change.text, 0.5, 0.5, { color: "rgba(235,232,222,0.82)", font: hand, size: 0.06 });
  add("studio", place(chalk, { pos: [-8.86, UP + 1.6, -3.85], ry: Math.PI / 2 }));
  remind(ctx, chalk, change);
  const depart = byId("depart");
  const doorNote = textPanel(depart.text, DOOR_NOTE.w, 0.42, {
    bg: (g, W, H) => {
      g.fillStyle = "#e9e1d1";
      g.fillRect(0, 0, W, H);
    },
    color: "#1f1a14",
    font: hand,
    size: 0.032,
  });
  add("studio", place(doorNote, { pos: [-2.58, UP + 1.5, DOOR_NOTE.z], ry: -Math.PI / 2 }));
  remind(ctx, doorNote, depart);

  // --- garden room: a plate on the ledge at the foot of the glass, facing you as you face the mountain
  const imagination = byId("imagination");
  const gp = plate(imagination.text, 0.6, 0.09, 0.03);
  add("contact", place(gp, { pos: [-1.05, 0.33, -8.76], ry: 0, rx: -0.5 }));
  remind(ctx, gp, imagination);

  // --- rooftop: a sticker on the phone on its stand
  const dyed = byId("dyed");
  const phone = ctx.hots.filter((h) => h.label === "MoshGrid" && room("mosh").group.getObjectById(h.obj.id)).map((h) => h.obj);
  const sticker = textPanel(dyed.card!, 0.2, 0.2, {
    bg: (g, W, H) => {
      g.fillStyle = "#C6FF3D";
      g.beginPath();
      g.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2);
      g.fill();
    },
    color: "#0b0b0b",
    font: caps,
    size: 0.026,
    pad: 0.16,
  });
  (sticker.material as THREE.MeshStandardMaterial).transparent = true;
  const holder = phone[phone.length - 1];
  if (holder) {
    sticker.position.set(0.18, -0.42, 0.04);
    sticker.rotation.z = 0.2;
    holder.add(sticker);
  } else add("mosh", place(sticker, { pos: [7.3, UP + 1.2, -3.9], ry: 0 }));
  remind(ctx, sticker, dyed);

  // --- rooftop: the telescope at the north parapet. Tap it and it turns slowly from the mountain to the calm and back
  const scope = new THREE.Group();
  const legs = M.std("#2a2420", 0.6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = cyl(0.012, 0.012, 1.25, legs, [Math.cos(a) * 0.2, 0.6, Math.sin(a) * 0.2], scope, 6);
    leg.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
  }
  const head = new THREE.Group();
  head.position.y = 1.22;
  const tube = cyl(0.045, 0.06, 0.85, M.brass(), [0, 0, 0], head, 20);
  tube.rotation.x = Math.PI / 2 - deg(8);
  cyl(0.065, 0.065, 0.04, M.brass(), [0, 0.06, -0.42], head, 20).rotation.x = Math.PI / 2;
  scope.add(head);
  scope.position.set(8.0, UP, -4.55);
  add("mosh", scope);
  const above = byId("above");
  const sp = plate(above.card!, 0.3, 0.06, 0.03);
  // the plate sits on the parapet's inner face just beside the telescope, clear of its legs
  add("mosh", place(sp, { pos: [7.45, UP + 0.85, -4.93], ry: 0 }));
  // facing north (the mountain) at rest; a tap sends it round to the calm, and it comes back on its own
  let goal = 0;
  let back = 0;
  const turn = () => {
    goal = Math.PI;
    back = 9;
  };
  remind(ctx, scope, above, turn);
  remind(ctx, sp, above, turn);
  chain("mosh", (_t, dt) => {
    if (back > 0 && Math.abs(head.rotation.y - goal) < 0.01) {
      back -= dt;
      if (back <= 0) goal = 0;
    }
    const step = reduce ? Math.PI : (Math.PI / 6) * dt;
    head.rotation.y += THREE.MathUtils.clamp(goal - head.rotation.y, -step, step);
  });
}
