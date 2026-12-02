// Everything the site says, in one place.

export const links = {
  email: "mailto:gagangulyanig@gmail.com",
  emailLabel: "gagangulyanig@gmail.com",
  github: "https://github.com/gagangulyani",
  linkedin: "https://linkedin.com/in/gagan-gulyani",
  linkedinActivity: "https://www.linkedin.com/in/gagan-gulyani/recent-activity/all/",
  x: "https://x.com/GaganGulyani",
  unsplash: "https://unsplash.com/@gagangulyani",
  calendly: "https://calendly.com/gagangulyanig",
  blog: "https://blog.gagangulyani.com",
  spotify: "https://open.spotify.com/artist/4hzuNZayWSnGCAxgHpEwDU",
  instagram: "https://www.instagram.com/gagan_gulyani/",
  instagramMusic: "https://www.instagram.com/life_of_gulyani/",
  moshgrid: "https://moshgrid.vercel.app/",
  moshgridSource: "https://github.com/gagangulyani/moshgrid",
  delhiDevs: "https://delhidevs.com",
};

export type PageKey = "work" | "projects" | "photos" | "notes" | "community" | "studio";

export const pages: { key: PageKey; path: string; title: string; blurb: string; object: string }[] = [
  { key: "work", path: "/work", title: "Work", blurb: "Every job so far, played as a tracklist.", object: "Living room, on the turntable" },
  { key: "projects", path: "/projects", title: "Projects", blurb: "Side projects, tools and agent skills.", object: "Workroom, on the pegboard" },
  { key: "studio", path: "/studio", title: "Studio", blurb: "Music I make and gigs I go to.", object: "Upstairs, the studio" },
  { key: "photos", path: "/photos", title: "Photos", blurb: "Pictures I’ve put on Unsplash.", object: "Workroom, photo corner" },
  { key: "notes", path: "/notes", title: "Notes", blurb: "Things I’ve written on LinkedIn and my blog.", object: "Upstairs, reading nook" },
  { key: "community", path: "/community", title: "Community", blurb: "Meetups and communities I run.", object: "Living room, on the walls" },
];

// ---------- work ----------
export type Track = {
  role: string;
  where: string;
  when: string;
  place: string;
  now?: boolean;
  notes: string[];
  stack?: string[];
};

export const tracks: Track[] = [
  {
    role: "Product Engineer",
    where: "Shuru",
    when: "Jul 2026 – now",
    place: "Remote",
    now: true,
    notes: [
      "Building DesignOps, an AI-powered workflow automation suite for interior designers.",
      "Part of an AI-native team, so a big part of the job is finding better ways to build with AI.",
    ],
    stack: ["React", "Python", "TypeScript"],
  },
  {
    role: "Software Engineering Consultant",
    where: "Freelance",
    when: "Jul 2025 – Jun 2026",
    place: "Remote",
    notes: [
      "Led a cross-platform dating product: messaging, profiles, matching, subscriptions, referrals and rewards.",
      "Jest suite with 95%+ API coverage, real-time notifications over Socket.IO, English and Spanish i18n.",
      "Shipped mobile builds with Capacitor; 395+ commits with zero-downtime deployments.",
      "Built a fitness training platform linking trainers, employers and venues, with bookings, map search and automated invoicing.",
    ],
    stack: ["React", "TypeScript", "Node.js", "Firebase", "Socket.IO", "Next.js", "Supabase", "Capacitor"],
  },
  {
    role: "Full Stack Developer",
    where: "Pulse Business Solutions",
    when: "Sep 2024 – Jun 2025",
    place: "Noida",
    notes: [
      "Delivered 120+ features, including analytics dashboards and data export tools.",
      "Fixed 170+ critical bugs and led 160+ refactors of legacy code.",
      "900+ commits across a React, Node and Django codebase.",
    ],
    stack: ["TypeScript", "React", "Redux", "Node.js", "PostgreSQL", "Python", "Django"],
  },
  {
    role: "Contract Software Engineer",
    where: "Freelance",
    when: "Jan 2024 – Sep 2024",
    place: "Remote",
    notes: [
      "Built a single-page site for a generative AI consultancy that lifted lead conversion by 30%.",
      "Designed role-based REST APIs on Bun, ElysiaJS and Drizzle; OTP sign-in cut errors by 75%.",
      "Wrote a Llama 3 pipeline that scored sentiment across 100,000+ multilingual reviews.",
    ],
    stack: ["TypeScript", "Bun", "ElysiaJS", "Drizzle", "MySQL", "Python"],
  },
  {
    role: "Software Engineer",
    where: "Jellyfish Technologies",
    when: "Nov 2022 – Dec 2023",
    place: "Noida",
    notes: [
      "Joined as an apprentice, then full-time on Patronum, a Google Workspace automation suite.",
      "Streamlined permissions across 50,000+ files in My Drive and Shared Drives.",
      "Approval workflows and role management that cut admin overhead by 40%.",
      "Mobile device security settings protecting 10,000+ corporate devices.",
    ],
    stack: ["JavaScript", "Node.js", "SailsJS", "MongoDB", "Redis", "Google APIs"],
  },
  {
    role: "Python Developer Intern",
    where: "AppCraftz",
    when: "Aug – Sep 2018",
    place: "Nashik",
    notes: ["Wrote and ran bulk scrapers on a remote Linux server, organising listings by city and category."],
    stack: ["Python", "BeautifulSoup", "Linux"],
  },
];

