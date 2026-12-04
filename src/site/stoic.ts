import { notes } from "./content";

// The stoic reminders written onto the house. Every line is word for word from the public-domain translations:
// George Long's Marcus Aurelius (Gutenberg #15877) and Epictetus (Gutenberg #10661), and Richard M. Gummere's
// Seneca (Wikisource, "Moral letters to Lucilius"). An ellipsis marks a cut.

export type Reminder = {
  id: string;
  text: string;
  author: "Marcus Aurelius" | "Epictetus" | "Seneca";
  work: string;
  translator: "George Long" | "Richard M. Gummere";
  /** where it is written in the house */
  place: string;
  /** a short form for small surfaces (a plate, a sticker) */
  card?: string;
  /** the owner's related post */
  href?: string;
};

const post = (title: string) => notes.find((n) => n.title === title)?.href;
const anger = post("How to deal with anger, the stoic way");
const anxiety = post("How to deal with anxiety, the stoic way");
const feed = post("How to deal with anxiety from social media");
const meetup = post("Delhi Devs Rebooted, meetup #2");

const MA = { author: "Marcus Aurelius", translator: "George Long" } as const;
const EP = { author: "Epictetus", translator: "George Long" } as const;
const SE = { author: "Seneca", translator: "Richard M. Gummere" } as const;

export const REMINDERS: Reminder[] = [
  { id: "lintel", ...MA, work: "Meditations 7.59", place: "Over the front door", text: "Look within. Within is the fountain of good, and it will ever bubble up, if thou wilt ever dig.", card: "Look within. Within is the fountain of good." },
  { id: "mirror", ...EP, work: "Enchiridion 8", place: "The hall mirror", text: "Seek not that the things which happen should happen as you wish; but wish the things which happen to be as they are, and you will have a tranquil flow of life.", card: "Wish the things which happen to be as they are." },
  { id: "hourglass", ...SE, work: "Letter 1", place: "The hourglass in the hall", text: "Nothing, Lucilius, is ours, except time." },
  { id: "power", ...EP, work: "Enchiridion 1", place: "Under the windows", text: "Of things some are in our power, and others are not.", card: "Up to you. / Not up to you.", href: anxiety },
  { id: "together", ...MA, work: "Meditations 8.59", place: "By the meetup photo", text: "Men exist for the sake of one another. Teach them then, or bear with them.", card: "Men exist for the sake of one another.", href: meetup },
  { id: "hour", ...SE, work: "Letter 1", place: "A note on the workroom monitor", text: "Hold every hour in your grasp." },
  { id: "opinions", ...EP, work: "Enchiridion 5", place: "A card in a book in the reading nook", text: "Men are disturbed not by the things which happen, but by the opinions about the things.", href: anger },
  { id: "change", ...MA, work: "Meditations 4.3", place: "Chalk on a studio panel", text: "The universe is transformation: life is opinion." },
  { id: "dyed", ...MA, work: "Meditations 5.16", place: "A sticker on a rooftop phone", text: "Such as are thy habitual thoughts, such also will be the character of thy mind; for the soul is dyed by the thoughts.", card: "The soul is dyed by the thoughts.", href: feed },
  { id: "above", ...MA, work: "Meditations 9.30", place: "The rooftop telescope", text: "Look down from above on the countless herds of men and their countless solemnities, and the infinitely varied voyagings in storms and calms…", card: "Look down from above." },
  { id: "imagination", ...SE, work: "Letter 13", place: "The garden-room plate facing the mountains", text: "We suffer more often in imagination than in reality.", href: anxiety },
  { id: "depart", ...MA, work: "Meditations 2.11", place: "The studio door", text: "Since it is possible that thou mayest depart from life this very moment, regulate every act and thought accordingly." },
];

export const byId = (id: string) => REMINDERS.find((r) => r.id === id)!;

/** The local calendar day, as YYYY-MM-DD. */
export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Today's reminder: picked from the local date, so every visitor sees the same one that day. */
export function reminderFor(date: Date): Reminder {
  const days = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  // step through the list by a stride coprime with its length, so neighbouring days differ
  return REMINDERS[(days * 5) % REMINDERS.length];
}

/** Show the reminder on the first visit of each local day. `stored` is the last day it was shown. */
export function shouldShowToday(stored: string | null, date: Date): boolean {
  return stored !== dayKey(date);
}

export const REMINDER_KEY = "house-reminder-day";

/** A bay of the Stoa on the north mountain: a philosopher, in order of time, and one line in a public-domain translation. */
export type StoaBay = { author: string; years: string; text: string; work: string; translator: string };

// Zeno's and Chrysippus's lines are from R. D. Hicks's Diogenes Laertius (Loeb, 1925; Wikisource, "Lives of the Eminent Philosophers/
// Book VII"), Cleanthes' verse as Epictetus quotes it in Thomas W. Higginson's Enchiridion 53 (1865; Gutenberg #45109),
// Seneca's from Gummere's Letter 2 (Wikisource); Epictetus and Marcus Aurelius are George Long's, as above.
export const STOA_BAYS: StoaBay[] = [
  { author: "Zeno of Citium", years: "c. 334–262 BC", text: "The reason why we have two ears and only one mouth is that we may listen the more and talk the less.", work: "Diogenes Laertius, Lives of Eminent Philosophers VII.23", translator: "R. D. Hicks" },
  { author: "Cleanthes", years: "c. 330–230 BC", text: "Conduct me, Zeus, and thou, O Destiny, / Wherever your decrees have fixed my lot. / I follow cheerfully; and, did I not, / Wicked and wretched, I must follow still.", work: "quoted in Epictetus, Enchiridion 53", translator: "Thomas W. Higginson" },
  { author: "Chrysippus", years: "c. 279–206 BC", text: "If I had followed the multitude, I should not have studied philosophy.", work: "Diogenes Laertius, Lives of Eminent Philosophers VII.182", translator: "R. D. Hicks" },
  { author: "Seneca", years: "c. 4 BC–AD 65", text: "It is not the man who has too little, but the man who craves more, that is poor.", work: "Moral Letters to Lucilius, Letter 2", translator: "Richard M. Gummere" },
  { author: "Epictetus", years: "c. AD 50–135", text: byId("opinions").text, work: byId("opinions").work, translator: "George Long" },
  { author: "Marcus Aurelius", years: "AD 121–180", text: byId("change").text, work: byId("change").work, translator: "George Long" },
];

/** The plaque at the Stoa's entrance. */
export const STOA_PLAQUE = {
  title: "The Stoa",
  text: "Zeno of Citium taught in the Stoa Poikile, the painted porch on the market square of Athens, from about 300 BC, and his followers were named after it: the Stoics. Walk the porch: each bay holds one of them and a line of theirs.",
};
