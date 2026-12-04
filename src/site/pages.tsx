import { lazy, Suspense, useEffect, useRef, useState, type MutableRefObject } from "react";
import { REMINDER_KEY, dayKey, reminderFor, shouldShowToday, type Reminder } from "./stoic";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Cloud, CloudLightning, CloudRain, CloudSun, Crosshair, Gamepad2, Hand, Mouse, Moon, Sun, Sunset, Pause, Play, SkipForward } from "lucide-react";
import { HUD_KEY, START, hudShown, learn, padKey, promptLabel, showing, type Coach, type PadKey } from "./controls";
import { isPlaying, startBeat, stopBeat } from "@/lib/beat";
import { nextSong, onMusic, pauseMusic, playTitle, toggleMusic, type NowPlaying } from "@/lib/music";
import { PageHead, VIEW_KEY } from "./Layout";
import { communities, gigs, links, notes, pages, photoSrc, photos, projects, releases, studioClips, tracks, type Clip } from "./content";
import { LIGHT_KEY, readLightMode, readWeatherMode, type House, type View } from "./house/House";
import { nextMode, type LightMode } from "./house/daylight";
import { WEATHER_KEY, nextWeather, type WeatherMode, type WeatherName } from "./house/sky/weather";
import { bootDone } from "./boot";
import type { Action, RoomId, Spot } from "./house/rooms";

// The reminder for today is picked once per page load (the house page can mount more than once), saved as shown
// for the day, and not shown again in this load once its 6 s are up.
let todayPick: Reminder | null | undefined;
let todayDone = false;
function reminderToday(): Reminder | null {
  if (todayDone) return null;
  if (todayPick === undefined) {
    try {
      const now = new Date();
      todayPick = shouldShowToday(localStorage.getItem(REMINDER_KEY), now) ? reminderFor(now) : null;
      if (todayPick) localStorage.setItem(REMINDER_KEY, dayKey(now));
    } catch {
      todayPick = null;
    }
  }
  return todayPick;
}

const HouseCanvas = lazy(() => import("./three/react"));

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

// A touch stick: the knob follows the thumb inside the ring, each axis -1..1 (y down). Moves go straight to the house,
// not through React, so dragging it never re-renders the page.
function Stick({ kind, onMove, onUse, ring }: { kind: "look" | "move"; onMove: (x: number, y: number) => void; onUse: () => void; ring: boolean }) {
  const knob = useRef<HTMLSpanElement>(null);
  const origin = useRef<{ x: number; y: number; id: number } | null>(null);
  const R = 36;
  const set = (dx: number, dy: number) => {
    const len = Math.hypot(dx, dy);
    if (len > R) { dx *= R / len; dy *= R / len; }
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
    // small dead zone so a resting thumb doesn't drift
    const ax = (v: number) => (Math.abs(v) < 6 ? 0 : v / R);
    onMove(ax(dx), ax(dy));
  };
  const end = () => {
    origin.current = null;
    set(0, 0);
  };
  // hidden mid-drag (the map opened): stop
  const stop = useRef(onMove);
  stop.current = onMove;
  useEffect(() => () => stop.current(0, 0), []);
  return (
    <div
      className={`house-stick house-stick-${kind}`}
      role="presentation"
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        origin.current = { x: r.left + r.width / 2, y: r.top + r.height / 2, id: e.pointerId };
        onUse();
        e.currentTarget.setPointerCapture(e.pointerId);
        set(e.clientX - origin.current.x, e.clientY - origin.current.y);
      }}
      onPointerMove={(e) => {
        const o = origin.current;
        if (o && o.id === e.pointerId) set(e.clientX - o.x, e.clientY - o.y);
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span ref={knob} />
      <em className="stick-label" aria-hidden="true">{kind === "look" ? "Look" : "Move"}</em>
      {ring && <i className="coach-ring" aria-hidden="true" />}
    </div>
  );
}

