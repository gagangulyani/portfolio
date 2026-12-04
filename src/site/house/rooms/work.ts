import * as THREE from "three";
import { surface } from "../assets";
import { links, photoSrc, photos, projects } from "../../content";
import { makeCredenza } from "../../three/objects";
import { M, box, canvasTex, chair, contactShadow, cyl, framed, keyboard, monitor, photoPlane, plant, rbox, shell, sticker, table, tripodCamera, type Lazy, type V3 } from "../kit";
import { EYE, ROOMS } from "../plan";
import { hot, onWall, dressOpenings, type Ctx, type Room } from "./shared";

// ---------------- workroom: code + photography ----------------
export function buildWork(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  // a lighter cool slate, so daylight from the north windows reads on it
  const slate = surface("plaster-in", { color: "#3b4652", tile: 2, roughness: 0.95 });
  g.add(shell({ ...ROOMS.work, wall: slate, floor: surface("planks-dark", { color: "#b9a593", tile: 2, roughness: 0.85 }), ceiling: surface("plaster-in", { color: "#323b45", tile: 2 }), skirting: M.walnut(), doors: ROOMS.work.openings }));
  dressOpenings(g, ROOMS.work);
  for (const op of ROOMS.work.openings)
    if (op.kind === "window")
      ctx.windows.push({ center: [op.at, op.bottom! + op.height / 2, ROOMS.work.z0], width: op.width, height: op.height, normal: [0, 0, 1], floorY: 0 });

  // the sills: one ordinary thing in front of the mountain (a cactus and the coffee gone cold by the desk; a film camera)
  const sillY = 0.5;
  const sillZ = ROOMS.work.z0 + 0.13;
  const cactus = new THREE.Group();
  cyl(0.055, 0.045, 0.09, M.std("#b5653a", 0.9), [0, 0.045, 0], cactus, 16);
  const spine = M.std("#4f7a4a", 0.85);
  cyl(0.032, 0.035, 0.17, spine, [0, 0.17, 0], cactus, 12);
  cyl(0.016, 0.016, 0.07, spine, [0.04, 0.17, 0], cactus, 8).rotation.z = -1.0;
  cyl(0.014, 0.014, 0.06, spine, [0.065, 0.21, 0], cactus, 8);
  cactus.position.set(7.85, sillY, sillZ);
  g.add(cactus);
  const cup = new THREE.Group();
  cyl(0.04, 0.035, 0.1, M.std("#e9e1d1", 0.6), [0, 0.05, 0], cup, 16);
  cyl(0.034, 0.034, 0.004, M.std("#3a2414", 0.3), [0, 0.092, 0], cup, 16);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 12, Math.PI), M.std("#e9e1d1", 0.6));
  handle.position.set(0.04, 0.05, 0);
  handle.rotation.z = -Math.PI / 2;
  cup.add(handle);
  cup.position.set(8.4, sillY, sillZ);
  cup.rotation.y = 2.2;
  g.add(cup);
  const film = new THREE.Group();
  rbox(0.14, 0.08, 0.06, 0.01, M.std("#1a1a1a", 0.5), [0, 0.04, 0], film);
  box(0.14, 0.03, 0.062, M.std("#c9c2b4", 0.4, 0.6), [0, 0.065, 0], film);
  cyl(0.028, 0.03, 0.05, M.std("#111", 0.3, 0.5), [0.01, 0.04, 0.05], film, 16).rotation.x = Math.PI / 2;
  film.position.set(3.65, sillY, sillZ);
  film.rotation.y = -0.4;
  g.add(film);

  // pegboard of projects on the back wall, between the windows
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
  const peg = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshStandardMaterial({ map: pegTex, roughness: 0.9 }));
  peg.position.set(5.35, 2.1, -4.95);
  g.add(peg);
  const cards: [string, number, number, number, number][] = [
    ["Deslop My Feed", 0.7, 0.35, 4.5, 2.5],
    ["Job Search Skill", 0.7, 0.35, 5.35, 2.53],
    ["Rental Search", 0.7, 0.35, 6.2, 2.5],
    ["COVID Text Extractor", 0.66, 0.33, 5.9, 1.8],
    ["Psych-Up", 0.62, 0.31, 4.8, 1.82],
  ];
  cards.forEach(([title, w, h, x, y]) => {
    const pr = projects.find((q) => q.title === title)!;
    const f = framed(pr.img!, w, h, lazy, "black");
    f.position.set(x, y, -4.92);
    g.add(f);
    hot(ctx, f, pr.title, pr.kind, pr.live ? { href: pr.live, cta: "Open it" } : { href: pr.href, cta: "Source on GitHub" });
  });

  // the desk: against the east wall, side-on to the north-east window, so the mountain stays at the edge of your
  // vision (on your left as you sit) and never behind the screens. The screens face west, into the room and
  // through the arch to the hall.
  const DX = 8.55; // desk centre
  const DZ = -3.35;
  const top = 0.75;
  const desk = table(2.3, 0.8, top, M.walnut(), M.std("#1a1a1a", 0.4, 0.6));
  desk.position.set(DX, 0, DZ);
  desk.rotation.y = Math.PI / 2;
  g.add(desk);
  contactShadow(1.2, 2.7, [DX, 0, DZ], g);
  const west = -Math.PI / 2; // a monitor() faces +z; this turns it to face -x
  const wide = monitor("/shots/site-moshgrid.jpg", 1.05, 0.55, lazy);
  wide.position.set(8.72, top + 0.22 + 0.28, -3.1);
  wide.rotation.y = west;
  g.add(wide);
  // the live moshgrid.vercel.app shows through this: it writes transparent pixels over the screenshot
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.55), new THREE.MeshBasicMaterial({ color: 0, opacity: 0, blending: THREE.NoBlending }));
  hole.position.z = 0.017;
  hole.visible = false;
  wide.add(hole);
  ctx.live = { url: links.moshgrid, hole, w: 1.05, h: 0.55 };
  hot(ctx, wide, "MoshGrid", "The app I’m building", { href: links.moshgrid, cta: "Open MoshGrid" });
  // sticky notes on the bezel (scribbles, not words). The lower right corner is left free for a note (Task 12b).
  const scribble = (bg: string) =>
    canvasTex(64, 64, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 64, 64);
      c.strokeStyle = "rgba(30,30,60,0.7)";
      c.lineWidth = 3;
      for (let y = 18; y < 56; y += 12) {
        c.beginPath();
        c.moveTo(8, y);
        for (let x = 8; x < 50; x += 6) c.lineTo(x, y + ((x * 7) % 5) - 2);
        c.stroke();
      }
    });
  const note = (bg: string, w: number, pos: V3, tilt: number, parent: THREE.Object3D) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshStandardMaterial({ map: scribble(bg), roughness: 0.9 }));
    m.position.set(...pos);
    m.rotation.z = tilt;
    parent.add(m);
  };
  note("#f4e04d", 0.075, [-0.5, 0.25, 0.02], 0.12, wide);
  note("#ff9ec7", 0.065, [-0.51, 0.15, 0.021], -0.08, wide);
  const side = monitor("/shots/gh-deslopmyfeed.jpg", 0.56, 0.28, lazy);
  side.position.set(8.72, top + 0.22 + 0.14, -4.05);
  side.rotation.y = west + 0.45;
  g.add(side);
  note("#8fd3ff", 0.06, [0.27, 0.12, 0.02], -0.1, side);
  hot(ctx, side, "Deslop My Feed", "Chrome extension", { href: "https://github.com/gagangulyani/deslopmyfeed", cta: "Source on GitHub" });
  // laptop showing delhidevs.com, pushed to the end of the desk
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
  lap.position.set(8.4, top, -4.25);
  lap.rotation.y = west + 0.55;
  g.add(lap);
  hot(ctx, lap, "Delhi Devs Rebooted", "The community site", { page: "/community" });
  const kb = keyboard();
  kb.position.set(8.38, top, -3.1);
  kb.rotation.y = Math.PI / 2;
  g.add(kb);
  // someone was just here: headphones put down, a notebook open, the chair swung out
  const cans = new THREE.Group();
  const black = M.std("#1c1c1e", 0.5, 0.2);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.01, 8, 20, Math.PI), black);
  band.position.y = 0.05;
  cans.add(band);
  [-1, 1].forEach((s) => (cyl(0.045, 0.045, 0.035, black, [s * 0.085, 0.045, 0], cans, 16).rotation.z = Math.PI / 2));
  cans.position.set(8.35, top, -3.7);
  cans.rotation.y = 0.5;
  g.add(cans);
  const book = new THREE.Group();
  box(0.32, 0.012, 0.22, M.std("#4a2e22", 0.8), [0, 0.006, 0], book);
  const pages = canvasTex(256, 176, (c) => {
    c.fillStyle = "#f3ecdc";
    c.fillRect(0, 0, 256, 176);
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.fillRect(127, 0, 2, 176);
    c.strokeStyle = "rgba(70,110,170,0.35)";
    c.lineWidth = 1;
    for (let y = 22; y < 176; y += 14) {
      c.beginPath();
      c.moveTo(10, y);
      c.lineTo(246, y);
      c.stroke();
    }
    // a page of pencil: a sketch of boxes and arrows, then a few lines of scrawl
    c.strokeStyle = "rgba(40,40,50,0.75)";
    c.lineWidth = 2;
    c.strokeRect(20, 30, 40, 26);
    c.strokeRect(74, 62, 40, 26);
    c.beginPath();
    c.moveTo(60, 43);
    c.lineTo(94, 62);
    c.stroke();
    for (let y = 36; y < 150; y += 14) {
      c.beginPath();
      c.moveTo(140, y);
      for (let x = 140; x < 140 + 60 + ((y * 13) % 45); x += 5) c.lineTo(x, y - 4 + ((x * 3) % 4));
      c.stroke();
    }
  });
  const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.205), new THREE.MeshStandardMaterial({ map: pages, roughness: 0.95 }));
  pg.rotation.x = -Math.PI / 2;
  pg.position.y = 0.013;
  book.add(pg);
  book.position.set(8.4, top, -2.55);
  book.rotation.y = Math.PI / 2 - 0.25;
  g.add(book);
  // task lamp at the back corner, leaning over the keyboard: the key light of the room
  const lamp = new THREE.Group();
  const lampMat = M.std("#2d4a3e", 0.5, 0.3);
  cyl(0.075, 0.08, 0.02, lampMat, [0, 0.01, 0], lamp);
  cyl(0.011, 0.011, 0.42, M.brass(), [0, 0.22, 0], lamp, 8);
  const arm = cyl(0.009, 0.009, 0.4, M.brass(), [-0.17, 0.48, 0], lamp, 8);
  arm.rotation.z = Math.PI / 2 - 0.45;
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.085, 0.13, 20, 1, true), lampMat);
  (shade.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  shade.position.set(-0.36, 0.52, 0);
  shade.rotation.z = 0.25;
  lamp.add(shade);
  cyl(0.07, 0.07, 0.004, M.glow("#fff0cf"), [-0.375, 0.457, 0], lamp, 20).rotation.z = 0.25;
  lamp.position.set(8.8, top, -2.35);
  lamp.rotation.y = 0.15;
  g.add(lamp);
  const ch = chair("#2c3e50");
  ch.position.set(7.65, 0, -3.95);
  ch.rotation.y = 0.55; // swung round to the window, as if someone just got up to look out
  g.add(ch);
  contactShadow(0.7, 0.7, [7.65, 0, -3.95], g);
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
    onWall(f, "s", x, 2.0, 2.93);
    g.add(f);
    hot(ctx, f, p.alt, "Shot by me, on Unsplash", unsplash(p));
    // brass picture light above each canvas
    const top = 2.0 + h / 2 + 0.1; // canvases hang high so the prints leaning on the credenza sit below them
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
  const fern = plant("leafy", 1.0);
  fern.position.set(4.55, 0, 2.55);
  g.add(fern);
  const bigIds = new Set([...big.map(([id]) => id), ...leaning.map(([id]) => id)]);

  // salon hang in three rows on the free part of the east wall, south of the desk (z -1.85 .. 2.55)
  const rowY = [2.42, 1.74, 1.06];
  const rowH = 0.56;
  const gap = 0.12;
  const span = 4.4;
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
    let z = 0.35 - total / 2;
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
  // by the north-west window, aimed out at the city
  tri.position.set(3.4, 0, -3.75);
  tri.rotation.y = Math.PI + 0.3;
  g.add(tri);
  contactShadow(0.7, 0.7, [3.4, 0, -3.75], g);
  hot(ctx, tri, "Photos", "Shot by me, on Unsplash", { page: "/photos" });
  const pl = plant("urn", 1.2);
  pl.position.set(2.95, 0, -2.55);
  g.add(pl);

  return {
    id: "work", name: "Workroom", floor: 0, group: g, lazy,
    lights: [
      // the desk lamp is the key light (warm, ~3000 K); the second lights the prints and the gallery wall
      { pos: [8.2, 1.5, -2.9], color: "#ffd9a8", intensity: 7, distance: 7 },
      { pos: [6.2, 2.5, 0.6], color: "#ffe2bf", intensity: 7, distance: 7.5 },
    ],
    door: { inside: [3.3, EYE, 2.0], outside: [1.7, EYE, 2.0] },
  };
}
