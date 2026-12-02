import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { detailLayer, mergeStatic } from "./bake";

const meshes = (root: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => (o as THREE.Mesh).isMesh && out.push(o as THREE.Mesh));
  return out;
};

describe("mergeStatic", () => {
  it("merges meshes that share a material into one, in the same place", () => {
    const root = new THREE.Group();
    root.position.set(10, 0, 0);
    const wood = new THREE.MeshStandardMaterial();
    const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), wood);
    a.position.set(0, 0, 0);
    const shelf = new THREE.Group();
    shelf.position.set(0, 2, 0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), wood);
    b.position.set(3, 0, 0);
    shelf.add(b);
    root.add(a, shelf);
    root.updateMatrixWorld(true);
    const before = new THREE.Box3().setFromObject(root);

    mergeStatic(root, () => false);

    const left = meshes(root);
    expect(left).toHaveLength(1);
    expect(left[0].material).toBe(wood);
    root.updateMatrixWorld(true);
    const after = new THREE.Box3().setFromObject(root);
    expect(after.min.toArray()).toEqual(before.min.toArray());
    expect(after.max.toArray()).toEqual(before.max.toArray());
  });

  it("merges unraycastable meshes only with each other, and the result stays unraycastable", () => {
    const root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial();
    const ghosts = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(), mat));
    ghosts.forEach((g) => (g.raycast = () => {}));
    const solid = new THREE.Mesh(new THREE.BoxGeometry(), mat);
    root.add(...ghosts, solid);
    root.updateMatrixWorld(true);

    mergeStatic(root, () => false);

    const left = meshes(root);
    expect(left).toHaveLength(2);
    const ray = new THREE.Raycaster(new THREE.Vector3(0.1, 0.2, 5), new THREE.Vector3(0, 0, -1)); // off the face diagonal
    expect(ray.intersectObject(root, true).map((h) => h.object)).toEqual([solid]);
  });

  it("leaves kept, transparent, mirrored and lone unraycastable meshes alone", () => {
    const root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial();
    const glass = new THREE.MeshStandardMaterial({ transparent: true });
    const kept = new THREE.Mesh(new THREE.BoxGeometry(), mat);
    const other = new THREE.Mesh(new THREE.BoxGeometry(), mat);
    const mirrored = new THREE.Mesh(new THREE.BoxGeometry(), mat);
    mirrored.scale.x = -1;
    const ghost = new THREE.Mesh(new THREE.BoxGeometry(), mat);
    ghost.raycast = () => {};
    const panes = [new THREE.Mesh(new THREE.PlaneGeometry(), glass), new THREE.Mesh(new THREE.PlaneGeometry(), glass)];
    root.add(kept, other, mirrored, ghost, ...panes);
    root.updateMatrixWorld(true);

    mergeStatic(root, (o) => o === kept);

    expect(meshes(root)).toHaveLength(6);
    expect(kept.parent).toBe(root);
    expect(mirrored.parent).toBe(root);
    expect(ghost.parent).toBe(root);
    panes.forEach((p) => expect(p.parent).toBe(root));
  });

  it("keeps meshes on different layers apart", () => {
    const root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial();
    const near = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(), mat));
    near.forEach((m) => m.layers.set(2));
    const far = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(), mat));
    root.add(...near, ...far);
    root.updateMatrixWorld(true);

    mergeStatic(root, () => false);

    const left = meshes(root);
    expect(left).toHaveLength(2);
    expect(left.map((m) => m.layers.mask).sort()).toEqual([1, 4]);
  });

  it("merges look-alike materials when told how to key them", () => {
    const root = new THREE.Group();
    const a = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: "#abc" }));
    const b = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: "#abc" }));
    const c = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: "#123" }));
    root.add(a, b, c);
    root.updateMatrixWorld(true);

    mergeStatic(root, () => false, (m) => (m as THREE.MeshStandardMaterial).color.getHexString());

    expect(meshes(root)).toHaveLength(2);
  });

  it("merges flat overlays (transparent, no depth write) with each other, but never glass", () => {
    const root = new THREE.Group();
    const shade = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const glass = new THREE.MeshStandardMaterial({ transparent: true });
    root.add(...[0, 1, 2].map(() => new THREE.Mesh(new THREE.PlaneGeometry(), shade)));
    root.add(...[0, 1].map(() => new THREE.Mesh(new THREE.PlaneGeometry(), glass)));
    root.updateMatrixWorld(true);

    mergeStatic(root, () => false);

    expect(meshes(root)).toHaveLength(3);
  });
});

describe("detailLayer", () => {
  it("moves whole small props to the layer, and leaves big ones whole", () => {
    const room = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial();
    const chair = new THREE.Group();
    chair.add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 0.9), mat), new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), mat));
    const cup = new THREE.Group();
    cup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1), mat), new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01), mat));
    cup.position.set(3, 0.8, 0);
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.17), mat);
    const door = new THREE.Group();
    door.userData.doorway = true;
    door.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), mat));
    room.add(chair, cup, book, door);

    detailLayer(room, 3, 0.45);

    chair.traverse((o) => expect(o.layers.mask).toBe(1));
    cup.traverse((o) => expect(o.layers.mask).toBe(1 << 3));
    expect(book.layers.mask).toBe(1 << 3);
    door.traverse((o) => expect(o.layers.mask).toBe(1));
  });
});
