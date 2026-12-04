import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

// The house's real models and surface textures (public/house, from Poly Haven, CC0). A room asks for them while
// it is built and gets something to place at once: an empty group that fills when the model arrives, or a material
// that gets its maps. Each request is filed under the room being built, so the house knows when a room is ready
// (everything it asked for arrived, or failed) and can keep that room's door shut until then.

export type Loader = { model: (url: string) => Promise<THREE.Object3D>; texture: (url: string) => Promise<THREE.Texture> };

type Req = { run: () => Promise<void>; started: boolean; settled: boolean; done: Promise<void>; finish: () => void };

export type ModelOpts = {
  /** scale the model so it is this tall (m); by default it keeps its real size. Either way it stands on its base. */
  height?: number;
  /** casts and receives the sun's shadow (default true) */
  shadow?: boolean;
  /** drawn in this material instead of the file's own (a scan that carries no colour) */
  material?: THREE.Material;
};

export type SurfaceOpts = {
  /** tint over the texture's own colour (default white: the photo's colour) */
  color?: THREE.ColorRepresentation;
  /** how many metres one copy of the texture covers, on UVs in metres (default 1) */
  tile?: number;
  roughness?: number;
  normal?: number;
  /** only the bumps and the roughness: the colour comes from `color` (or vertex colours), not the photo */
  bumpsOnly?: boolean;
};

const MAPS = ["diff", "nor", "rough"] as const;

export class Assets {
  private current: string | null = null;
  private reqs = new Map<string, Req[]>();
  private cache = new Map<string, Promise<unknown>>();
  /** scopes already started: what they ask for from now on loads at once */
  private live = new Set<string>();

  constructor(
    private loader: Loader,
    private base = "/house/",
    /** makes a model's or surface's picture smaller (phones); applied once per file, as it arrives */
    private shrink: (image: unknown) => unknown = (i) => i,
  ) {}

  private small(t: THREE.Texture | null | undefined) {
    if (!t?.image) return;
    const s = this.shrink(t.image);
    if (s !== t.image) {
      t.image = s;
      t.needsUpdate = true;
    }
  }

  /** Run `fn` with every request it makes filed under `id` (a room, or "outside"/"skin"). */
  scope<T>(id: string, fn: () => T): T {
    const prev = this.current;
    this.current = id;
    if (!this.reqs.has(id)) this.reqs.set(id, []);
    try {
      return fn();
    } finally {
      this.current = prev;
    }
  }

  private fetch<T>(url: string, load: (u: string) => Promise<T>): Promise<T> {
    let p = this.cache.get(url) as Promise<T> | undefined;
    if (!p) {
      p = load(url);
      this.cache.set(url, p);
    }
    return p;
  }

  private request(work: () => Promise<void>) {
    const id = this.current ?? "outside";
    let finish = () => {};
    const done = new Promise<void>((ok) => (finish = ok));
    const req: Req = { run: work, started: false, settled: false, done, finish };
    if (!this.reqs.has(id)) this.reqs.set(id, []);
    this.reqs.get(id)!.push(req);
    if (this.live.has(id)) this.run(req);
    return req;
  }

