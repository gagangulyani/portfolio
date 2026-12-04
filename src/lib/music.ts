// Gagan's own records, playing in the house: the turntable in the living room, the sleeves on the studio wall and the
// music button. One track streams at a time (nothing is fetched until you ask for music), the next follows when it
// ends, and a phone's lock screen gets the controls. The tracks are web copies of the released masters, listed in
// public/music/tracks.json.

export type Track = { n: number; title: string; file: string; seconds: number };
export type Album = { album: string; slug: string; tracks: Track[] };
export type NowPlaying = { album: Album; index: number; playing: boolean } | null;

const slugOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The album a release on the wall stands for (matching its title), or null if it is not one of ours to play. */
export function albumFor(albums: Album[], title: string): Album | null {
  const s = slugOf(title);
  return albums.find((a) => a.slug === s || a.slug.startsWith(`${s}-`)) ?? null;
}

/** The track after (or before, `dir` -1) track `i`, round the album. */
export function nextTrack(album: Album, i: number, dir: 1 | -1) {
  return (i + dir + album.tracks.length) % album.tracks.length;
}

const base = () => (import.meta.env?.BASE_URL ?? "/");
let albums: Album[] | null = null;
let loading: Promise<Album[]> | null = null;
/** The albums, fetched the first time they are wanted. */
export function loadAlbums(): Promise<Album[]> {
  if (albums) return Promise.resolve(albums);
  loading ??= fetch(`${base()}music/tracks.json`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((a: Album[]) => (albums = a));
  return loading;
}

let audio: HTMLAudioElement | null = null;
let now: NowPlaying = null;
const listeners = new Set<(n: NowPlaying) => void>();
const tell = () => listeners.forEach((f) => f(now));

/** Be told whenever what is playing changes; returns the way to stop being told. */
export function onMusic(f: (n: NowPlaying) => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}
export const nowPlaying = () => now;
export const musicPlaying = () => !!now?.playing;

function element() {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "none";
  audio.volume = 0.7;
  audio.addEventListener("ended", () => step(1));
  audio.addEventListener("play", () => now && ((now = { ...now, playing: true }), tell()));
  audio.addEventListener("pause", () => now && ((now = { ...now, playing: false }), tell()));
  if ("mediaSession" in navigator) {
    navigator.mediaSession.setActionHandler("play", () => void audio?.play());
    navigator.mediaSession.setActionHandler("pause", () => audio?.pause());
    navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
    navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
  }
  return audio;
}

function start(album: Album, index: number) {
  const a = element();
  const t = album.tracks[index];
  now = { album, index, playing: true };
  a.src = `${base()}${t.file}`;
  void a.play().catch(() => {
    now = now && { ...now, playing: false };
    tell();
  });
  if ("mediaSession" in navigator && "MediaMetadata" in window)
    navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: "Gagan Deep Singh", album: album.album });
  tell();
}

function step(dir: 1 | -1) {
  if (now) start(now.album, nextTrack(now.album, now.index, dir));
}

/** Play an album (by its slug) from its first track, or `index`. Call only from a tap or key: browsers allow sound then. */
export async function playAlbum(slug: string, index = 0) {
  const all = await loadAlbums();
  const album = all.find((a) => a.slug === slug);
  if (album) start(album, index);
}

/** Pause what is playing, or play on (or, with nothing chosen yet, the newest album). */
export async function toggleMusic() {
  if (now && audio) {
    if (now.playing) audio.pause();
    else void audio.play();
    return;
  }
  const all = await loadAlbums();
  // the newest release first: i saw magic and kept it
  const first = all.find((a) => a.slug === "i-saw-magic-and-kept-it") ?? all[0];
  if (first) start(first, 0);
}

/** Play the album a release on the wall stands for, by its title. */
export async function playTitle(title: string) {
  const album = albumFor(await loadAlbums(), title);
  if (album) start(album, 0);
}

export const nextSong = () => step(1);
export function pauseMusic() {
  audio?.pause();
}