// ---------- projects ----------
export type Project = { title: string; body: string; kind: string; href: string; live?: string; img?: string };

export const projects: Project[] = [
  { title: "MoshGrid", kind: "Android app", body: "Find and message your friends at gigs and festivals, even when the phone network dies.", href: links.moshgridSource, live: links.moshgrid, img: "/shots/site-moshgrid.jpg" },
  { title: "Deslop My Feed", kind: "Chrome extension", body: "Filters formulaic, generic and AI-style posts out of your LinkedIn feed. Runs locally: no backend, no AI APIs, no tracking.", href: "https://github.com/gagangulyani/deslopmyfeed", img: "/shots/gh-deslopmyfeed.jpg" },
  { title: "Job Search Skill", kind: "Agent skill", body: "Finds open jobs across thousands of company job boards, filtered to your exact role and location. Works as a Claude Code plugin.", href: "https://github.com/gagangulyani/job-search-skill", img: "/shots/gh-job-search-skill.jpg" },
  { title: "Rental Search", kind: "Agent skill", body: "Helps you hunt for a flat in Indian cities: structured intake, sourced locality research and dealer contacts.", href: "https://github.com/gagangulyani/rental-search", img: "/shots/gh-rental-search.jpg" },
  { title: "Delhi Devs Rebooted", kind: "Website", body: "The home of the Delhi NCR developer community I run.", href: "https://github.com/gagangulyani/delhi-devs-rebooted", live: links.delhiDevs, img: "/shots/site-delhidevs.jpg" },
  { title: "COVID Text Extractor", kind: "Python tool", body: "Pulled contact details out of images and PDFs so volunteers could reach help faster during the COVID-19 crisis.", href: "https://github.com/gagangulyani/COVID-Text-Extractor", img: "/shots/gh-COVID-Text-Extractor.jpg" },
  { title: "Proxy List Generator", kind: "Python script", body: "Fetches fresh, working proxies in one go.", href: "https://github.com/gagangulyani/Proxy_List_Generator" },
  { title: "Psych-Up", kind: "Web app", body: "A quiz app that never runs out of questions.", href: "https://github.com/gagangulyani/Psych-Up", img: "/shots/gh-Psych-Up.jpg" },
  { title: "Atypical", kind: "Web app", body: "A stock photo community with social features and AI tagging.", href: "https://github.com/gagangulyani/Atypical", img: "/shots/gh-Atypical.jpg" },
];

// ---------- photos (hosted by Unsplash; always credit and link back) ----------
export type Photo = { id: string; page: string; alt: string; ratio: number };

const U = (id: string, w: number) => `https://images.unsplash.com/${id}?w=${w}&q=80&auto=format&fit=crop`;
export const photoSrc = U;

