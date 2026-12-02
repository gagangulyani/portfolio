import * as THREE from "three";
import { links } from "../../content";
import { M, box, chair, contactShadow, neon, plant, shell, sign, table, type Lazy } from "../kit";
import { EYE, ROOMS } from "../plan";
import { hot, addDoor, dressOpenings, type Ctx, type Room, type Action } from "./shared";

// ---------------- contact: say hi ----------------
export function buildGarden(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  const ink = M.std("#1f2b33", 0.95);
  g.add(shell({ ...ROOMS.contact, wall: ink, ceiling: M.std("#172027"), skirting: M.brass(), doors: ROOMS.contact.openings }));
  dressOpenings(g, ROOMS.contact);

  const hi = neon("Say hi", "#ffc27a", 1.7, 0.5);
  // the north, east and west walls are glass now, so the sign and cards hang on the wall by the door, facing the garden
  hi.position.set(0.5, 2.55, -5.08);
  hi.rotation.y = Math.PI;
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
    card.position.set(1.65 - c * 1.2, 1.75 - r * 0.84, -5.08);
    card.rotation.y = Math.PI;
    card.rotation.z = [0.02, -0.015, 0.01, -0.02, 0.015, -0.01][i];
    g.add(card);
    // a brass pin on each card
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), M.brass());
    pin.position.set(card.position.x, card.position.y + h / 2 - 0.06, -5.1);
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
