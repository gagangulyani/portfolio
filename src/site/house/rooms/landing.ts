import * as THREE from "three";
import { notes } from "../../content";
import { makeLamp } from "../../three/objects";
import { model } from "../assets";
import { box, bookshelf, corkboard, type Lazy } from "../kit";
import { UP } from "../plan";
import { hot, type Ctx, type Room } from "./shared";

// ---------------- landing: reading nook / notes ----------------
export function buildLanding(ctx: Ctx): Room {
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
  // a deep armchair (Poly Haven modern_arm_chair_01)
  const arm = new THREE.Group().add(model("armchair", { height: 0.9 }));
  // by the lamp, against the guard rail and facing the board, clear of the way in from the stairs
  arm.position.set(-0.1, UP, -2.05);
  arm.rotation.y = Math.PI;
  arm.scale.set(1, 1, 0.95);
  g.add(arm);
  const lamp = makeLamp();
  lamp.group.position.set(0.55, UP, -2.0);
  lamp.group.remove(lamp.light); // the room's lights list lights it; this one would cast shadows
  g.add(lamp.group);
  // the high window over the top of the stairs (dressed with the hall's openings)
  ctx.windows.push({ center: [1.65, UP + 0.9 + 0.7, -5], width: 1.2, height: 1.4, normal: [0, 0, 1], floorY: UP });
  return {
    id: "landing", name: "Reading nook", floor: 1, group: g, lazy,
    lights: [
      { pos: [-0.9, UP + 2.6, -3.2], color: "#ffd9a8", intensity: 6, distance: 7 },
      { pos: [0.55, UP + 1.5, -2.0], color: "#ffb866", intensity: 3, distance: 4 },
    ],
  };
}
