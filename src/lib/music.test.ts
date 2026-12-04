import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { albumFor, nextTrack, type Album } from "./music";
import { releases } from "@/site/content";

const albums: Album[] = JSON.parse(readFileSync("public/music/tracks.json", "utf8"));

describe("the house's music", () => {
  it("has every track it lists, small enough to stream", () => {
    for (const a of albums)
      for (const t of a.tracks) {
        expect(existsSync(`public/${t.file}`), t.file).toBe(true);
        // 128 kb/s: about 1 MB a minute
        expect(statSync(`public/${t.file}`).size).toBeLessThan((t.seconds / 60) * 1.2e6 + 2e5);
      }
  });
  it("never carries the tracks that are not for the site", () => {
    for (const a of albums) for (const t of a.tracks) expect(`${a.album} ${t.title}`.toLowerCase()).not.toMatch(/icecream|sim-?ran|mothers day|instrumental version/);
  });
  it("finds the album for every release on the studio wall that has one", () => {
    expect(albumFor(albums, "Khud ki Talash")?.slug).toBe("khud-ki-talash-feat-ashutosh-rawat");
    expect(albumFor(albums, "i saw magic and kept it")?.tracks.length).toBe(9);
    expect(albumFor(albums, "why do i even try...")?.slug).toBe("why-do-i-even-try");
    // a feature on someone else's record: not ours to play
    expect(albumFor(albums, "Riot (Family Mix)")).toBeNull();
    for (const r of releases.filter((x) => x.kind !== "Feature")) expect(albumFor(albums, r.title), r.title).not.toBeNull();
  });
  it("plays on through an album and round again, and back", () => {
    const a = albums.find((x) => x.tracks.length === 12)!;
    expect(nextTrack(a, 0, 1)).toBe(1);
    expect(nextTrack(a, 11, 1)).toBe(0);
    expect(nextTrack(a, 0, -1)).toBe(11);
  });
});

describe("the track titles", () => {
  it("are the released titles, punctuation and all (as Apple Music lists them)", () => {
    const titles = albums.flatMap((a) => a.tracks.map((t) => t.title));
    for (const t of ["am i dreaming?", "life is love, love is life, and all that jazz", "feeling emo, ttyl (feat. Yoshi the Exile)", "Drama, Books and Screen (Gagan Deep Singh Remix)"]) expect(titles).toContain(t);
    for (const t of titles) expect(t).not.toMatch(/[_:]/);
  });
});