  /** A model from public/house/models, placed by moving the returned group. Empty until it loads. */
  model(name: string, opts: ModelOpts = {}): THREE.Group {
    const g = new THREE.Group();
    g.name = `model:${name}`;
    this.request(async () => {
      const src = await this.fetch(`${this.base}models/${name}.glb`, (u) => this.loader.model(u).then((m) => this.shrinkModel(m)));
      const copy = src.clone(true);
      const shadow = opts.shadow ?? true;
      copy.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = shadow;
          o.receiveShadow = shadow;
          if (opts.material) (o as THREE.Mesh).material = opts.material;
        }
      });
      if (opts.height) {
        const h = new THREE.Box3().setFromObject(copy).getSize(new THREE.Vector3()).y;
        if (h > 0) copy.scale.multiplyScalar(opts.height / h);
      }
      // stand it on its base, so it sits on whatever the group is placed on
      copy.position.y -= new THREE.Box3().setFromObject(copy).min.y;
      g.add(copy);
    });
    return g;
  }

  /** A real surface from public/house/tex: colour, normal and roughness maps, tiled in metres. */
  surface(name: string, o: SurfaceOpts = {}): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ color: o.color ?? "#ffffff", roughness: o.roughness ?? 1 });
    m.name = `surface:${name}`;
    m.userData.surface = `${name}|${o.tile ?? 1}|${o.normal ?? 1}${o.bumpsOnly ? "|bumps" : ""}`;
    const repeat = 1 / (o.tile ?? 1);
    MAPS.filter((k) => !(o.bumpsOnly && k === "diff")).forEach((k) =>
      this.request(async () => {
        const src = await this.fetch(`${this.base}tex/${name}_${k}.webp`, (u) =>
          this.loader.texture(u).then((t) => (this.small(t), t)),
        );
        const t = src.clone();
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(repeat, repeat);
        t.anisotropy = 4;
        if (k === "diff") {
          t.colorSpace = THREE.SRGBColorSpace;
          m.map = t;
        } else if (k === "nor") {
          m.normalMap = t;
          m.normalScale.setScalar(o.normal ?? 1);
        } else m.roughnessMap = t;
        t.needsUpdate = true;
        m.needsUpdate = true;
      }),
    );
    return m;
  }

  /**
   * A picture from public/house/tex, as a texture you can use at once: it has no image (draws nothing) until the
   * file arrives, and the shaders that use it do not change when it does.
   */
  texture(file: string): THREE.Texture {
    const t = new THREE.Texture();
    t.colorSpace = THREE.SRGBColorSpace;
    this.request(async () => {
      const src = await this.fetch(`${this.base}tex/${file}`, this.loader.texture);
      t.image = src.image;
      t.needsUpdate = true;
    });
    return t;
  }

  /**
   * A model planted many times (a hedge of shrubs, a bed of flowers): one instanced mesh per part of the model,
   * each copy placed by `at`. Empty until the model loads.
   */
  instances(name: string, at: THREE.Matrix4[], opts: { shadow?: boolean } = {}): THREE.Group {
    const g = new THREE.Group();
    g.name = `instances:${name}`;
    this.request(async () => {
      const src = await this.fetch(`${this.base}models/${name}.glb`, (u) => this.loader.model(u).then((m) => this.shrinkModel(m)));
      src.updateMatrixWorld(true);
      src.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const part = new THREE.InstancedMesh(unpacked(mesh.geometry).applyMatrix4(mesh.matrixWorld), mesh.material, at.length);
        at.forEach((m, i) => part.setMatrixAt(i, m));
        part.computeBoundingSphere();
        part.castShadow = part.receiveShadow = opts.shadow ?? true;
        g.add(part);
      });
    });
    return g;
  }

  private shrinkModel(m: THREE.Object3D) {
    const seen = new Set<THREE.Texture>();
    m.traverse((o) => {
      const mats = (o as THREE.Mesh).material;
      (Array.isArray(mats) ? mats : mats ? [mats] : []).forEach((mt) =>
        Object.values(mt).forEach((v) => {
          if ((v as THREE.Texture)?.isTexture && !seen.has(v)) {
            seen.add(v);
            this.small(v);
          }
        }),
      );
    });
    return m;
  }

  /** Forget every request (a house was taken down): its groups and materials can go; fetched files stay cached. */
  clear() {
    this.reqs.clear();
    this.live.clear();
  }

  private run(r: Req) {
    if (r.started) return;
    r.started = true;
    r.run()
      .catch((e) => console.warn("house asset failed", e))
      .finally(() => {
        r.settled = true;
        r.finish();
      });
  }

  /**
   * Begin loading these scopes (nothing loads before this). A scope started before it is built loads each file
   * the moment it is asked for, so the downloads run while the rest of the house is still being built.
   */
  start(ids: string[]) {
    ids.forEach((id) => {
      this.live.add(id);
      (this.reqs.get(id) ?? []).forEach((r) => this.run(r));
    });
  }

  /** Resolves when everything `id` asked for has loaded or failed, or after `capMs` if given (a fetch that stalls). */
  ready(id: string, capMs?: number): Promise<void> {
    const all = Promise.all((this.reqs.get(id) ?? []).map((r) => r.done)).then(() => {});
    return capMs === undefined ? all : Promise.race([all, new Promise<void>((ok) => setTimeout(ok, capMs))]);
  }

  /** 0..1: how much of what `id` asked for has settled. */
  progress(id: string) {
    const list = this.reqs.get(id) ?? [];
    return list.length ? list.filter((r) => r.settled).length / list.length : 1;
  }
}

