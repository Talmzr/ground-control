// The stage designs (Tal's drafts in /stage-drafts/art) as ready-to-draw canvases for the big screen.
// Each piece is drawn once, pixel by pixel, then cached: the lanes only copy canvases each frame.
// Backdrops are 320 x 485, half a lane, and are drawn at 2x; the moving pieces are drawn live by lanes.js.

import { launchBackdrop, PAD_TOP } from "/stage-drafts/art/launch.js";
import { ROOM_SIGN, badge, blast, bolt, flightBackdrop, spark } from "/stage-drafts/art/flight.js";
import { CARD_LANDER_Y, SITES, card, hardLanding, lander, landingBackdrop, parachute, pit } from "/stage-drafts/art/landing.js";
import { baseBackdrop, devil, flag, landerTop, moduleArt, plot } from "/stage-drafts/art/base.js";
import { burning, rocket, turned } from "/stage-drafts/art/rocket.js";
import { flame, puff, rock } from "/stage-drafts/art/draft-kit.js";
import { Pix, random } from "/ship/art/pixels.js";

export { CARD_LANDER_Y, PAD_TOP, ROOM_SIGN, SITES };

const cache = new Map();
/** A canvas made once from a Pix (or anything with .canvas()), then reused. */
function once(key, make) {
  if (!cache.has(key)) {
    const art = make();
    const canvas = art.canvas ? art.canvas() : art;
    for (const k of ["edge", "bells"]) if (art[k]) canvas[k] = art[k];
    cache.set(key, canvas);
  }
  return cache.get(key);
}

/** Thin falling streaks on a transparent layer, scrolled down the flight lane to show speed. */
function streaks() {
  const p = new Pix(320, 485);
  const rand = random(57);
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rand() * 320);
    const y = Math.floor(rand() * 485);
    const long = 8 + Math.floor(rand() * 26);
    p.rect(x, y, 1, long, "#a9b0cc33").rect(x, y + long - 3, 1, 3, "#dfe8ff66");
  }
  return p;
}

export const A = {
  backdrop: (stage) => once(`bg-${stage}`, { launch: launchBackdrop, flight: flightBackdrop, landing: landingBackdrop, base: baseBackdrop }[stage]),
  streaks: () => once("streaks", streaks),
  rocket: (team) => once(`rocket-${team}`, () => rocket(team)),
  /** The rocket with its engines lit; two flame seeds to flicker between. */
  burning: (team, height, frame) => once(`burn-${team}-${height}-${frame}`, () => burning(team, height, frame ? 9 : 4)),
  orbiter: (team) => once(`orbit-${team}`, () => turned(burning(team, 66))),
  puff: (r, seed) => once(`puff-${r}-${seed}`, () => puff(r, seed)),
  rock: (r, seed) => once(`rock-${r}-${seed}`, () => rock(r, seed)),
  bolt: (team) => once(`bolt-${team}`, () => bolt(team)),
  blast: (step) => once(`blast-${step}`, () => blast(step)),
  spark: (seed) => once(`spark-${seed}`, () => spark(seed)),
  badge: (room) => once(`badge-${room}`, () => badge(ROOM_SIGN[room] ?? "HATCH")),
  lander: (team) => once(`lander-${team}`, () => lander(team)),
  landerFlame: (frame) => once(`lflame-${frame}`, () => flame(16, 28, frame ? 6 : 4)),
  chute: (team) => once(`chute-${team}`, () => parachute(team)),
  card: (site) => once(`card-${site}`, () => card(site, null)),
  /** The site card with the team's lander on it (the phone's vote buttons). */
  siteCard: (site, team) => once(`card-${site}-${team}`, () => card(site, team)),
  hardLanding: (team) => once(`hard-${team}`, () => hardLanding(team)),
  pit: () => once("pit", pit),
  landerTop: (team) => once(`top-${team}`, () => landerTop(team)),
  plot: () => once("plot", plot),
  module: (kind) => once(`module-${kind}`, () => moduleArt(kind.toUpperCase())),
  flag: (team) => once(`flag-${team}`, () => flag(team)),
  devil: (frame) => once(`devil-${frame}`, () => devil(frame)),
};

/** Draw a cached piece with its centre at (x, y), `scale` screen pixels per art pixel. */
export function put(ctx, canvas, x, y, scale = 2, ax = 0.5, ay = 0.5) {
  const w = canvas.width * scale;
  const h = canvas.height * scale;
  ctx.drawImage(canvas, Math.round(x - w * ax), Math.round(y - h * ay), w, h);
}
