import * as THREE from "three";
import { makeCredenza, makeLamp, makeSpeaker, makeTurntable } from "../../three/objects";
import { palette } from "../../three/textures";
import { M, box, contactShadow, framed, plant, shell, sign, sofa, table, type Lazy } from "../kit";
import { EYE, ROOMS } from "../plan";
import { hot, onWall, dressOpenings, type Ctx, type Room } from "./shared";

// ---------------- living room: community (Delhi Devs colours) ----------------
export function buildLiving(ctx: Ctx): Room {
  const g = new THREE.Group();
  const lazy: Lazy[] = [];
  const brown = M.std("#2a1914", 0.95);
  g.add(shell({ ...ROOMS.living, wall: brown, ceiling: M.std("#20130f"), skirting: M.std("#F26B2A", 0.6), doors: ROOMS.living.openings }));
  dressOpenings(g, ROOMS.living);
  // orange stripe, a nod to delhidevs.com
  box(3.5, 0.06, 0.02, M.std("#F26B2A", 0.5), [-5.75, 2.75, -4.93], g);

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
  // two blocks of four either side of the front window (x -6.55..-4.95)
  const slots: [number, number][] = [[-8.05, 1.95], [-7.1, 1.95], [-8.05, 1.02], [-7.1, 1.02], [-4.4, 1.95], [-3.45, 1.95], [-4.4, 1.02], [-3.45, 1.02]];
  gallery.forEach(([url, w0, h0], i) => {
    const k = Math.min(1, 0.86 / w0, 0.78 / h0);
    const [x, y] = slots[i];
    const f = framed(url, w0 * k, h0 * k, lazy, "black");
    onWall(f, "s", x, y, 2.93);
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
    door: { inside: [-3.3, EYE, 0.5], outside: [-1.7, EYE, 0.5] },
    update: (_t, dt, beat) => {
      tt.record.rotation.y -= dt * (beat > 0 ? 3.5 : 1.2);
      woofers.forEach((w, i) => w.scale.setScalar(1 + beat * (i % 2 ? 0.06 : 0.12)));
    },
  };
}

/** Warm light fading out across the floor from under a door. */
