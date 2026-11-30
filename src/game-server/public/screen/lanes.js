// One team's lane on the big screen: whatever stage that team is in.
// Lane coordinates: 640 x 970, the top 56 are the header. `g` holds everything a scene needs:
// { ctx, t (seconds), team (state), lane (effects), crew (interpolated players), ship, px }.
// The art is Tal's stage designs (docs/design/stage-drafts, code in /stage-drafts/art), via ./stage-art.js:
// each backdrop is drawn at 2x, and the rocket, ship, lander and crew move on top of it. Mars uses /mars-drafts/art.

import { C, TEAM, bar, drawHead, panel, text } from "./art.js";
import { A, CARD_LANDER_Y, PAD_TOP, SITES, put } from "./stage-art.js";
import { at as marsAt, drawMap } from "/mars-drafts/art/map.js";
import { sceneOf } from "/mars/scene.js";
import { SUITS } from "/suit/art/suits.js";
import { suitOf } from "/suit/art/sprites.js";
import { wayDown } from "/landing-art/art/timeline.js";

export const LW = 640;
export const LH = 970;
const TOP = 56;
const X2 = 2; // screen pixels per design pixel for the backdrops and the big pieces
const STAGE_NAME = { draw: "TEAM DRAW", launch: "LAUNCH", voyage: "VOYAGE", landing: "LANDING", base: "BASE", done: "FINISHED" };
const SITE_NAME = { ice: "ICE CRATER", plain: "FLAT PLAIN", ridge: "RIDGE" };
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const ordinal = (n) => ["1ST", "2ND", "3RD"][n - 1] ?? `${n}TH`;
const flicker = (t) => Math.floor(t * 12) % 2; // which of two flame frames to show

export function drawLane(g, shownStage) {
  const { ctx, team, lane, t } = g;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, LW, LH);
  ctx.clip();
  if (lane.shakeUntil > t) ctx.translate(Math.round(Math.sin(t * 90) * 6), Math.round(Math.cos(t * 70) * 4));
  ({ launch, voyage, landing, base: mars, done: mars }[shownStage] ?? (() => {}))(g);
  ctx.restore();
  header(g, shownStage);
  banner(g);
}

function header({ ctx, team }, stage) {
  const tm = TEAM[team.id];
  ctx.fillStyle = tm.dark;
  ctx.fillRect(0, 0, LW, TOP);
  ctx.fillStyle = tm.color;
  ctx.fillRect(0, 0, LW, TOP - 8);
  text(ctx, `${tm.name} TEAM`, 18, 24, 4, "#ffffff", "left");
  text(ctx, stage === "base" && team.mars ? "MARS BASE" : STAGE_NAME[stage] ?? "", LW - 18, 24, 4, "#ffffff", "right");
  if (team.boosted) text(ctx, "BOOST!", LW / 2 + 40, 24, 3, C.amber[1]);
}

// ---------- 1 Launch: the pad at dusk ----------

function launch({ ctx, team, lane, t }) {
  const lifting = lane.liftoff !== null ? t - lane.liftoff : -1;
  const fuel = lifting >= 0 ? 1 : team.fuel / 100;
  ctx.drawImage(A.backdrop("launch"), 0, 0, LW, LH);

  // Venting vapour while it fuels up, billowing smoke once it lifts.
  const vents = [[10, 74, 386, 4], [13, 96, 392, 9], [9, 196, 392, 6], [7, 214, 388, 2]];
  if (lifting < 0 && fuel > 0.3) {
    vents.forEach(([r, x, y, s], i) => {
      ctx.globalAlpha = clamp01((fuel - 0.3) * 2) * (0.7 + 0.3 * Math.sin(t * 3 + i));
      put(ctx, A.puff(r, s), (x + r) * X2, (y + r - Math.sin(t * 2 + i) * 2) * X2);
    });
    ctx.globalAlpha = 1;
  }

  const rise = lifting >= 0 ? 30 * lifting + 220 * lifting * lifting : 0;
  const shiver = lane.fuelUp > t ? Math.round(Math.sin(t * 60) * 2) : 0;
  const ship = lifting >= 0 ? A.burning(team.id, 224, flicker(t)) : A.rocket(team.id);
  const top = (PAD_TOP - 224) * X2 - rise; // both sprites have the rocket's top at row 0
  ctx.drawImage(ship, Math.round(LW / 2 - (ship.width * X2) / 2) + shiver, Math.round(top), ship.width * X2, ship.height * X2);

  if (lifting >= 0) {
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1;
      const age = Math.min(2.5, lifting) * (0.5 + (i % 4) * 0.18);
      const [r, s] = [[8, 4], [13, 9], [18, 15]][i % 3];
      ctx.globalAlpha = clamp01(1 - lifting / 3);
      put(ctx, A.puff(r, s), LW / 2 + side * (60 + age * 120 + i * 6), PAD_TOP * X2 - 10 - age * 20, X2 + Math.min(1, age));
    }
    ctx.globalAlpha = 1;
  }

  bar(ctx, 586, 150, 32, 520, 0, C.amber[0]); // frame, then a vertical fill
  ctx.fillStyle = fuel >= 1 ? C.green[1] : C.amber[0];
  const h = Math.round(520 * fuel);
  ctx.fillRect(586, 670 - h, 32, h);
  text(ctx, "FUEL", 602, 125, 3);
  text(ctx, `${Math.floor(fuel * 100)}%`, 602, 700, 3);
  if (lifting < 0 && Math.floor(t * 2) % 2 === 0) text(ctx, "SHAKE!", 320, 150, 8, C.amber[1]);
}

