// The loading screen: a spinning record and a brass bar, written into index.html so it shows the moment the page
// arrives, before any script runs, and taken away when the house fades in (or at once on any other page). While the
// house builds it can hold up the page for a second or two: the record spins and the bar's shine sweeps on the
// compositor, so neither stops moving while it does.

/** How full the bar is: a sliver from the start, the first rooms' files up to 85%, and the last stretch while the
 * house compiles its shaders and puts up the photos you see first. */
export function loadFraction(files: number, compiled: boolean) {
  if (compiled) return 1;
  return 0.04 + Math.min(1, Math.max(0, files)) * 0.81;
}

/** The bar only ever fills: a room's count of files can grow as more are asked for, and that must not show. */
export class Filler {
  private shown = 0;
  to(f: number) {
    return (this.shown = Math.max(this.shown, f));
  }
  reset() {
    this.shown = 0;
  }
}

const filler = new Filler();
const el = () => (typeof document === "undefined" ? null : document.getElementById("boot"));

/** Show the loading screen again (coming back to the house from a page) with the bar empty. */
export function bootShow() {
  const b = el();
  if (!b) return;
  filler.reset();
  b.style.setProperty("--boot", "0.04");
  b.classList.remove("boot-done");
}

export function bootProgress(f: number) {
  el()?.style.setProperty("--boot", filler.to(f).toFixed(3));
}

/** Fill the bar and fade the screen out. */
export function bootDone() {
  const b = el();
  if (!b) return;
  b.style.setProperty("--boot", "1");
  b.classList.add("boot-done");
}
