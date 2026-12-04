import * as THREE from "three";
import { model, surface, uvMetres } from "../assets";
import { sign } from "../kit";
import { BACK_GATE, COLUMNS, LANDING, LEDGE_Y, PLOT, RIVER, STOA, TRAIL, onLanding, trailHeight } from "../outdoor";
import { STOA_BAYS, STOA_PLAQUE } from "../../stoic";
import type { Preset } from "../daylight";
import { Glow } from "./grounds";
import { hot, type Ctx, type LightDef } from "./shared";
import type { Side } from "./calm";

// The way up and the Stoa. Stone steps climb the north mountain in three switchbacks, a low wall on the drop side
// and a lamp at each turn. On the ledge at the top stands the Stoa: a long open porch of stone columns, named after
// the Stoa Poikile in Athens where Zeno taught. Along its back wall, one bay per philosopher in order of time, a
// herm (a pillar with a carved head and the name; no likeness claimed) and a painted panel with their line.

/** Break a line into rows of at most `n` characters, at spaces. */
export function wrap(text: string, n: number): string[] {
  const rows: string[] = [];
  let row = "";
  for (const w of text.split(" ")) {
    if (row && (row + " " + w).length > n) {
      rows.push(row);
      row = w;
    } else row = row ? row + " " + w : w;
  }
  if (row) rows.push(row);
  return rows;
}

/** A painted panel: the quote in cream on a deep ochre ground, the name under it. */
function panel(text: string, by: string, w: number, h: number) {
  // verse keeps its own lines (written with " / " between them); prose wraps
  const rows = `“${text}”`.split(" / ").flatMap((l) => wrap(l, 44));
  const lines = rows.map((t, i) => ({ text: t, font: "italic 500 44px 'Instrument Serif', Georgia, serif", color: "#f6ead2", y: 0.2 + (i * 0.56) / Math.max(1, rows.length) }));
  lines.push({ text: by, font: "600 34px 'Instrument Sans', sans-serif", color: "#f0c987", y: 0.86 });
  return sign(lines, w, h, (g, pw, ph) => {
    const grad = g.createLinearGradient(0, 0, 0, ph);
    grad.addColorStop(0, "#7c3b22");
    grad.addColorStop(1, "#5a2716");
    g.fillStyle = grad;
    g.fillRect(0, 0, pw, ph);
    g.strokeStyle = "#c99a4e";
    g.lineWidth = 10;
    g.strokeRect(14, 14, pw - 28, ph - 28);
  });
}

/**
 * A painted band along the back wall, `w` by `h` metres, from a tile repeated along it: the Stoa Poikile was the
 * painted porch. "key" is the Greek meander in gold on deep red; "dado" a plain red base with a gold line on top.
 */
function paintedBand(kind: "key" | "dado", w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = kind === "key" ? "#6b2a17" : "#5a2414";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#c99a4e";
  g.lineCap = "square";
  if (kind === "key") {
    // one turn of the meander in a 10 x 10 grid: the running baseline, and the key spiralling in from it
    const u = 25.6;
    g.lineWidth = u * 0.9;
    g.beginPath();
    g.moveTo(0, 9 * u);
    g.lineTo(10 * u, 9 * u);
    g.moveTo(8 * u, 9 * u);
    g.lineTo(8 * u, 1 * u);
    g.lineTo(2 * u, 1 * u);
    g.lineTo(2 * u, 6.5 * u);
    g.lineTo(5.2 * u, 6.5 * u);
    g.lineTo(5.2 * u, 3.6 * u);
    g.stroke();
  } else {
    // a gold fillet along the top of the dado
    g.fillStyle = "#c99a4e";
    g.fillRect(0, 0, 256, 14);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  // a square tile for the key; the dado's tile is stretched to the band's height
  t.repeat.set(kind === "key" ? w / h : w / 2, 1);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
  m.raycast = () => {};
  return m;
}

/**
 * Heads from 3D scans of the Royal Cast Collection's plaster casts (SMK, Copenhagen; public domain). Zeno (KAS745,
 * after the bust in Naples), Chrysippus (KAS602, after the British Museum's) and Marcus Aurelius (KAS1133/1, after the
 * equestrian statue on the Capitol) are their own portraits. Seneca's is modelled from photographs of his one sure
 * portrait, the Berlin double herm (see SOURCES.md). No likeness of Epictetus survives, so an unnamed ancient head
 * stands in for him, and says so: an old bearded man in a cloak, "philosopher or barbarian?" (KAS826).
 */
export const BUSTS: Record<string, { file: string; standIn?: boolean }> = {
  "Zeno of Citium": { file: "bust-zeno" },
  Chrysippus: { file: "bust-chrysippus" },
  Seneca: { file: "bust-seneca" },
  Epictetus: { file: "bust-epictetus", standIn: true },
  "Marcus Aurelius": { file: "bust-marcus" },
};

/** What the hover note adds about the head on a herm. */
export function portraitNote(author: string) {
  const b = BUSTS[author];
  if (!b) return " No free scan of his portrait exists, so his herm carries only his name.";
  return b.standIn ? " No likeness of him survives: an unnamed ancient head stands in." : "";
}

/** A herm: a marble shaft with the name, and the philosopher's portrait on it where one survives. */
function herm(name: string, marble: THREE.Material) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.25, 0.42), marble);
  shaft.position.y = 0.625;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), marble);
  cap.position.y = 1.28;
  const label = sign([{ text: name, font: "600 64px 'Instrument Sans', sans-serif", color: "#3b342c", y: 0.5 }], 0.38, 0.1, "#ece6da", 512);
  label.position.set(0, 0.95, 0.212);
  g.add(shaft, cap, label);
  const bust = BUSTS[name];
  if (bust) {
    const head = model(bust.file, { height: 0.7, material: marble });
    head.position.y = 1.31;
    g.add(head);
  }
  return g;
}