/**
 * A copy of `geo` with every attribute as plain floats. Compressed models keep positions and normals as small
 * integers scaled by their node; moving the node's transform into the geometry needs the real values.
 */
function unpacked(geo: THREE.BufferGeometry) {
  const out = geo.clone();
  for (const [name, a] of Object.entries(geo.attributes)) {
    if (a.array instanceof Float32Array && !a.normalized && !(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) continue;
    const f = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a.getComponent(i, k);
    out.setAttribute(name, new THREE.BufferAttribute(f, a.itemSize));
  }
  return out;
}

function realLoader(): Loader {
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const tex = new THREE.TextureLoader();
  return {
    model: (url) => gltf.loadAsync(url).then((g) => g.scene),
    texture: (url) => tex.loadAsync(url),
  };
}

/**
 * On phones, pictures of models and surfaces at most `max` px a side: drawn smaller onto a canvas (a canvas keeps the
 * texture's own flipY, so nothing turns over). Saves about 110 MB of GPU memory once every room is in.
 */
export function shrinkTo(max: number) {
  return (img: unknown) => {
    const i = img as { width: number; height: number };
    if (!i?.width || Math.max(i.width, i.height) <= max) return img;
    const k = max / Math.max(i.width, i.height);
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(i.width * k));
    c.height = Math.max(1, Math.round(i.height * k));
    c.getContext("2d")!.drawImage(img as CanvasImageSource, 0, 0, c.width, c.height);
    return c;
  };
}

let shared: Assets | null = null;
/** The house's asset store (made on first use, so tests that never load anything need no loader). */
export function houseAssets() {
  const phone = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  return (shared ??= new Assets(realLoader(), "/house/", phone ? shrinkTo(256) : undefined));
}
export const model = (name: string, opts?: ModelOpts) => houseAssets().model(name, opts);
export const surface = (name: string, o?: SurfaceOpts) => houseAssets().surface(name, o);
export const texture = (file: string) => houseAssets().texture(file);
export const instances = (name: string, at: THREE.Matrix4[], opts?: { shadow?: boolean }) => houseAssets().instances(name, at, opts);

/** Multiply a geometry's UVs (a plane's run 0..1): pass its size in metres to get UVs in metres. */
export function uvTimes(geo: THREE.BufferGeometry, su: number, sv: number): THREE.BufferGeometry {
  const uv = geo.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geo;
}

/** Rescale a BoxGeometry's UVs so one UV unit is one metre on every face (so a texture tiles at its real size),
 * shifted by (du, dv) metres so neighbouring pieces of one wall line up. */
export function uvMetres(geo: THREE.BufferGeometry, du = 0, dv = 0): THREE.BufferGeometry {
  const p = (geo as THREE.BoxGeometry).parameters;
  if (!p || p.width === undefined) return geo;
  const { width: w, height: h, depth: d } = p;
  // per face (+x, -x, +y, -y, +z, -z): the face's u and v extents
  const size: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  const uv = geo.getAttribute("uv");
  const per = uv.count / 6;
  for (let f = 0; f < 6; f++)
    for (let i = f * per; i < (f + 1) * per; i++) uv.setXY(i, uv.getX(i) * size[f][0] + du, uv.getY(i) * size[f][1] + dv);
  uv.needsUpdate = true;
  return geo;
}