// ---------- 2 Voyage: the team's ship from inside, its stations and points ----------

const VOYAGE_CAP = 180; // game.js CONFIG.caps.voyage
const VOTE_S = 8; // game.js CONFIG.voteSeconds
const READY_S = 3; // game.js CONFIG.readySeconds
const BRAKE_S = 6; // game.js CONFIG.brakeSeconds
const VIEW = { x: 70, y: -5, w: 1555 }; // the part of the ship's world shown (ship-map.json, nose to the right)
const VK = LW / VIEW.w; // screen pixels per world unit
const VTOP = 250; // where the ship starts on the lane
const toLane = (x, y) => ({ x: (x - VIEW.x) * VK, y: VTOP + (y - VIEW.y) * VK });
const VPOINTS = { "commons": "+2", "bridge": "+15", "port-thruster": "+15", "starboard-thruster": "+15", "fusion-core": "+15", "lookout": "+5", "power-bay": "+10", "hydroponics": "+10", "signal-deck": "+5", "chart-room": "+10", "sick-bay": "+5", "cargo-hold": "+5", "watch-room": "+5" }; // game.js CONFIG.voyage.tasks

function voyage(g) {
  const { ctx, team, lane, t, crew, ship } = g;
  ctx.drawImage(A.backdrop("voyage"), 0, 0, LW, LH);
  const v = team.voyage ?? { points: 0, stations: {}, rocks: [] };
  const broken = new Set(Object.keys(v.stations).filter((r) => v.stations[r].broken)); // red alarm until repaired

  // The ship as it is (not rotated), scaled to the lane's width.
  if (ship.art) {
    ctx.save();
    ctx.translate(-VIEW.x * VK, VTOP - VIEW.y * VK);
    ctx.scale(VK, VK);
    // The renderer paints its own still space backdrop first; skip it so the lane's backdrop shows.
    const drawImage = ctx.drawImage;
    ctx.drawImage = function (img, ...a) {
      if (ship.space && a.length === 4 && a[0] === ship.space.left && a[1] === ship.space.top) return;
      return drawImage.call(this, img, ...a);
    };
    try {
      ship.art.draw(ctx, { scale: VK * g.px, time: t, alarm: broken, names: false, players: [] });
    } finally {
      delete ctx.drawImage;
    }
    ctx.restore();
  }

  // Each station: its repair sign and points when free, dimmed with the seconds left while it cools.
  for (const s of ship.data?.stations ?? []) {
    const info = v.stations[s.room] ?? {};
    const cooling = Array.isArray(info.cooling) ? (info.cooling.length >= 2 ? Math.min(...info.cooling) : null) : info.cooling;
    const at = toLane(s.x, s.y);
    ctx.globalAlpha = cooling ? 0.35 : 1;
    put(ctx, A.badge(s.room), at.x, at.y, 1);
    ctx.globalAlpha = 1;
    if (cooling) text(ctx, Math.ceil(cooling), at.x, at.y, 3, "#ffffff");
    else if (info.broken) text(ctx, "REPAIR", at.x, at.y - 24, 2, C.red[1]);
    else if (!info.taken) text(ctx, VPOINTS[s.room] ?? "", at.x, at.y - 24, 2, C.amber[1]);
  }

  // Teammates as heads on the map, each in a ring of their suit colour. The astronaut would be about 14 px tall
  // here (0.41 px per ship unit), too small for the face to read, so the lane keeps the heads (docs/SUIT-IMPLEMENTATION.md).
  for (const c of crew) {
    const at = toLane(c.x, c.y);
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(at.x, at.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = SUITS[suitOf(c.p)].tones[0];
    ctx.beginPath();
    ctx.arc(at.x, at.y, 9.5, 0, Math.PI * 2);
    ctx.fill();
    drawHead(ctx, c.p, at.x, at.y, 7, 0, C.ink);
  }

  // The score: the largest thing in the lane, with the rank and the time left.
  panel(ctx, 20, 72, 600, 150, "#15141bdd");
  text(ctx, team.points ?? v.points, 320, 140, 12, C.amber[1]); // the whole game's score
  text(ctx, "POINTS", 320, 196, 3, "#ffffff");
  if (team.rank) text(ctx, ordinal(team.rank), 70, 140, 5, "#ffffff");
  text(ctx, Math.max(0, Math.ceil(VOYAGE_CAP - team.stageTime)), 570, 140, 5, "#ffffff");

  // The latest tasks done, newest first.
  lane.feed = (lane.feed ?? []).filter((f) => t - f.t0 < 6).slice(-6);
  lane.feed.slice().reverse().forEach((f, i) => {
    ctx.globalAlpha = Math.max(0.3, 1 - (t - f.t0) / 6);
    text(ctx, f.text, 30, VTOP + 400 + i * 40, 3, "#ffffff", "left");
  });
  ctx.globalAlpha = 1;

  // "+15" rising from the room where a task was done.
  lane.pops = (lane.pops ?? []).filter((f) => t - f.t0 < 1.2);
  for (const f of lane.pops) {
    const at = toLane(f.x, f.y);
    text(ctx, f.text, at.x, at.y - 20 - (t - f.t0) * 50, 4, C.amber[1]);
  }
}

// ---------- 3 Landing: vote a site, brake, touch down ----------

const siteCentre = (id) => ({ x: (SITES[id].x + 48) * X2, y: (SITES[id].y + 36) * X2 });

function landing(g) {
  const { ctx, team, lane, t } = g;
  if (team.landing === "touchdown") return touchdown(g);
  ctx.drawImage(A.backdrop("landing"), 0, 0, LW, LH);
  put(ctx, A.orbiter(team.id), 236 * X2, 94 * X2, X2, 0, 0);

  if (team.landing === "vote") {
    const best = Math.max(...team.votes);
    ["ice", "plain", "ridge"].forEach((id, i) => {
      const lead = best > 0 && team.votes[i] === best;
      const c = siteCentre(id);
      if (lead) {
        ctx.strokeStyle = Math.floor(t * 4) % 2 ? C.amber[1] : "#ffffff";
        ctx.lineWidth = 4;
        ctx.strokeRect(c.x - 100, c.y - 72, 200, 150);
      }
      panel(ctx, c.x - 30, (SITES[id].y - 16) * X2 - 62, 60, 46, lead ? C.amber[0] : "#2a2c35");
      text(ctx, team.votes[i], c.x, (SITES[id].y - 16) * X2 - 38, 4, "#ffffff");
    });
    text(ctx, "VOTE A SITE", 320, 140, 6, "#ffffff");
    text(ctx, Math.max(0, Math.ceil(VOTE_S - team.stageTime)), 320, 210, 8, C.amber[1]);
    return;
  }

  if (team.landing === "ready") {
    // GET READY 3-2-1: the chosen site lights up, then the brake bar starts on every phone.
    const c = siteCentre(team.site ?? "plain");
    ctx.strokeStyle = Math.floor(t * 4) % 2 ? C.amber[1] : "#ffffff";
    ctx.lineWidth = 4;
    ctx.strokeRect(c.x - 100, c.y - 72, 200, 150);
    text(ctx, "GET READY", 320, 140, 6, "#ffffff");
    text(ctx, Math.max(1, Math.ceil(READY_S - (team.stageTime - team.readyAt))), 320, 220, 9, C.amber[1]);
    return;
  }

  // Brake: from orbit down to the chosen site, under the chute and then on the engine.
  const size = team.crewCount || 1;
  const p = clamp01(Math.max((team.stageTime - team.landingAt) / BRAKE_S, team.braked / size) * 0.92);
  const goal = siteCentre(team.site ?? "plain");
  const x = 320 + (goal.x - 320) * p;
  const y = 300 + (goal.y - 60 - 300) * p; // y = the lander's feet
  const site = SITES[team.site ?? "plain"];
  ctx.save();
  ctx.scale(X2, X2); // the dotted way down of landing.png, in the backdrop's pixels
  wayDown(ctx, { x: x / X2, y: y / X2 }, { x: site.x + 48, y: site.y + 40 }, t);
  ctx.restore();
  if (p < 0.6) put(ctx, A.chute(team.id), x, y - 112, X2, 0.5, 1);
  else put(ctx, A.landerFlame(flicker(t)), x, y - 16, X2, 0.5, 0);
  put(ctx, A.lander(team.id), x, y, X2, 0.5, 1);
  text(ctx, "BRAKE!", 320, 140, 8, Math.floor(t * 3) % 2 ? C.amber[1] : "#ffffff");
  text(ctx, `${team.braked}/${size} BRAKED`, 320, 205, 4);
}

/** After touchdown: the chosen site as a big picture, the lander upright or tipped over. */
function touchdown({ ctx, team, lane, t }) {
  ctx.drawImage(A.backdrop("landing"), 0, 0, LW, LH);
  ctx.fillStyle = "#0b0d15aa";
  ctx.fillRect(0, 0, LW, LH);
  const site = team.site ?? "plain";
  const S = 4;
  const card = A.card(site);
  const cx = Math.round((LW - card.width * S) / 2);
  const cy = 330;
  ctx.drawImage(card, cx, cy, card.width * S, card.height * S);
  const soft = lane.touch ? lane.touch.soft : true;
  const age = lane.touch ? t - lane.touch.t0 : 9;
  const lx = cx + (50 + 16) * S; // the lander's place on the card (it is drawn there at half size, so 2x here)
  const ly = cy + (CARD_LANDER_Y[site] + 28) * S;
  if (soft) {
    put(ctx, A.lander(team.id), lx, ly, X2, 0.5, 1);
  } else {
    put(ctx, A.pit(), lx, ly - 10, X2);
    put(ctx, A.hardLanding(team.id), lx, ly + 6, X2, 0.5, 1);
  }
  if (age < 1.5) {
    ctx.globalAlpha = clamp01(1.5 - age);
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      put(ctx, A.puff(8 + (i % 3) * 3, 4 + i), lx + side * (60 + age * 90 + i * 8), ly - 10 - (i % 3) * 10);
    }
    ctx.globalAlpha = 1;
  }
  text(ctx, SITE_NAME[site] ?? "", 320, cy + card.height * S + 34, 4);
  text(ctx, soft ? "SOFT LANDING!" : "CRASH! DIGGING OUT", 320, 200, soft ? 6 : 5, soft ? C.green[1] : C.red[1]);
}

