// A fixed number of light slots shared by every lamp in the house (a fixed count keeps three.js from rebuilding its
// shaders). Each lamp keeps its slot while it is still among the nearest; a lamp that drops out fades down before
// its slot goes to the next one, and a new lamp fades up, so walking never makes a room's light jump.

export type Slot<T> = { id: T | null; level: number };

export class LightPool<T> {
  private slots: Slot<T>[];
  private wanted: T[] = [];

  /** `size` slots; a lamp takes `fade` seconds to come up or go down. */
  constructor(size: number, private fade: number) {
    this.slots = Array.from({ length: size }, () => ({ id: null, level: 0 }));
  }

  /** The lamps that should be lit, nearest first (only the first `size` can be). */
  want(ids: T[]) {
    this.wanted = ids.slice(0, this.slots.length);
  }

  /** Move every slot `dt` seconds toward what is wanted; returns the slots. */
  step(dt: number): Slot<T>[] {
    this.fill();
    const k = this.fade > 0 ? dt / this.fade : 1;
    this.slots.forEach((s) => {
      if (s.id === null) return;
      if (this.wanted.includes(s.id)) s.level = Math.min(1, s.level + k);
      else if ((s.level = Math.max(0, s.level - k)) === 0) s.id = null;
    });
    return this.slots;
  }

  /** Jump straight to what is wanted, with no fades. */
  settle() {
    this.slots.forEach((s) => {
      if (s.id !== null && !this.wanted.includes(s.id)) s.id = null;
    });
    this.fill();
    this.slots.forEach((s) => (s.level = s.id === null ? 0 : 1));
  }

  /** Give each free slot a wanted lamp that has no slot yet. */
  private fill() {
    const placed = new Set(this.slots.map((s) => s.id));
    const waiting = this.wanted.filter((id) => !placed.has(id));
    this.slots.forEach((s) => {
      if (s.id === null && waiting.length) {
        s.id = waiting.shift()!;
        s.level = 0;
      }
    });
  }
}
