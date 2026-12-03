import { afterEach, describe, expect, it, vi } from "vitest";
import { photoOwner, photoPlane, photos, plant, tickPhotos, type Lazy } from "./kit";
import * as THREE from "three";

/** A fake Image whose decode() resolves, and a fake canvas, so photoPlane runs in node. */
function stubBrowser(made: { crossOrigin: string | null }[] = []) {
  vi.stubGlobal(
    "Image",
    class {
      crossOrigin: string | null = null;
      src = "";
      decoding = "";
      naturalWidth = 400;
      naturalHeight = 300;
      constructor() {
        made.push(this);
      }
      decode() {
        return Promise.resolve();
      }
    },
  );
  vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) }) });
}

const colorOf = (m: THREE.Mesh) => (m.material as THREE.MeshStandardMaterial).color.getHexString();

describe("photoPlane", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks for photos with CORS, so a photo from another site can go on the GPU", async () => {
    // without crossOrigin the canvas it is drawn into is tainted and WebGL refuses it: the frame stays black
    const made: { crossOrigin: string | null }[] = [];
    stubBrowser(made);
    const lazy: Lazy[] = [];
    photoPlane("https://images.unsplash.com/photo-1?w=700", 1, 1, lazy);
    await lazy[0].load();
    expect(made).toHaveLength(1);
    expect(made[0].crossOrigin).toBe("anonymous");
  });

  it("shows a photo made outside any house at full colour at once (the page-header minis run no fade loop)", async () => {
    stubBrowser();
    const lazy: Lazy[] = [];
    const m = photoPlane("/a.jpg", 1, 1, lazy);
    await lazy[0].load();
    expect((m.material as THREE.MeshStandardMaterial).map?.image).toBeTruthy();
    expect(colorOf(m)).toBe("ffffff");
  });

  it("fades a house's photo up through that house's own tick", async () => {
    stubBrowser();
    const uploads: unknown[] = [];
    const owner = photoOwner((t) => uploads.push(t), 1024);
    photos.owner = owner;
    const lazy: Lazy[] = [];
    const m = photoPlane("/a.jpg", 1, 1, lazy);
    photos.owner = photos.plain;
    await lazy[0].load();
    expect(uploads).toHaveLength(1);
    expect(colorOf(m)).not.toBe("ffffff");
    tickPhotos(owner, 10);
    tickPhotos(owner, 11);
    expect(colorOf(m)).toBe("ffffff");
  });

  it("uploads nothing for a photo that arrives after its house is gone", async () => {
    stubBrowser();
    const uploads: unknown[] = [];
    const owner = photoOwner((t) => uploads.push(t), 1024);
    photos.owner = owner;
    const lazy: Lazy[] = [];
    const m = photoPlane("/a.jpg", 1, 1, lazy);
    photos.owner = photos.plain;
    owner.disposed = true;
    await lazy[0].load();
    expect(uploads).toHaveLength(0);
    expect(((m.material as THREE.MeshStandardMaterial).map?.image as { width: number }).width).toBe(1); // still the placeholder
  });
});

describe("shell surfaces", () => {
  it("tiles a wall's texture in metres: a 6 m wall shows 6 UV units along it", async () => {
    const { shell } = await import("./kit");
    const mat = new THREE.MeshStandardMaterial();
    const g = shell({ x0: 0, x1: 6, z0: 0, z1: 4, y0: 0, h: 3, wall: mat, floor: mat, walls: ["s"] });
    const box = (c: THREE.Object3D) => (c as THREE.Mesh).geometry as THREE.BoxGeometry;
    const wall = g.children.find((c) => box(c).parameters?.width === 6 && box(c).parameters.height === 3) as THREE.Mesh;
    const uv = wall.geometry.getAttribute("uv");
    const us = [16, 17, 18, 19].map((i) => uv.getX(i)); // the +z face
    expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(6);
  });
});

describe("plant", () => {
  it("is a real potted plant of the named kind, standing on the floor", () => {
    const p = plant("urn", 1.2);
    expect(p.children[0].name).toBe("model:plant-urn");
    expect(p.children[0].position.y).toBe(0);
    expect(plant("aloe", 0.3).children[0].name).toBe("model:plant-aloe");
  });
});

describe("doorLeaf", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("leaves bare walnut untinted, as on the furniture: the wood picture already carries its dark colour (tinting it again made the front door black)", async () => {
    // a canvas whose 2d context takes any drawing call
    const ctx: unknown = new Proxy({}, { get: (_t, k) => (k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
    vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
    const { doorLeaf } = await import("./kit");
    const door = doorLeaf(1.3, 2.5);
    const woods: THREE.MeshStandardMaterial[] = [];
    door.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.map) woods.push(m);
    });
    expect(woods.length).toBeGreaterThan(0);
    // the leaf itself untinted; the raised panels the same wood at most a shade darker
    expect(woods.some((m) => m.color.getHexString() === "ffffff")).toBe(true);
    woods.forEach((m) => expect(m.color.getHSL({ h: 0, s: 0, l: 0 }).l).toBeGreaterThan(0.5));
    // nothing on it but the brass handle is a flat colour (the old panels were a flat near-black)
    door.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.color && !m.map) expect(m.metalness).toBeGreaterThan(0.5);
    });
  });
});
