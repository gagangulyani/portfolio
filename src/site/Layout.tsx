import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { NavLink, Link, Outlet, useLocation } from "react-router-dom";
import { links, pages } from "./content";
import type { MiniKind } from "./three/Mini";
import type { RoomId } from "./house/rooms";
import { bootDone } from "./boot";

/** sessionStorage key for where the visitor last stood in the house. */
export const VIEW_KEY = "house-view";

const roomName: Record<RoomId, string> = {
  hall: "the hallway",
  living: "the living room",
  work: "the workroom",
  landing: "the reading nook",
  studio: "the studio",
  mosh: "the pit",
  contact: "the say-hi room",
  stoa: "the Stoa",
};

/** The room the visitor was in before opening a page, if they came from the house. */
function lastRoom(): string | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? "null") as { room?: RoomId } | null;
    return v?.room ? roomName[v.room] : null;
  } catch {
    return null;
  }
}

const MiniCanvas = lazy(() => import("./three/react").then((m) => ({ default: m.MiniCanvas })));

export function Layout() {
  const { pathname } = useLocation();
  const home = pathname === "/";
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    setMenu(false);
  }, [pathname]);

  // tab title per page
  useEffect(() => {
    const page = pages.find((p) => p.path === pathname);
    document.title = page ? `${page.title} | Gagan Deep Singh` : "Gagan Deep Singh | Product Engineer & Indie Hacker";
  }, [pathname]);

  // the home page is the house: one screen, nothing to scroll
  useEffect(() => {
    document.documentElement.classList.toggle("no-scroll", home);
  }, [home]);
  // the loading screen waits for the house; any other page is ready as soon as it is drawn
  useEffect(() => {
    if (!home) bootDone();
  }, [home]);

  return (
    <div className="site">
      <a className="skip" href="#content">Skip to content</a>
      {/* the house is the whole screen, like a game: its own bar and the rooms map get you around, so no header */}
      {!home && (
      <header className="masthead">
        <Link to="/" className="mark" aria-label="Gagan Deep Singh, home">
          <span className="mark-disc" aria-hidden="true" />
          Gagan
        </Link>
        <button type="button" className="menu-btn" aria-expanded={menu} aria-controls="site-nav" onClick={() => setMenu(!menu)}>
          {menu ? "Close" : "Menu"}
        </button>
        <nav id="site-nav" aria-label="Pages" data-open={menu}>
          {pages.map((p) => (
            <NavLink key={p.key} to={p.path}>
              {p.title}
            </NavLink>
          ))}
        </nav>
      </header>
      )}
      <div id="content" key={pathname} className="page-fade">
        <Outlet />
      </div>
      {!home && <Footer />}
    </div>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <h2 className="footer-title">Say hi</h2>
          <p className="footer-copy">Product, side projects, meetups, or which gig you’re going to next.</p>
          <a className="footer-email" href={links.email}>{links.emailLabel}</a>
        </div>
        <ul className="footer-links">
          <li><a href={links.calendly} target="_blank" rel="noopener noreferrer">Book a call</a></li>
          <li><a href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a></li>
          <li><a href={links.github} target="_blank" rel="noopener noreferrer">GitHub</a></li>
          <li><a href={links.x} target="_blank" rel="noopener noreferrer">X</a></li>
          <li><a href={links.unsplash} target="_blank" rel="noopener noreferrer">Unsplash</a></li>
        </ul>
      </div>
      <p className="footer-base">© {new Date().getFullYear()} Gagan Deep Singh, Noida</p>
    </footer>
  );
}

export function PageHead({ title, intro, mini, children }: { title: string; intro: ReactNode; mini: MiniKind; children?: ReactNode }) {
  const back = lastRoom();
  return (
    <section className="pagehead">
      <div className="pagehead-copy">
        {back && (
          <Link className="back-link" to="/" state={{ back: true }}>
            <span aria-hidden="true">←</span> Back to {back}
          </Link>
        )}
        <h1>{title}</h1>
        <p className="pagehead-intro">{intro}</p>
        {children}
      </div>
      <Suspense fallback={<div className="pagehead-3d" />}>
        <MiniCanvas kind={mini} className="pagehead-3d" />
      </Suspense>
    </section>
  );
}
