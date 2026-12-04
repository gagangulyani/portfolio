import { links } from "../../content";
import { EYE, UP } from "../plan";
import { LEDGE_Y } from "../outdoor";
import { deg, type Ctx, type Room, type RoomId, type Spot } from "./shared";
import { buildHall } from "./hall";
import { buildLiving } from "./living";
import { buildWork } from "./work";
import { buildLanding } from "./landing";
import { buildStudio } from "./studio";
import { buildRooftop } from "./rooftop";
import { buildGarden } from "./garden";
import { placeReminders } from "./citadel";
import { houseAssets } from "../assets";

export * from "./shared";

/** Where you stand, in tour order. yaw 0 looks toward -z, positive turns left. */
export const spots: Spot[] = [
  { id: "hall", room: "hall", pos: [-0.3, EYE, 2.2], yaw: deg(4), pitch: deg(4), title: "Hallway", caption: "Come in. The living room and workroom open off the hall, and the stairs go up to the studio and the rooftop." },
  { id: "living", room: "living", pos: [-5.75, EYE, 1.7], yaw: 0, pitch: deg(2), title: "Living room", caption: "Where the community lives: Delhi Devs meetups and the book club.", page: "/community" },
  { id: "living-records", room: "living", pos: [-3.6, 1.55, -2.4], yaw: deg(32), pitch: deg(-12), title: "The record player", caption: "Gagan's own records: hold on the turntable to play them. The records leaning beside it are every job so far, as a tracklist.", page: "/work" },
  { id: "living-wall", room: "living", pos: [-5.75, EYE, -1.6], yaw: deg(180), pitch: deg(3), title: "Meetup wall", caption: "Photos from meetups I’ve hosted across Delhi NCR.", page: "/community" },
  { id: "work", room: "work", pos: [5.6, 1.5, -2.2], yaw: deg(-70), pitch: deg(-4), title: "Workroom", caption: "Where I build. The screens show MoshGrid, Delhi Devs and my GitHub projects.", page: "/projects" },
  { id: "work-photo", room: "work", pos: [3.4, EYE, -0.9], yaw: deg(-90), pitch: deg(2), title: "Photography corner", caption: "A wall of photos I’ve shot and put on Unsplash. Tap a print to open it there.", page: "/photos" },
  { id: "work-prints", room: "work", pos: [5.9, EYE, -1.0], yaw: deg(180), pitch: deg(1), title: "Big prints", caption: "My favourite shots, printed big: hibiscus from home and a village seen from the mountains. Tap one to open it on Unsplash.", page: "/photos" },
  { id: "landing", room: "landing", pos: [-0.85, UP + EYE, -2.0], yaw: deg(-6), pitch: deg(2), title: "Reading nook", caption: "Things I’ve written, pinned to the board. Click it to read them.", page: "/notes" },
  { id: "studio", room: "studio", pos: [-5.75, UP + 1.5, -2.2], yaw: 0, pitch: deg(-6), title: "Studio", caption: "Where I make music. Hit the speakers to play a beat.", page: "/studio" },
  { id: "studio-making", room: "studio", pos: [-4.9, UP + EYE, -0.4], yaw: deg(-90), pitch: deg(1), title: "3 AM sessions", caption: "Clips of whatever I’m cooking late at night: Phase Plant, Cube, DnB with Indian vocals. Tap one to watch it.", page: "/studio" },
  { id: "studio-wall", room: "studio", pos: [-6.0, UP + EYE, -0.5], yaw: deg(90), pitch: deg(2), title: "Releases", caption: "Four albums and six singles on Spotify since 2021. Tap a sleeve to listen.", page: "/studio" },
  { id: "studio-gigs", room: "studio", pos: [-5.75, UP + EYE, -1.4], yaw: deg(180), pitch: deg(1), title: "Front row", caption: "Lollapalooza, Linkin Park, Tiësto, Zedd, Armin, Flowdan. I go to every gig I can.", page: "/studio" },
  { id: "mosh", room: "mosh", pos: [3.5, UP + EYE, 2.0], yaw: deg(-28), pitch: deg(2), title: "The pit", caption: "MoshGrid: find your friends in the crowd, even when the network dies.", href: links.moshgrid, cta: "Open MoshGrid" },
  { id: "mosh-phones", room: "mosh", pos: [5.75, UP + 1.5, -0.6], yaw: 0, pitch: deg(4), title: "MoshGrid, up close", caption: "Real screens from the app: find a friend, chat with your crew, call for help.", href: links.moshgrid, cta: "Open MoshGrid" },
  { id: "contact", room: "contact", pos: [0, EYE, -5.6], yaw: 0, pitch: deg(2), title: "Say hi", caption: "Write to me about product, side projects, meetups, or which gig you’re going to next. Or book a call.", href: links.email, cta: "Email me" },
  { id: "stoa", room: "stoa", pos: [0, LEDGE_Y + EYE, -68.2], yaw: deg(8), pitch: deg(6), title: "The Stoa", caption: "Up the mountain, past the river: a porch for the Stoic philosophers, one bay each. Hold E at a bay to read its line." },
];


/** A live web page shown on a screen: House puts it in an iframe behind the canvas, seen through `hole`. */

export function buildHouse(ctx: Ctx) {
  // each room's models and textures are filed under its id, so the house knows when that room is ready
  const a = houseAssets();
  const build: [RoomId, (c: Ctx) => Room][] = [["hall", buildHall], ["living", buildLiving], ["work", buildWork], ["landing", buildLanding], ["studio", buildStudio], ["mosh", buildRooftop], ["contact", buildGarden]];
  const rooms: Room[] = build.map(([id, fn]) => a.scope(id, () => fn(ctx)));
  placeReminders(ctx, rooms);
  return rooms;
}