export const photos: Photo[] = [
  { id: "photo-1638714344784-ccaf7c402ff4", page: "the-sun-is-setting-behind-a-tree-branch-qRD8p6NsYYc", alt: "The sun setting behind a tree branch", ratio: 1.33 },
  { id: "photo-1638714344714-84f10d9295df", page: "the-sun-is-setting-behind-a-building-with-a-dome-Wa9Rxfbw4dI", alt: "The sun setting behind a domed building", ratio: 1.33 },
  { id: "photo-1632239042516-1f94db8c6fc9", page: "j2CB5Qf935Y", alt: "Photo by Gagan on Unsplash", ratio: 0.71 },
  { id: "photo-1638714210581-4a8a896b060a", page: "an-aerial-view-of-a-village-in-the-mountains-LIFw6syZw1M", alt: "A village in the mountains seen from above", ratio: 1.33 },
  { id: "photo-1616655059959-ad85adf2f707", page: "green-fern-plant-in-close-up-photography-OObDkzf5FQ8", alt: "Close-up of a green fern", ratio: 1.33 },
  { id: "photo-1638714209469-ecd9d60925b3", page: "a-squirrel-is-climbing-up-the-side-of-a-tree-lx5Bk2a5iQw", alt: "A squirrel climbing a tree", ratio: 0.75 },
  { id: "photo-1621088876818-d5de4e8508a9", page: "green-trees-on-brown-grass-field-during-daytime-9C3GY2i-V6M", alt: "Green trees on a brown grass field", ratio: 1.33 },
  { id: "photo-1733514379416-06a50ea297a3", page: "8DeIcMbH_bQ", alt: "Photo by Gagan on Unsplash", ratio: 0.84 },
  { id: "photo-1626278689351-80cd9139bc5c", page: "orange-flower-in-tilt-shift-lens-5s9F7ey0lvo", alt: "An orange flower, shot with a tilt-shift lens", ratio: 1.33 },
  { id: "photo-1638714345681-80b2967f1a70", page: "the-sun-is-setting-behind-a-tree-branch-DRX4FHU_3B8", alt: "Sunset through a tree branch", ratio: 1.33 },
  { id: "photo-1655257082936-67d8278071b0", page: "oOIir2lkWKI", alt: "Photo by Gagan on Unsplash", ratio: 0.76 },
  { id: "photo-1616655301037-f622cd6256c4", page: "low-angle-photography-of-leafless-tree-under-blue-sky-during-daytime-9tPpliYLcaA", alt: "A leafless tree against a blue sky", ratio: 1.33 },
  { id: "photo-1717752798992-1be1c0551093", page: "9BWTleR3HZ8", alt: "Photo by Gagan on Unsplash", ratio: 1.33 },
  { id: "photo-1631047608316-083aed83592c", page: "brown-wooden-sticks-on-white-ceramic-plate-nYckxo-2vnk", alt: "Wooden sticks on a white ceramic plate", ratio: 1.33 },
  { id: "photo-1632239042556-f85ae0083659", page: "aOdx7NEzoms", alt: "Photo by Gagan on Unsplash", ratio: 0.75 },
  { id: "photo-1640626747464-f9659bcf9cd8", page: "vuJcdxM-2bM", alt: "Photo by Gagan on Unsplash", ratio: 1.36 },
  { id: "photo-1621088876463-c86c7b32a676", page: "vKYWzWHxFCg", alt: "Photo by Gagan on Unsplash", ratio: 1.33 },
  { id: "photo-1717752704623-a770d6e79931", page: "aAWhXf7hUQ4", alt: "Photo by Gagan on Unsplash", ratio: 1.33 },
  { id: "photo-1638714345862-7269bea2d574", page: "esCDUsqNjes", alt: "Photo by Gagan on Unsplash", ratio: 1.33 },
  { id: "photo-1621088876417-5be764d38666", page: "ShLdsJHwcxE", alt: "Photo by Gagan on Unsplash", ratio: 1.33 },
  { id: "photo-1609878008273-1a8427cdab3a", page: "KaA7KHlSy2M", alt: "Light trails in the dark", ratio: 1.33 },
  { id: "photo-1609878008485-25a4788868e8", page: "FRv_KeYG2pY", alt: "Light painting around a panda cake", ratio: 1.33 },
  { id: "photo-1608495503401-abab342a54dc", page: "RN2uKQ22ULc", alt: "Diyas lit for Diwali", ratio: 1.33 },
  { id: "photo-1608494941407-2d5e7cbda83b", page: "0t9Ckf3ln00", alt: "White chrysanthemums", ratio: 1.33 },
  { id: "photo-1608494941098-345815884105", page: "4CegdBW9Msc", alt: "Palm leaves at night", ratio: 1.33 },
  { id: "photo-1603211077732-d3ad8279cf1a", page: "FrG-AkqDLhM", alt: "Spotted croton leaves in pots", ratio: 0.8 },
  { id: "photo-1603211077322-4cb94866394d", page: "CpVyIQQJ4D4", alt: "A red hibiscus", ratio: 0.75 },
  { id: "photo-1603051241906-3d698c087165", page: "sCNHlkZiMMc", alt: "Cockscomb flowers", ratio: 1.33 },
  { id: "photo-1603050978973-c1fe6e957c38", page: "cqc6Biu3PnY", alt: "Curry leaves in the shade", ratio: 1.33 },
  { id: "photo-1601378638511-d946021b9920", page: "X1g7lme2gnM", alt: "A yellow hibiscus", ratio: 0.75 },
  { id: "photo-1600448050405-a0b225c0208a", page: "zOC1kKoUy8k", alt: "A pink hibiscus", ratio: 0.75 },
  { id: "photo-1597132614769-74e738b026a7", page: "uveayCYIhew", alt: "A pink dahlia", ratio: 1.33 },
  { id: "photo-1597132604452-a966e92cf757", page: "mczkrE6xh1U", alt: "Pale yellow dahlias", ratio: 1.33 },
  { id: "photo-1597132487766-50061a23aac7", page: "aXi0XfAYBPQ", alt: "A single flame", ratio: 1.33 },
  { id: "photo-1596718364323-6b79f59e2b15", page: "GHttgwndzJw", alt: "Raindrops on a thin branch", ratio: 0.75 },
  { id: "photo-1596718214931-84af5c5f86f6", page: "Omok07kD3Ss", alt: "Purple buds after the rain", ratio: 1.33 },
  { id: "photo-1591990757379-dec2a1fb414b", page: "VAzoMEe3Tmo", alt: "White frangipani", ratio: 1.33 },
  { id: "photo-1591216231608-7bd495934d04", page: "q_PpTW8PnGc", alt: "Me in front of old arches", ratio: 0.75 },
  { id: "photo-1550946180-facde35a9fe1", page: "fRcDwQubcJY", alt: "A pink rose", ratio: 1.33 },
  { id: "photo-1609878009193-83896d9e0429", page: "Sl23sb_QdrI", alt: "A jade plant under light trails", ratio: 1.33 },
];

