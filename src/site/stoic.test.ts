import { describe, expect, it } from "vitest";
import { REMINDERS, STOA_BAYS, reminderFor, shouldShowToday, dayKey } from "./stoic";
import { STOA } from "./house/outdoor";
import { notes, links } from "./content";

describe("stoic reminders", () => {
  it("every reminder is complete", () => {
    for (const r of REMINDERS) {
      expect(r.text.trim(), r.id).not.toBe("");
      expect(r.author, r.id).toBeTruthy();
      expect(r.work.trim(), r.id).not.toBe("");
      expect(r.translator, r.id).toBeTruthy();
      expect(r.place.trim(), r.id).not.toBe("");
    }
  });

  it("ids are unique", () => {
    expect(new Set(REMINDERS.map((r) => r.id)).size).toBe(REMINDERS.length);
  });

  it("the reminder for today is the same all day", () => {
    expect(reminderFor(new Date(2026, 11, 3, 9))).toEqual(reminderFor(new Date(2026, 11, 3, 23)));
    expect(reminderFor(new Date(2026, 11, 3, 0, 0, 1))).toEqual(reminderFor(new Date(2026, 11, 3, 23, 59, 59)));
  });

  it("a month shows at least 8 different reminders", () => {
    const seen = new Set<string>();
    for (let d = 0; d < 30; d++) seen.add(reminderFor(new Date(2026, 11, 3 + d, 12)).id);
    expect(seen.size).toBeGreaterThanOrEqual(8);
  });

  it("shows once a day", () => {
    const d = new Date(2026, 11, 3, 10);
    expect(shouldShowToday(null, d)).toBe(true);
    expect(shouldShowToday("2026-12-03", new Date(2026, 11, 3))).toBe(false);
    expect(shouldShowToday("2026-12-03", new Date(2026, 11, 4))).toBe(true);
    expect(dayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("the linked posts exist", () => {
    for (const id of ["power", "together", "opinions", "dyed", "imagination"]) expect(REMINDERS.find((r) => r.id === id)!.href, id).toBeTruthy();
  });

  it("links go only to the owner's own posts", () => {
    const own = new Set(notes.map((n) => n.href));
    for (const r of REMINDERS) if (r.href) expect(own.has(r.href) || r.href.startsWith(links.blog), r.id).toBe(true);
  });
});

describe("the Stoa's bays", () => {
  it("run in order of time, Seneca in the middle", () => {
    expect(STOA_BAYS.map((b) => b.author)).toEqual(["Zeno of Citium", "Chrysippus", "Seneca", "Epictetus", "Marcus Aurelius"]);
  });
  it("give Seneca his best-known line", () => {
    expect(STOA_BAYS[2].text).toBe("We suffer more often in imagination than in reality.");
  });
  it("each have a herm to stand at", () => {
    expect(STOA.herms).toHaveLength(STOA_BAYS.length);
  });
});
