import { useEffect, useRef, type MutableRefObject } from "react";
import { House, type View } from "../house/House";
import { VIEW_KEY } from "../Layout";
import { Mini, type MiniKind } from "./Mini";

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
    if (!host.current || !webglAvailable()) return;
    let cancelled = false;
    // canvas textures draw text, so wait for the web fonts first
    document.fonts.ready.then(() => {
      if (cancelled || !host.current) return;
      api.current = new House(host.current, {
        onHover: (...a) => cb.current.onHover(...a),
        onSpot: (s) => cb.current.onSpot(s),
        onAction: (a, l, b) => cb.current.onAction(a, l, b),
        onTour: (on) => cb.current.onTour(on),
        onRoom: (r) => cb.current.onRoom(r),
        onLost: () => cb.current.onLost(),
        onLoading: (t) => cb.current.onLoading?.(t),
      }, start);
      // fade in once every room is compiled and the photos you see first are up
      const el = host.current;
      api.current.ready.then(() => !cancelled && el.classList.add("house-ready"));
    });
    return () => {
      cancelled = true;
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