// ---------- notes ----------
const post = (id: string) => `https://www.linkedin.com/feed/update/urn:li:activity:${id}/`;
export type Note = { title: string; when: string; body: string; source: "LinkedIn" | "Blog"; href: string; tags: string[] };

export const notes: Note[] = [
  {
    title: "The death and revival of the child in you",
    when: "Apr 2026",
    body: "Growing up swaps encouragement for expectations. Find the things you do purely for the joy of it, and do them anyway.",
    source: "Blog", href: `${links.blog}/the-death-and-revival-of-the-child-in-you/`, tags: ["life"],
  },
  {
    title: "The book club where we don’t read books",
    when: "Nov 2026",
    body: "Big meetups keep conversations shallow. This club is 20% books and 80% people finding new friends, kept small on purpose. Three meetups this year, and the response has been overwhelming.",
    source: "LinkedIn", href: post("7520205368854003712"), tags: ["community", "books"],
  },
  {
    title: "I quit freelancing and joined Shuru as a Product Engineer",
    when: "Nov 2026",
    body: "Day three on the job was the company offsite in Bangalore. Since then: new teammates, a DevFest, more book club meetups, and a reminder to lift myself up so I can lift others.",
    source: "LinkedIn", href: post("7516224300148789248"), tags: ["career"],
  },
  {
    title: "Starting something new from scratch",
    when: "Jun 2026",
    body: "Two weeks after deactivating Instagram I had more time and fewer real conversations. So I started The Book Reader’s Club, a meetup to fix that disconnect together.",
    source: "LinkedIn", href: post("7472251054038990849"), tags: ["community", "social media"],
  },
  {
    title: "Delhi Devs Rebooted, meetup #2",
    when: "Apr 2026",
    body: "Mostly college students, building wild things: an exoplanet identifier, a self-hosted storage sync, and live music made from code in real time with Strudel. Then pizza and Uno.",
    source: "LinkedIn", href: post("7441591056372232192"), tags: ["community", "music"],
  },
  {
    title: "Five days of January I’ll never forget",
    when: "Jan 2026",
    body: "A solo trip to Mumbai, my first Lollapalooza in a crowd of 80,000+, and Tiësto the night before. I got lost more times than I can count, with no network to find anyone. That’s the problem MoshGrid now solves.",
    source: "LinkedIn", href: post("7438602376690769920"), tags: ["music", "travel"],
  },
  {
    title: "The problem of not making friends at meetups",
    when: "2025",
    body: "Meetups trade depth for breadth. My fix: after-parties, and The Good People Circle, small meetups of good people that I’ve now run 17 times.",
    source: "LinkedIn", href: post("7365778013008924672"), tags: ["community"],
  },
  {
    title: "This mental health meetup tested my own mental health",
    when: "2025",
    body: "The venue cancelled the night before, the cab ditched us and the speaker couldn’t make it. We made it work anyway. Notes to self: plan better, keep it smaller, stay calm in chaos, more Uno.",
    source: "LinkedIn", href: post("7368167348442230785"), tags: ["community", "mental health"],
  },
  {
    title: "Rebel",
    when: "2025",
    body: "On experimenting with life, listening to your body, and choosing EDM concerts and fests over a pat on the shoulder.",
    source: "LinkedIn", href: post("7360266551549157376"), tags: ["music", "life"],
  },
  {
    title: "Your life has a purpose",
    when: "2025",
    body: "A comment under Sad Machine, a track I’ve played for years, about how easy it is to lose touch with yourself.",
    source: "LinkedIn", href: post("7375174435181572096"), tags: ["music", "life"],
  },
  {
    title: "How to deal with anxiety from social media",
    when: "Apr 2024",
    body: "My own thought process and experiences, in case they help you handle anxiety from the feed.",
    source: "Blog", href: `${links.blog}/dealing-with-anxiety-social-media/`, tags: ["mental health"],
  },
  {
    title: "How to deal with anger, the stoic way",
    when: "Mar 2024",
    body: "Lessons from Breakfast with Seneca and The Science of Self Discipline that still apply today.",
    source: "Blog", href: `${links.blog}/dealing-with-anger-stoic-way/`, tags: ["stoicism"],
  },
  {
    title: "How to deal with anxiety, the stoic way",
    when: "Mar 2024",
    body: "Worrying about the future and chasing likes is everywhere. What the stoics would do about it.",
    source: "Blog", href: `${links.blog}/dealing-with-anxiety-stoic-way/`, tags: ["stoicism"],
  },
  {
    title: "Thoughts coming depression",
    when: "Aug 2018",
    body: "Loneliness, food, sleep: a plain list of what the days felt like from the inside.",
    source: "Blog", href: `${links.blog}/thoughts-coming-depression/`, tags: ["mental health"],
  },
  {
    title: "The great confusion: is free will real?",
    when: "Aug 2016",
    body: "If everything happens for a reason, are we choosing anything at all? An early one.",
    source: "Blog", href: `${links.blog}/the-great-confusion-is-freewill-real/`, tags: ["philosophy"],
  },
];