// ---------- 4 Base (and done): the surface from above ----------

/** Mars base: Tal's Mars map (public/mars-drafts) with the live state; points, rank, feed and rising points. */
function mars(g) {
  const { ctx, team, lane, t, crew } = g;
  const players = crew.map((c) => ({ ...c.p, x: c.x, y: c.y, connected: true }));
  drawMap(ctx, sceneOf(team, players, { time: t }));
  // Score panel as in public/mars-drafts/art/projector.js: points largest, rank, POINTS, time left.
  panel(ctx, 194, 62, 226, 86, "#15141bdd");
  text(ctx, team.points ?? 0, 307, 90, 7, C.amber[1]);
  if (team.rank) text(ctx, ordinal(team.rank), 208, 129, 3, "#ffffff", "left");
  text(ctx, "POINTS", 307, 129, 2, "#ffffff");
  if (team.left != null) text(ctx, clock(team.left), 406, 129, 3, "#ffffff", "right");
  lane.feed = (lane.feed ?? []).filter((f) => t - f.t0 < 6).slice(-4);
  lane.feed.slice().reverse().forEach((f, i) => {
    ctx.globalAlpha = Math.max(0.3, 1 - (t - f.t0) / 6);
    text(ctx, f.text, LW - 20, LH - 40 - i * 34, 3, "#ffffff", "right");
  });
  ctx.globalAlpha = 1;
  lane.marsPops = (lane.marsPops ?? []).filter((f) => t - f.t0 < 1.2);
  for (const f of lane.marsPops) {
    const s = marsAt(f.x, f.y);
    text(ctx, f.text, s.x, s.y - 40 - (t - f.t0) * 50, 4, C.amber[1]);
  }
}

function banner({ ctx, lane, t, team }) {
  const b = lane.banners.at(-1);
  if (!b || t - b.t0 > 2.4) return;
  const age = t - b.t0;
  if (team.mars && team.stage === "base" && b.text === "SABOTAGE!") {
    // Mars: the red box of public/mars-drafts/art/projector.js.
    panel(ctx, 130, 420, 380, 70, C.red[0]);
    text(ctx, b.text, 320, 456, 6, "#ffffff");
    return;
  }
  const size = Math.round(Math.min(1, age * 8) * 8);
  if (!size) return;
  ctx.fillStyle = "#15141bdd";
  ctx.fillRect(0, 330, LW, 120);
  ctx.fillStyle = b.color;
  ctx.fillRect(0, 330, LW, 8);
  ctx.fillRect(0, 442, LW, 8);
  text(ctx, b.text, LW / 2, 390, b.text.length > 11 ? Math.min(size, 6) : size, b.color);
  if (b.sub) text(ctx, b.sub, LW / 2, 430, 3, "#ffffff");
}

export { STAGE_NAME, clock, ordinal };
