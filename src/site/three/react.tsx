import { useEffect, useRef, type MutableRefObject } from "react";
import { House, type View } from "../house/House";
import { VIEW_KEY } from "../Layout";
import { Mini, type MiniKind } from "./Mini";
import { bootDone, bootProgress, bootShow } from "../boot";

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

type HouseProps = {
  className?: string;
  api: MutableRefObject<House | null>;
  callbacks: ConstructorParameters<typeof House>[1];
  /** Where to stand when coming back from a page. */
  start?: View;
};

export default function HouseCanvas({ className, api, callbacks, start }: HouseProps) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef(callbacks);
  cb.current = callbacks;

  useEffect(() => {
    if (!host.current || !webglAvailable()) return bootDone();
    let cancelled = false;
    let raf = 0;
    bootShow();
    // canvas textures draw text, so wait for the web fonts first
    document.fonts.ready.then(() => {
      if (cancelled || !host.current) return;
      api.current = new House(host.current, {
        onHover: (...a) => cb.current.onHover(...a),
        onSpot: (s) => cb.current.onSpot(s),
        onAction: (a, l, b, d) => cb.current.onAction(a, l, b, d),
        onTour: (on) => cb.current.onTour(on),
        onRoom: (r) => cb.current.onRoom(r),
        onLost: () => cb.current.onLost(),
        onRestored: () => cb.current.onRestored?.(),
        onLoading: (t) => cb.current.onLoading?.(t),
        onHeading: (t) => cb.current.onHeading?.(t),
        onAim: (a) => cb.current.onAim?.(a),
        onLock: (l) => cb.current.onLock?.(l),
        onHold: (p) => cb.current.onHold?.(p),
      }, start);
      // fade in once every room is compiled and the photos you see first are up
      const el = host.current;
      const house = api.current;
      const tick = () => {
        bootProgress(house.loadProgress());
        raf = requestAnimationFrame(tick);
      };
      tick();
      house.ready.then(() => {
        cancelAnimationFrame(raf);
        if (cancelled) return;
        el.classList.add("house-ready");
        bootDone();
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      if (api.current) sessionStorage.setItem(VIEW_KEY, JSON.stringify(api.current.view()));
      api.current?.dispose();
      api.current = null;
    };
    // start only matters on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  return <div ref={host} className={className} />;
}

export function MiniCanvas({ kind, className }: { kind: MiniKind; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(kind);
  useEffect(() => {
    if (!host.current || !webglAvailable()) return;
    let mini: Mini | null = null;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (!cancelled && host.current) mini = new Mini(host.current, JSON.parse(key));
    });
    return () => {
      cancelled = true;
      mini?.dispose();
    };
  }, [key]);
  return <div ref={host} className={className} aria-hidden="true" />;
}