// ---------- community ----------
export const communities = [
  {
    name: "Delhi Devs Rebooted",
    role: "Head of Community",
    when: "May 2025 – now",
    body: "Bringing developers across Delhi NCR into one place to collaborate, solve problems and run events together.",
    href: links.delhiDevs,
  },
  {
    name: "The book club where we don’t read books",
    role: "Founder",
    when: "Jun 2026 – now",
    body: "Small meetups for readers and open-minded people. Some talk about books, mostly real conversations and new friends.",
  },
  {
    name: "The Good People Circle",
    role: "Founder",
    when: "2023 – Nov 2025",
    body: "Friends, then internet friends, meeting each other in person. 17 meetups, including a mental health edition.",
  },
  {
    name: "Open Community of Developers (OCD India)",
    role: "Co-Lead",
    when: "Sep 2022 – Oct 2024",
    body: "Ran Huddles, technical meetups across Delhi NCR on open source, cloud, Kubernetes, Elasticsearch and Apache Druid.",
  },
];

// ---------- music ----------
const spotifyAlbum = (id: string) => `https://open.spotify.com/album/${id}`;
const ig = (path: string) => `https://www.instagram.com/life_of_gulyani/${path}/`;

export type Release = { title: string; year: number; kind: "Album" | "Single" | "Feature"; cover: string; href: string; note?: string };

