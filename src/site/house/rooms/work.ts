import * as THREE from "three";
import { links, photoSrc, photos, projects } from "../../content";
import { makeCredenza } from "../../three/objects";
import { M, box, canvasTex, chair, contactShadow, cyl, framed, keyboard, monitor, photoPlane, plant, rbox, shell, sticker, table, tripodCamera, type Lazy, type V3 } from "../kit";
import { EYE } from "../plan";
import { hot, onWall, addDoor, type Ctx, type Room } from "./shared";

// ---------------- workroom: code + photography ----------------
export function buildWork(ctx: Ctx): Room {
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