/** A phone's first visit rings each stick until it is used. Decided once per page load (the page can mount twice). */
const CONTROLS_KEY = "house-controls-seen";
let firstPick: boolean | undefined;
function firstVisit() {
  if (firstPick === undefined) {
    try {
      firstPick = !localStorage.getItem(CONTROLS_KEY);
      localStorage.setItem(CONTROLS_KEY, "1");
    } catch {
      firstPick = true; // private mode: show it, every visit
    }
  }
  return firstPick;
}
const isTouch = () => typeof matchMedia !== "undefined" && matchMedia("(hover: none) and (pointer: coarse)").matches;
const readHud = () => {
  try {
    return hudShown(localStorage.getItem(HUD_KEY));
  } catch {
    return true;
  }
};

/**
 * A computer's controls, game style, as a strip of keycaps that light as you press them: WASD moves, the mouse looks
 * (once a click has taken it), Shift runs, E uses what the dot is on, Esc gives the mouse back.
 */
function HintStrip({ locked }: { locked: boolean }) {
  const [down, setDown] = useState<ReadonlySet<PadKey>>(new Set());
  useEffect(() => {
    const set = (e: KeyboardEvent, on: boolean) => {
      const k = padKey(e.key);
      if (!k) return;
      setDown((s) => {
        if (s.has(k) === on) return s;
        const n = new Set(s);
        if (on) n.add(k);
        else n.delete(k);
        return n;
      });
    };
    const kd = (e: KeyboardEvent) => set(e, true);
    const ku = (e: KeyboardEvent) => set(e, false);
    const clear = () => setDown(new Set());
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("blur", clear);
    };
  }, []);
  const cap = (k: PadKey, face: string) => (
    <kbd className={k === "shift" ? "cap cap-wide" : "cap"} data-on={down.has(k) || undefined}>{face}</kbd>
  );
  return (
    <div className="hint-strip" role="note" aria-label="Controls">
      <span className="hint"><span className="hint-keys">{cap("w", "W")}{cap("a", "A")}{cap("s", "S")}{cap("d", "D")}</span>Move</span>
      <span className="hint"><Mouse size={16} aria-hidden="true" />{locked ? "Look" : "Click to look"}</span>
      <span className="hint">{cap("shift", "Shift")}Run</span>
      <span className="hint"><kbd className="cap">E</kbd>Hold to use</span>
      {locked && <span className="hint"><kbd className="cap cap-wide">Esc</kbd>Free mouse</span>}
    </div>
  );
}

const LIGHT_NAME: Record<LightMode, string> = { auto: "Auto, a day every six minutes", morning: "Morning", golden: "Golden hour", night: "Night" };
const WEATHER_NAME: Record<WeatherMode, string> = { auto: "Auto, changing every minute", clear: "Clear", cloudy: "Cloudy", rain: "Rain", storm: "Storm" };
const SKY_NAME: Record<WeatherName, string> = { clear: "clear", cloudy: "cloudy", rain: "raining", storm: "a storm", clearing: "clearing" };

/** The weather now as an icon; a new one fades and turns in as the sky changes. */
function WeatherIcon({ name }: { name: WeatherName }) {
  const Icon = { clear: Sun, cloudy: Cloud, rain: CloudRain, storm: CloudLightning, clearing: CloudSun }[name];
  return <Icon key={name} className="wx-icon" size={18} aria-hidden="true" />;
}

/** The day on Auto: the sun (or the moon) on its arc over the horizon, where it is at this hour. */
function DayIcon({ hour }: { hour: number }) {
  const day = hour >= 6 && hour < 18;
  const k = ((day ? hour - 6 : (hour + 6) % 24) / 12) * Math.PI; // 0 rising in the east, π setting
  const x = 12 - Math.cos(k) * 8, y = 16 - Math.sin(k) * 9;
  return (
    <svg className="day-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M2 18h20" />
      <path d="M4 18a8 8 0 0 1 16 0" strokeDasharray="1.5 3" opacity=".5" />
      {day ? <circle cx={x} cy={y} r="3" fill="currentColor" /> : <path d={`M${x + 2.6} ${y - 1.2}a3 3 0 1 1 -2.2 -2.6a2.3 2.3 0 0 0 2.2 2.6z`} fill="currentColor" />}
    </svg>
  );
}