/** Newest first. Covers are from Spotify. */
export const releases: Release[] = [
  { title: "i saw magic and kept it", year: 2026, kind: "Album", cover: "/music/cover-i-saw-magic.jpg", href: spotifyAlbum("3bwL7Qs2wVneNINsTMrAMZ"), note: "9 tracks" },
  { title: "Chaos Never Ends", year: 2025, kind: "Album", cover: "/music/cover-chaos-never-ends.jpg", href: spotifyAlbum("6BjzM005GuebaY8ny1kp1t"), note: "12 tracks" },
  { title: "i'm sensitive", year: 2025, kind: "Album", cover: "/music/cover-im-sensitive.jpg", href: spotifyAlbum("7byjNMDkv3vaAuGn5Yp285") },
  { title: "Riot (Family Mix)", year: 2025, kind: "Feature", cover: "/music/cover-riot.jpg", href: "https://open.spotify.com/track/6X2zjQnYcC2sh7ZYx05fls", note: "Khamsin and friends, 56K+ streams" },
  { title: "Chaos Theory", year: 2024, kind: "Album", cover: "/music/cover-chaos-theory.jpg", href: spotifyAlbum("62AMBjd2tAEThzQ9SHwMrR"), note: "12 tracks" },
  { title: "Khud ki Talash", year: 2024, kind: "Single", cover: "/music/cover-khud-ki-talash.jpg", href: spotifyAlbum("0iIRL6PTLG0YoOTgjhq4sd") },
  { title: "Finding Happiness", year: 2024, kind: "Single", cover: "/music/cover-finding-happiness.jpg", href: spotifyAlbum("6SGIJpc6XTKo5cfvkUX92B") },
  { title: "Dream", year: 2022, kind: "Single", cover: "/music/cover-dream.jpg", href: spotifyAlbum("2ZYW2UOrTyBWfm5zODkjog") },
  { title: "why do i even try...", year: 2022, kind: "Single", cover: "/music/cover-why-do-i-even-try.jpg", href: spotifyAlbum("4u5m8shPyQl1Whr3uwGFtn") },
  { title: "Suffocating", year: 2022, kind: "Single", cover: "/music/cover-suffocating.jpg", href: spotifyAlbum("6LBx2kdE0M4FuomshHKrvP") },
  { title: "Rise And Fall", year: 2021, kind: "Single", cover: "/music/cover-rise-and-fall.jpg", href: spotifyAlbum("0EhB37HXb9OU0bL6GieGDj") },
];

export type Clip = { img: string; title: string; href: string };

/** Late-night sessions, from Instagram. */
export const studioClips: Clip[] = [
  { img: "/music/prod-phase-plant.jpg", title: "3 AM, playing around with Phase Plant", href: ig("reel/DfNxe3sTthj") },
  { img: "/music/prod-cube.jpg", title: "Lunacy Audio’s Cube keeps blowing my mind", href: ig("reel/DeAa58zTTe6") },
  { img: "/music/prod-dnb.jpg", title: "DnB plus Indian vocals", href: ig("reel/Da6MUH1zlqL") },
  { img: "/music/prod-kilo-beat.jpg", title: "A “100 rupees a kilo” type beat", href: ig("reel/DaJRBPQzXFu") },
  { img: "/music/prod-red-room.jpg", title: "The red room, Ableton open", href: ig("reel/DUgpeVCE5WW") },
];

/** Gigs, from Instagram. */
export const gigs: Clip[] = [
  { img: "/music/lollapalooza-gate.jpg", title: "Lollapalooza India, Mumbai", href: ig("p/DUF3scZk0Gso97hJfm6nXMkaYNyFrBNpiTXgNM0") },
  { img: "/music/linkin-park.jpg", title: "Linkin Park at Lollapalooza", href: ig("reel/DT9flgGCJuI") },
  { img: "/music/sammy-virji.jpg", title: "Sammy Virji at Lollapalooza", href: ig("reel/DT8rjm6DQiM") },
  { img: "/music/tiesto-dome.jpg", title: "Tiësto at Dome SVP Stadium, Mumbai", href: ig("reel/DUBWFrGkuSl") },
  { img: "/music/flowdan.jpg", title: "Flowdan in New Delhi", href: ig("reel/DcWuj_QSSFn") },
  { img: "/music/lolla-drops.jpg", title: "Lollapalooza: the drops", href: ig("p/DULuLhAE_p_wykf3cicuMDBzueQTeKiq15pHuI0") },
  { img: "/music/gig-axwell-selfie.jpg", title: "Axwell, Delhi NCR", href: ig("reel/DTAKPC1k-mNZTrYabRrqkcUMP1XMINuS2J8-ug0") },
  { img: "/music/armin.jpg", title: "Armin van Buuren, India tour", href: ig("reel/DRUulLzkrAm") },
  { img: "/music/zedd-stage.jpg", title: "Zedd, India tour", href: ig("reel/DRMz2PJkohk") },
  { img: "/music/gig-laser-selfie.jpg", title: "Under the lasers at Zedd", href: ig("reel/DRMyrSkEhk-") },
];