export function buildStoa(ctx: Ctx): Side & { lights: LightDef[] } {
  const group = new THREE.Group();
  group.name = "stoa";
  const glow = new Glow();
  const stone = surface("sandstone", { color: "#ddcfb5", tile: 0.9 });
  const marble = surface("marble", { color: "#f2eee6", tile: 1.2 });
  const roofMat = surface("terracotta", { color: new THREE.Color(3, 2.7, 2.6), tile: 1 });
  const metal = new THREE.MeshStandardMaterial({ color: "#2b2622", roughness: 0.5, metalness: 0.6 });
  // the trail is cut from the mountain's own grey stone, worn paler on the treads
  const stepStone = surface("sandstone", { color: "#a49b8d", tile: 0.9 });
  const wallStone = surface("sandstone", { color: "#8e877c", tile: 0.7 });

  // ---------- the trail ----------
  // solid stone steps cut into the slope (deep enough that no underside shows from below), a smooth parapet on the
  // drop side of each flight, and a flat landing at each turn with the parapet carried round it
  const treads: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  const along = new THREE.Vector3(0, 0, 1), tilt = new THREE.Quaternion();
  for (let i = 1; i < TRAIL.length; i++) {
    const a = TRAIL[i - 1], b = TRAIL[i];
    const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz);
    const yaw = Math.atan2(-dz, dx);
    // the drop side is downhill: south (+z)
    let nx = -dz / len, nz = dx / len;
    if (nz < 0) [nx, nz] = [-nx, -nz];
    const n = Math.floor(len / 0.55);
    q.setFromAxisAngle(up, yaw);
    const flight: THREE.Vector3[] = [];
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = a[0] + dx * t, z = a[2] + dz * t, y = trailHeight(z);
      // the turns are landings of their own: the steps stop at their edge
      if (onLanding(x, z, 0.3)) continue;
      treads.push(m.compose(p.set(x, y - 0.59, z), q, s).clone());
      flight.push(new THREE.Vector3(x, y, z));
    }
    // the parapet: one sloped wall along the flight, from its first step to its last
    const f0 = flight[0], f1 = flight[flight.length - 1];
    const run = Math.hypot(f1.x - f0.x, f1.z - f0.z), rise = f1.y - f0.y;
    const wall = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(Math.hypot(run, rise) + 0.6, 1.4, 0.26)), wallStone);
    wall.quaternion.copy(q).multiply(tilt.setFromAxisAngle(along, Math.atan2(rise, run)));
    wall.position.set((f0.x + f1.x) / 2 + nx * 0.95, (f0.y + f1.y) / 2 - 0.2, (f0.z + f1.z) / 2 + nz * 0.95);
    group.add(wall);
  }
  for (const [x, y, z] of TRAIL.slice(1, -1)) {
    const pad = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(LANDING.hx * 2 + 0.1, 1.2, LANDING.hz * 2 + 0.1)), stepStone);
    pad.position.set(x, y - 0.6, z);
    const out = Math.sign(x);
    const side = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(0.26, 1.4, LANDING.hz * 2 + 0.36)), wallStone);
    side.position.set(x + out * (LANDING.hx + 0.18), y - 0.2, z);
    const front = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(LANDING.hx + 0.3, 1.4, 0.26)), wallStone);
    front.position.set(x + out * (LANDING.hx / 2 + 0.05), y - 0.2, z + LANDING.hz + 0.05);
    group.add(pad, side, front);
  }
  const treadMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 1.2, 1.7), stepStone, treads.length);
  treads.forEach((t, i) => treadMesh.setMatrixAt(i, t));
  treadMesh.computeBoundingSphere();
  group.add(treadMesh);
  // a lamp at the foot, at each turn, and at the top
  for (const [x, y, z] of TRAIL) {
    const lx = x + (x < 0 ? -1.3 : 1.3);
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.4, 8), metal);
    lp.position.set(lx, y + 0.7, z);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), glow.glass);
    lamp.position.set(lx, y + 1.5, z);
    group.add(lp, lamp);
    glow.lamp([lx, y + 1.5, z], 1.1, { intensity: 2.4, distance: 7 });
  }
  // a gravel path across the valley from the river to the foot of the steps
  const from = new THREE.Vector3(0, 0.012, RIVER.north - 0.2), to = new THREE.Vector3(TRAIL[0][0], 0.012, TRAIL[0][2]);
  const walk = new THREE.Mesh(uvMetres(new THREE.PlaneGeometry(1.7, from.distanceTo(to) + 1).rotateX(-Math.PI / 2)), surface("gravel", { color: "#cfc4ae", tile: 0.9 }));
  walk.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
  walk.position.copy(from).add(to).multiplyScalar(0.5);
  group.add(walk);

  // ---------- the marker at the back gate ----------
  const marker = new THREE.Group();
  marker.position.set(BACK_GATE.x + 2.4, 0, PLOT.z0 - 1.4);
  const stele = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.22), stone);
  stele.position.y = 0.55;
  const words = sign([{ text: "To the Stoa", font: "600 96px 'Instrument Sans', sans-serif", color: "#3b342c", y: 0.42 }, { text: "through the river and up the mountain", font: "500 46px 'Instrument Sans', sans-serif", color: "#6b5f50", y: 0.74 }], 0.8, 0.42, "#ece2cf", 768);
  words.position.set(0, 0.72, 0.115);
  marker.add(stele, words);
  marker.rotation.y = -0.5;
  group.add(marker);
  hot(ctx, marker, "To the Stoa", "Walk through the river and up the mountain to the Stoa, the porch of the Stoic philosophers.", { spot: "stoa" });

  // ---------- the Stoa ----------
  const Y = LEDGE_Y;
  const W = STOA.half * 2 + 1.4;
  const base = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(W, 0.45, 7.4)), marble);
  base.position.set(0, Y - 0.225, STOA.z);
  group.add(base);
  // two steps up along its open front
  for (const [k, d] of [[1, 0.3], [2, 0.6]]) {
    const step = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(W + 0.6 * k, 0.45 - 0.15 * k, 0.3)), marble);
    step.position.set(0, Y - 0.225 - 0.075 * k, STOA.front + 0.55 + d - 0.3);
    group.add(step);
  }
  // the back and end walls, plastered and painted a deep ochre inside, sandstone outside
  const back = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(W, 4.6, 0.6)), stone);
  back.position.set(0, Y + 2.3, STOA.back - 0.3);
  group.add(back);
  for (const sx of [-1, 1]) {
    const end = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(0.6, 4.6, 6.4)), stone);
    end.position.set(sx * (W / 2 - 0.3), Y + 2.3, STOA.z - 0.3);
    group.add(end);
  }
  // the colonnade: Doric columns with a slight taper, a plain capital, the beam across their tops
  for (const [x, z] of COLUMNS) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.35, 3.9, 20), marble);
    col.position.set(x, Y + 1.95, z);
    const echinus = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.18, 20), marble);
    echinus.position.set(x, Y + 3.99, z);
    const abacus = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.86), marble);
    abacus.position.set(x, Y + 4.16, z);
    group.add(col, echinus, abacus);
  }
  const beam = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(W, 0.75, 1.0)), marble);
  beam.position.set(0, Y + 4.6, STOA.front);
  group.add(beam);
  // the ceiling and a tiled roof sloping down to the front
  const ceiling = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(W, 0.2, 6.6)), stone);
  ceiling.position.set(0, Y + 4.65, STOA.z - 0.3);
  group.add(ceiling);
  // a plain frieze over the beam, and the roof resting on it, falling to the front (a single pitch, as stoas had)
  const frieze = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(W, 0.5, 0.95)), marble);
  frieze.position.set(0, Y + 5.225, STOA.front);
  group.add(frieze);
  const PITCH = 0.16, roofFront = STOA.front + 0.2, roofDepth = 7.8;
  const roof = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(W + 0.8, 0.18, roofDepth)), roofMat);
  roof.rotation.x = PITCH;
  roof.position.set(0, Y + 5.5 + (roofDepth / 2) * Math.sin(PITCH), roofFront - (roofDepth / 2) * Math.cos(PITCH));
  group.add(roof);
  // the walls carried up under the roof: the back to its height there, the ends as wedges following its slope
  const under = (z: number) => Y + 5.41 + (roofFront - z) * Math.tan(PITCH);
  const backTop = under(STOA.back - 0.6);
  const backUp = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(W, backTop - (Y + 4.6), 0.6)), stone);
  backUp.position.set(0, (Y + 4.6 + backTop) / 2, STOA.back - 0.3);
  group.add(backUp);
  const z0 = STOA.z - 0.3 + 3.2, z1 = STOA.z - 0.3 - 3.2;
  const wedge = new THREE.Shape([new THREE.Vector2(-z0, Y + 4.6), new THREE.Vector2(-z1, Y + 4.6), new THREE.Vector2(-z1, under(z1)), new THREE.Vector2(-z0, under(z0))]);
  for (const sx of [-1, 1]) {
    const g = new THREE.ExtrudeGeometry(wedge, { depth: 0.6, bevelEnabled: false }).rotateY(Math.PI / 2);
    const end = new THREE.Mesh(uvMetres(g), stone);
    end.position.x = sx * (W / 2 - 0.3) - 0.3;
    group.add(end);
  }

  // the bays: a herm and a painted panel each, and E reads the line
  STOA.herms.forEach((hx, i) => {
    const b = STOA_BAYS[i];
    if (!b) return;
    const bay = new THREE.Group();
    const h = herm(b.author, marble);
    h.position.set(hx, Y, STOA.hermZ);
    const pnl = panel(b.text, `${b.author} · ${b.work} · tr. ${b.translator}`, 3.6, 1.7);
    pnl.position.set(hx, Y + 2.75, STOA.back + 0.02);
    bay.add(h, pnl);
    group.add(bay);
    hot(ctx, bay, b.author, `“${b.text}” ${b.work}, translated by ${b.translator}. (${b.years})${portraitNote(b.author)}`, { note: true });
  });
  // the back wall painted: a meander frieze under the ceiling, a red dado along the floor
  const inner = W - 1.2;
  const key = paintedBand("key", inner, 0.42);
  key.position.set(0, Y + 4.22, STOA.back + 0.006);
  const dado = paintedBand("dado", inner, 0.95);
  dado.position.set(0, Y + 0.475, STOA.back + 0.006);
  group.add(key, dado);
  // lanterns on the back wall between the bays
  for (const x of [-7.5, -2.5, 2.5, 7.5]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.18), glow.glass);
    l.position.set(x, Y + 2.6, STOA.back + 0.12);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.2), metal);
    bracket.position.set(x, Y + 2.85, STOA.back + 0.08);
    group.add(l, bracket);
    glow.lamp([x, Y + 2.6, STOA.back + 0.15], 1.2, { intensity: 3, distance: 8 });
  }
  // the plaque at the west end, where the trail arrives
  const plaque = new THREE.Group();
  const block = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 0.3), stone);
  block.position.y = 0.5;
  const text = sign(
    [{ text: STOA_PLAQUE.title, font: "600 84px 'Instrument Sans', sans-serif", color: "#3b342c", y: 0.2 }, ...wrap(STOA_PLAQUE.text, 52).map((t, i) => ({ text: t, font: "500 34px 'Instrument Sans', sans-serif", color: "#4b4237", y: 0.4 + i * 0.11 }))],
    1.1, 0.82, "#ece2cf", 768,
  );
  text.position.set(0, 0.55, 0.16);
  plaque.add(block, text);
  plaque.position.set(-6.5, Y, STOA.front + 1.6);
  plaque.rotation.y = 0.35;
  group.add(plaque);
  hot(ctx, plaque, STOA_PLAQUE.title, STOA_PLAQUE.text, { note: true });

  group.add(glow.build());
  group.traverse((o) => o.layers.enable(1));
  return {
    group,
    lights: glow.lights,
    update() {},
    onPreset(pr: Preset) {
      glow.set(pr.cityLights);
    },
  };
}