// ---------------- Home ----------------
export function Home() {
  const api = useRef<House | null>(null);
  const { state } = useLocation();
  // came back from a page: stand where the visitor left
  const [start] = useState<View | undefined>(() => {
    if (!(state as { back?: boolean } | null)?.back) return undefined;
    try {
      return JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? "null") ?? undefined;
    } catch {
      return undefined;
    }
  });
  const [room, setRoom] = useState<RoomId>(start?.room ?? "hall");
  const [hover, setHover] = useState<{ label: string; blurb: string; x: number; y: number } | null>(null);
  const [card, setCard] = useState<{ title: string; text: string; page?: string; href?: string; cta?: string } | null>(null);
  const [touring, setTouring] = useState(false);
  const [lost, setLost] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [heading, setHeading] = useState<string | null>(null);
  const [map, setMap] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [song, setSong] = useState<NowPlaying>(null);
  useEffect(() => onMusic(setSong), []);
  // the on-screen controls: keycaps on a computer, two sticks on a phone; hidden or shown from the bar
  const [touch] = useState(isTouch);
  const [hud, setHud] = useState(readHud);
  const toggleHud = () => {
    setHud(!hud);
    try {
      localStorage.setItem(HUD_KEY, hud ? "0" : "1");
    } catch {
      /* private mode: just for this visit */
    }
  };
  const [coach, setCoach] = useState<Coach>(() => (firstVisit() ? START : { ...START, open: false }));
  // game style: what the dot in the middle is on, and whether a computer's mouse is taken for looking
  const [aim, setAim] = useState<{ verb: string; label: string; action: Action } | null>(null);
  // holding E (or the phone's button) fills a ring round the dot and a bar under the prompt
  const [hold, setHold] = useState(0);
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const shownHold = reduced ? Math.floor(hold * 4) / 4 : hold;
  const aimLabel = aim ? promptLabel(aim.action, aim.label, pages) : "";

  const navigate = useNavigate();
  const [locked, setLocked] = useState(false);
  // a phone's tour drives the camera: the sticks and the dot step aside so the card can sit low and the room shows
  const controls = hud && !(touch && touring);
  const tried = (what: "look" | "stick") => setCoach((c) => (c.open ? learn(c, what) : c));
  const rings = showing(coach);
  // a stoic reminder for today: on the first visit of each local day it shows for 6 s
  const [today, setToday] = useState<Reminder | null>(reminderToday);
  useEffect(() => {
    if (!today) return;
    const id = window.setTimeout(() => {
      todayDone = true;
      setToday(null);
    }, 6000);
    return () => window.clearTimeout(id);
  }, [today]);
  const bar = useRef<HTMLElement>(null);
  // outside light: Auto follows the visitor's clock; the choice is kept on this device
  const [light, setLight] = useState<LightMode>(readLightMode);
  const changeLight = () => {
    const m = nextMode(light);
    setLight(m);
    try {
      localStorage.setItem(LIGHT_KEY, m);
    } catch {
      // private mode: the choice lasts for this visit only
    }
    api.current?.setLightMode(m);
  };
  // the weather: Auto runs its loop (a step a minute); the button can hold one state, kept on this device
  const [weather, setWeather] = useState<WeatherMode>(readWeatherMode);
  const changeWeather = () => {
    const m = nextWeather(weather);
    setWeather(m);
    try {
      localStorage.setItem(WEATHER_KEY, m);
    } catch {
      // private mode: the choice lasts for this visit only
    }
    api.current?.setWeather(m);
  };
  // what the sky is doing now, for the two buttons' icons (read from the house twice a second)
  const [sky, setSky] = useState<{ hour: number; name: WeatherName }>({ hour: 12, name: "clear" });
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = api.current?.sky();
      if (s) setSky((o) => (o.name === s.weather.name && Math.abs(o.hour - s.hour) < 0.1 ? o : { hour: s.hour, name: s.weather.name }));
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  // while touring, the card's bar shows how long until the next stop (read straight from the house, no re-renders)
  useEffect(() => {
    if (!touring) return;
    let raf = 0;
    const tick = () => {
      if (bar.current) bar.current.style.transform = `scaleX(${api.current?.tourLeft() ?? 0})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [touring]);

  useEffect(
    () => () => {
      stopBeat();
      pauseMusic();
    },
    [],
  );

  // the speakers' beat and the records never play over each other
  const toggleBeat = () => {
    if (isPlaying()) stopBeat();
    else {
      pauseMusic();
      startBeat();
    }
    setPlaying(isPlaying());
  };
  const music = () => {
    stopBeat();
    setPlaying(false);
    void toggleMusic();
  };

  const callbacks = {
    onHover: (h: { label: string; blurb: string } | null, x: number, y: number) => setHover(h ? { ...h, x, y } : null),
    onSpot: (s: Spot | null) => setCard(s ? { title: s.title, text: s.caption, page: s.page, href: s.href, cta: s.cta } : null),
    onAction: (a: Action, label: string, blurb: string, direct: boolean) => {
      if ("beat" in a) return toggleBeat();
      if ("play" in a) {
        stopBeat();
        setPlaying(false);
        if (!a.play) return void toggleMusic();
        void playTitle(a.play);
        if (a.href) setCard({ title: label, text: `Playing now in the house. ${blurb}`, href: a.href, cta: a.cta ?? "Listen on Spotify" });
        return;
      }
      // used on purpose (E, a click while looking, the phone's prompt): go straight there, no card in between
      if (direct && "page" in a) return navigate(a.page);
      if (direct && "href" in a) return void window.open(a.href, "_blank", "noopener,noreferrer");
      if ("href" in a) return setCard({ title: label, text: blurb, href: a.href, cta: a.cta });
      if ("note" in a) return setCard({ title: label, text: blurb });
      if ("page" in a) {
        const page = pages.find((p) => p.path === a.page);
        setCard({ title: label, text: blurb || page?.blurb || "", page: a.page });
      }
    },
    onTour: setTouring,
    onRoom: setRoom,
    onLost: () => {
      bootDone();
      setLost(true);
    },
    onRestored: () => setLost(false),
    onLoading: setLoading,
    onHeading: setHeading,
    onAim: setAim,
    onLock: setLocked,
    onHold: setHold,
  };

  const go = (id: string) => {
    setMap(false);
    api.current?.stopTour();
    api.current?.goSpot(id);
  };

  return (
    <>
      <section className={`house${controls ? " hud-on" : ""}${touch ? " is-touch" : ""}`} onPointerDown={(e) => (e.target as HTMLElement).tagName === "CANVAS" && tried("look")}>
        <Suspense fallback={null}>
          <HouseCanvas className="house-canvas" api={api} callbacks={callbacks} start={start} />
        </Suspense>
        {hover && (
          <div className="room-tip" style={{ left: hover.x, top: hover.y }} role="presentation">
            <strong>{hover.label}</strong>
            <span>{hover.blurb}</span>
          </div>
        )}

        {/* the header already shows the name; the h1 is for screen readers and search */}
        <h1 className="sr-only">Gagan Deep Singh, product engineer and indie hacker</h1>
        {today ? (
          <p className="house-hint house-today" role="note">
            “{today.text.length > 120 ? today.card ?? today.text : today.text}” <span className="house-today-by">— {today.author}</span>
          </p>
        ) : null}
        {!touch && hud && !map && <HintStrip locked={locked} />}
        {(controls || locked) && !map && (
          <div className={aim ? "reticle on" : "reticle"} aria-hidden="true" style={{ "--hold": shownHold } as React.CSSProperties}>
            {aim && !touch && (
              <p className="aim-prompt">
                <kbd className="cap cap-wide">Hold E</kbd><strong>{aim.verb}</strong><span>{aimLabel}</span>
                <i className="hold-bar" style={{ transform: `scaleX(${shownHold})` }} />
              </p>
            )}
          </div>
        )}
        <p className="sr-only" aria-live="polite">{aim ? (hold > 0 ? `Opening ${aimLabel}` : `${aim.verb} ${aimLabel}: hold E${touch ? " or hold the button" : ""}`) : ""}</p>
        {touch && controls && !map && aim && (
          <button
            type="button"
            className="aim-act"
            style={{ "--hold": shownHold } as React.CSSProperties}
            onPointerDown={() => api.current?.holdStart()}
            onPointerUp={() => api.current?.holdEnd()}
            onPointerLeave={() => api.current?.holdEnd()}
            onPointerCancel={() => api.current?.holdEnd()}
            onContextMenu={(e) => e.preventDefault()}
            // a keyboard or switch press on the button opens at once
            onClick={(e) => e.detail === 0 && api.current?.interact()}
          >
            <Hand size={18} aria-hidden="true" /> <strong>Hold</strong> <span>{aim.verb} {aimLabel}</span>
            <i className="hold-bar" style={{ transform: `scaleX(${shownHold})` }} />
          </button>
        )}

        {/* walking you to the room you picked: where to, until you are there or take over */}
        {heading && !map && (
          <p className="house-heading" aria-live="polite">
            <span aria-hidden="true">→</span> Heading to <strong>{heading}</strong>
          </p>
        )}

        {/* a door waiting for its room: the brass line under the door shows it; this tells screen readers */}
        <p className="sr-only" aria-live="polite">{loading ?? ""}</p>

        {lost && (
          <div className="house-lost" role="alert">
            <p>The 3D view stopped. Bringing it back…</p>
            <button type="button" className="btn btn-brass" onClick={() => location.reload()}>Tap to reload</button>
          </div>
        )}

        {card && !map && (
          <div className="house-card" aria-live="polite">
            <button type="button" className="house-card-close" aria-label="Close" onClick={() => setCard(null)}>×</button>
            <h2>{card.title}</h2>
            {card.text && <p>{card.text}</p>}
            {card.href && <a className="btn btn-brass" href={card.href} {...ext}>{card.cta}</a>}
            {card.page && <Link className="btn btn-brass" to={card.page}>Open {pages.find((p) => p.path === card.page)?.title ?? "page"}</Link>}
            {touring && (
              <div className="tour-next">
                <span className="tour-bar" role="presentation"><i ref={bar} /></span>
                <button type="button" className="btn btn-line" onClick={() => api.current?.step(1)}>Next stop</button>
              </div>
            )}
          </div>
        )}

        {map && (
          <div className="house-map" role="dialog" aria-label="Rooms">
            {floors.map((f) => (
              <div key={f.name}>
                <h2>{f.name}</h2>
                <div className="plan">
                  {f.rooms.map((r) => (
                    <button key={r.id} type="button" className={`plan-room plan-${r.id}`} data-here={room === r.id} onClick={() => go(r.spot)}>
                      {r.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div>
              <h2>Pages</h2>
              <ul className="plan-pages">
                {pages.map((p) => (
                  <li key={p.key}><Link to={p.path}>{p.title}</Link></li>
                ))}
              </ul>
            </div>
            <a className="plan-email" href={links.email}>Say hi: {links.emailLabel}</a>
          </div>
        )}

        {touch && controls && !map && (
          <>
            <p className="sr-only" role="note">The left stick walks, the right stick looks around. Drag anywhere else to look, tap the floor or a door sign to go there.</p>
            <Stick kind="move" ring={rings.stick} onMove={(x, y) => api.current?.setStick(x, y)} onUse={() => tried("stick")} />
            <Stick kind="look" ring={rings.look} onMove={(x, y) => api.current?.setLook(x, y)} onUse={() => tried("look")} />
          </>
        )}

        <div className="house-bar">
          <button type="button" className="btn btn-brass" aria-label={touring ? "Pause the tour" : "Take the tour"} onClick={() => (touring ? api.current?.stopTour() : api.current?.startTour())}>
            <span className="wide">{touring ? "Pause the tour" : "Take the tour"}</span>
            <span className="narrow">{touring ? "Pause" : "Tour"}</span>
          </button>
          <button type="button" className="btn btn-line btn-icon" aria-label="Previous stop" onClick={() => { api.current?.stopTour(); api.current?.step(-1); }}>‹</button>
          <button type="button" className="btn btn-line btn-icon" aria-label="Next stop" onClick={() => { api.current?.stopTour(); api.current?.step(1); }}>›</button>
          <button type="button" className="btn btn-line" aria-expanded={map} onClick={() => setMap(!map)}>Rooms</button>
          <button
            type="button"
            className="btn btn-line btn-beat"
            aria-pressed={!!song?.playing}
            aria-label={song?.playing ? `Pause ${song.album.tracks[song.index].title}` : "Play Gagan's music"}
            title={song ? `${song.album.tracks[song.index].title} · ${song.album.album}` : "Gagan's own records"}
            onClick={music}
          >
            {song?.playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
            <span className="wide btn-song" aria-hidden="true">{song ? song.album.tracks[song.index].title : "Play my music"}</span>
          </button>
          {song && (
            <button type="button" className="btn btn-line btn-icon" aria-label="Next song" title="Next song" onClick={nextSong}>
              <SkipForward size={18} aria-hidden="true" />
            </button>
          )}
          {!touch && (
            <button type="button" className="btn btn-line btn-icon" aria-label="Hide the cursor: the mouse looks around (Esc to stop)" title="Hide the cursor: the mouse looks around (Esc to stop)" onClick={() => api.current?.lockMouse()}>
              <Crosshair size={18} aria-hidden="true" />
            </button>
          )}
          <button type="button" className="btn btn-line btn-icon" aria-label={hud ? "Hide controls" : "Show controls"} title={hud ? "Hide controls" : "Show controls"} aria-pressed={hud} onClick={toggleHud}>
            <Gamepad2 size={18} aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-line btn-icon btn-light" aria-label={`Light: ${LIGHT_NAME[light]}. Tap to change`} title={`Light: ${LIGHT_NAME[light]}. Tap to change`} onClick={changeLight}>
            {light === "auto" ? <DayIcon hour={sky.hour} /> : light === "morning" ? <Sun size={18} aria-hidden="true" /> : light === "golden" ? <Sunset size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          <button type="button" className={`btn btn-line btn-icon btn-weather${weather === "auto" ? " is-auto" : ""}`} aria-label={`Weather: ${WEATHER_NAME[weather]}, now ${SKY_NAME[sky.name]}. Tap to change`} title={`Weather: ${WEATHER_NAME[weather]}. Tap to change`} onClick={changeWeather}>
            <WeatherIcon name={weather === "auto" ? sky.name : weather} />
          </button>
        </div>
      </section>
    </>
  );
}

const floors: { name: string; rooms: { id: RoomId; name: string; spot: string }[] }[] = [
  {
    name: "Upstairs",
    rooms: [
      { id: "studio", name: "Studio", spot: "studio" },
      { id: "landing", name: "Reading nook", spot: "landing" },
      { id: "mosh", name: "The pit", spot: "mosh" },
    ],
  },
  {
    name: "Downstairs",
    rooms: [
      { id: "contact", name: "Say hi", spot: "contact" },
      { id: "living", name: "Living room", spot: "living" },
      { id: "hall", name: "Hallway", spot: "hall" },
      { id: "work", name: "Workroom", spot: "work" },
    ],
  },
  {
    name: "Outside",
    rooms: [{ id: "stoa", name: "The Stoa, up the mountain", spot: "stoa" }],
  },
];

// ---------------- Studio ----------------
export function Studio() {
  return (
    <main className="wrap">
      <PageHead
        title="Studio"
        intro="I make electronic music at night, mostly in Ableton with too many synths open. Four albums and six singles on Spotify since 2021, and a spot on Khamsin’s Riot remix."
        mini={{ type: "sleeve", cover: releases[0].cover, label: releases[0].title }}
      >
        <div className="row">
          <a className="btn btn-brass" href={links.spotify} {...ext}>Listen on Spotify</a>
          <a className="btn btn-line" href={links.instagramMusic} {...ext}>My music Instagram</a>
        </div>
      </PageHead>

      <section className="studio-block">
        <h2 className="section-title">Releases</h2>
        <ul className="releases">
          {releases.map((r) => (
            <li key={r.title}>
              <a href={r.href} {...ext}>
                <img src={r.cover} alt={`${r.title} cover`} loading="lazy" />
                <span className="rel-title">{r.title}</span>
                <span className="meta">{r.kind}, {r.year}{r.note ? `. ${r.note}` : ""}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="studio-block">
        <h2 className="section-title">From the studio</h2>
        <p className="studio-lede">Short clips of whatever I’m cooking at 3 AM. Tap one to watch it on Instagram.</p>
        <ul className="clips">
          {studioClips.map((c) => <ClipCard key={c.href} c={c} />)}
        </ul>
      </section>

      <section className="studio-block">
        <h2 className="section-title">Front row</h2>
        <p className="studio-lede">
          I go to every gig I can. Last year’s Spotify Wrapped for artists: 1.26K listeners and 4.43K streams across 76 countries.{" "}
          <a href={notes.find((n) => n.title.startsWith("Five days"))?.href} {...ext}>Five days of January</a> is what Lollapalooza did to me.
        </p>
        <ul className="clips">
          <li className="clip">
            <figure>
              <img src="/me/spotify-wrapped.jpg" style={{ objectFit: "contain" }} alt="Spotify Wrapped for artists: 1.26K listeners, 4.43K streams, 289 hours, 76 countries" loading="lazy" />
              <figcaption>Spotify Wrapped, for artists</figcaption>
            </figure>
          </li>
          {gigs.map((c) => <ClipCard key={c.href} c={c} />)}
        </ul>
      </section>
    </main>
  );
}

function ClipCard({ c }: { c: Clip }) {
  return (
    <li className="clip">
      <a href={c.href} {...ext}>
        <figure>
          <img src={c.img} alt={c.title} loading="lazy" />
          <figcaption>{c.title}</figcaption>
        </figure>
      </a>
    </li>
  );
}

// ---------------- Work ----------------
export function Work() {
  const [open, setOpen] = useState(0);
  return (
    <main className="wrap">
      <PageHead
        title="Work"
        intro="Six records in the crate so far, newest on top. Open one to read the liner notes."
        mini={{ type: "prints", pics: [{ src: "/me/desk-bugs.jpg", ratio: 1.17 }, { src: "/me/devfest-grow.jpg", ratio: 0.75 }] }}
      />
      <ol className="tracklist">
        {tracks.map((t, i) => {
          const isOpen = open === i;
          const id = `track-${i}`;
          return (
            <li key={id} className="tl" data-open={isOpen}>
              <button type="button" className="tl-head" aria-expanded={isOpen} aria-controls={id} onClick={() => setOpen(isOpen ? -1 : i)}>
                <span className="tl-side">{String.fromCharCode(65 + Math.floor(i / 3))}{(i % 3) + 1}</span>
                <span className="tl-main">
                  <span className="tl-role">{t.role}</span>
                  <span className="tl-where">{t.where}, {t.place}</span>
                </span>
                <span className="tl-when">
                  {t.now && <span className="tag-now">On the platter</span>}
                  {t.when}
                </span>
              </button>
              <div id={id} className="tl-body" hidden={!isOpen}>
                <ul>{t.notes.map((n) => <li key={n}>{n}</li>)}</ul>
                {t.stack && <p className="meta">{t.stack.join(", ")}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </main>
  );
}

// ---------------- Projects ----------------
export function Projects() {
  return (
    <main className="wrap">
      <PageHead
        title="Projects"
        intro="A shoebox of mixtapes: side projects, Chrome extensions, agent skills and the odd tribute page."
        mini={{ type: "screens", pics: projects.filter((p) => p.img).map((p) => ({ src: p.img!, ratio: 1.68 })) }}
      />
      <ul className="tapes">
        {projects.map((p) => (
          <li key={p.title} className="tape">
            {p.img && <img className="tape-shot" src={p.img} alt={`${p.title}, screenshot`} loading="lazy" />}
            <div className="tape-label">
              <span className="tape-kind">{p.kind}</span>
              <h3><a className="card-link" href={p.live ?? p.href} {...ext}>{p.title}</a></h3>
            </div>
            <p>{p.body}</p>
            <div className="tape-links">
              {p.live && <a href={p.live} {...ext}>Open it</a>}
              <a href={p.href} {...ext}>Source on GitHub</a>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}

// ---------------- Photos ----------------
export function Photos() {
  const [index, setIndex] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (index !== null && !d.open) d.showModal();
    if (index === null && d.open) d.close();
  }, [index]);

  const step = (dir: number) => setIndex((i) => (i === null ? i : (i + dir + photos.length) % photos.length));
  const current = index !== null ? photos[index] : null;

  return (
    <main className="wrap">
      <PageHead
        title="Photos"
        intro={<>Sunsets, mountains and small things, all shot by me and free to use on <a href={links.unsplash} {...ext}>Unsplash</a>.</>}
        mini={{ type: "prints", pics: photos.slice(0, 8).map((p) => ({ src: photoSrc(p.id, 700), ratio: p.ratio })) }}
      />
      <ul className="gallery">
        {photos.map((p, i) => (
          <li key={p.id}>
            <button type="button" className="gallery-item" onClick={() => setIndex(i)} aria-label={`Open: ${p.alt}`}>
              <img src={photoSrc(p.id, 700)} alt={p.alt} loading="lazy" style={{ aspectRatio: String(p.ratio) }} />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        className="lightbox"
        onClose={() => setIndex(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        {current && (
          <figure>
            <img src={photoSrc(current.id, 1800)} alt={current.alt} />
            <figcaption>
              <span>{current.alt}</span>
              <a href={`https://unsplash.com/photos/${current.page}`} {...ext}>View on Unsplash</a>
            </figcaption>
          </figure>
        )}
        <div className="lightbox-controls">
          <button type="button" className="btn btn-line" onClick={() => step(-1)}>Previous</button>
          <button type="button" className="btn btn-line" onClick={() => step(1)}>Next</button>
          <button type="button" className="btn btn-brass" onClick={() => setIndex(null)}>Close</button>
        </div>
      </dialog>
    </main>
  );
}

// ---------------- Notes ----------------
export function Notes() {
  const [filter, setFilter] = useState<"All" | "LinkedIn" | "Blog">("All");
  const shown = notes.filter((n) => filter === "All" || n.source === filter);
  return (
    <main className="wrap">
      <PageHead
        title="Notes"
        intro="Things I’ve written on LinkedIn and my blog: meetups, music, career moves and staying sane online."
        mini={{ type: "cork", notes: notes.map((n) => n.title) }}
      />
      <div className="filters" role="group" aria-label="Filter notes">
        {(["All", "LinkedIn", "Blog"] as const).map((f) => (
          <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>
      <ul className="notes">
        {shown.map((n) => (
          <li key={n.title} className="note">
            <p className="meta">{n.when}, on {n.source}</p>
            <h3><a className="card-link" href={n.href} {...ext}>{n.title}</a></h3>
            <p>{n.body}</p>
            <a href={n.href} {...ext}>{n.source === "Blog" ? "Read on the blog" : "Read on LinkedIn"}</a>
          </li>
        ))}
      </ul>
    </main>
  );
}

// ---------------- Community ----------------
export function Community() {
  return (
    <main className="wrap">
      <PageHead
        title="Community"
        intro="Big meetups keep conversations shallow, so I run small ones where people actually become friends."
        mini={{ type: "prints", pics: [{ src: "/me/meetup-table.jpg", ratio: 1.77 }, { src: "/shots/dd-meetup-2.jpg", ratio: 1.29 }, { src: "/me/meetup-selfie.jpg", ratio: 1.33 }] }}
      />
      <ul className="shot-grid">
        {meetupShots.map((src) => (
          <li key={src}><img src={src} alt="Group photo from a meetup Gagan hosted" loading="lazy" /></li>
        ))}
      </ul>
      <ul className="crowd">
        {communities.map((c) => (
          <li key={c.name} className="crowd-item">
            <p className="meta">{c.role}, {c.when}</p>
            <h3>{c.name}</h3>
            <p>{c.body}</p>
            {c.href && <a href={c.href} {...ext}>Visit the site</a>}
          </li>
        ))}
      </ul>
    </main>
  );
}

const meetupShots = ["/shots/dd-meetup-2.jpg", "/me/meetup-selfie.jpg", "/me/meetup-arch.jpg", "/me/meetup-kneel.jpg", "/me/meetup-table.jpg", "/me/meetup-cafe.jpg"];

// ---------------- 404 ----------------
export function Missing() {
  return (
    <main className="wrap missing">
      <h1>Skipped track</h1>
      <p>There’s nothing at this address. The room has everything else.</p>
      <Link className="btn btn-brass" to="/">Back to the room</Link>
    </main>
  );
}
