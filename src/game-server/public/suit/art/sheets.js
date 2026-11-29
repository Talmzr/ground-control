// Review sheets for the astronaut: colours, teams and poses. Shown by ../index.html
// and saved as the pictures in docs/design/astronaut/.

import { C, Pix, random, textWidth, writeText } from "../../ship/art/pixels.js";
import { testFace } from "../../common/head.js";
import { createShip } from "../../ship/ship-map.js";
import { createShipArt } from "../../ship/art/renderer.js";
import { M } from "../../mars-drafts/art/pieces.js";
import { SUIT_NAMES } from "./suits.js";
import { FEET, POSES, SIZE as WALK, walkSprite } from "./walk.js";
import { SIZE as BIG, portrait } from "./portrait.js";

export const SIZES = { colours: [1600, 1580], teams: [1600, 1950], poses: [1600, 1395] };
const TEAMS = ["red", "blue", "green"];

// Made-up test faces, not photos.
const faces = [
  ["#e2b08c", "#3b2a20"], ["#8d5a3b", "#15110f"], ["#f3d2b8", "#d9a43c"], ["#c99068", "#7a3320"], ["#6d452f", "#201713"],
  ["#eec3a0", "#8a5a2c"], ["#d7a27c", "#17120f"], ["#f6dcc8", "#b4502c"], ["#a8704c", "#3a2416"], ["#e8b996", "#c9c2b8"],
].map(([skin, hair]) => testFace({ skin, hair }));
const selfie = (i) => ({ image: faces[i % faces.length] });
const MOODS = ["grin", "flat", "wow"];
const NAMES = ["LEO", "IVY", "MAX", "ZOE", "SAM", "NIA", "OMAR", "LIA", "BEN", "ANA", "TOM", "EVA", "RAJ", "MIA", "KAI"];

// ---------- sheet furniture ----------

/** Pixel lettering, outlined when it sits on a picture. */
function label(ctx, text, x, y, scale = 2, color = "#e8e3db", { align = "centre", edge = false } = {}) {
  const p = new Pix(textWidth(text) + 4, 11, -2, -2);
  const w = textWidth(text);
  writeText(p, text, w / 2, 3.5, color);
  if (edge) p.outline(C.ink);
  const left = align === "left" ? x : x - (w * scale) / 2;
  ctx.drawImage(p.canvas(), Math.round(left - 2 * scale), Math.round(y - 5.5 * scale), p.width * scale, p.height * scale);
}

function heading(ctx, title, subtitle) {
  label(ctx, title, 40, 52, 8, "#ffffff", { align: "left" });
  label(ctx, subtitle, 40, 108, 3, "#adb9bd", { align: "left" });
}

function section(ctx, title, y, width) {
  label(ctx, title, 62, y, 3, "#ffd57d", { align: "left" });
  ctx.fillStyle = "#2b3145";
  ctx.fillRect(30, y - 2, 20, 3);
  const from = 62 + textWidth(title) * 3 + 20;
  ctx.fillRect(from, y - 2, width - 30 - from, 3);
}

/** The ship's floor: cream tiles with a darker joint. */
function floor(ctx, x, y, w, h, tile = 56) {
  ctx.fillStyle = C.ink;
  ctx.fillRect(x - 6, y - 6, w + 12, h + 12);
  ctx.fillStyle = C.floor;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = C.tile;
  for (let i = tile; i < w; i += tile) ctx.fillRect(x + i, y, 4, h);
  for (let j = tile; j < h; j += tile) ctx.fillRect(x, y + j, w, 4);
}

function night(ctx, x, y, w, h) {
  ctx.fillStyle = "#2b3145";
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  ctx.fillStyle = "#171b29";
  ctx.fillRect(x, y, w, h);
}

const put = (ctx, art, x, y, scale) => ctx.drawImage(art, Math.round(x), Math.round(y), art.width * scale, art.height * scale);

// ---------- colours ----------

function colours(ctx, W) {
  heading(ctx, "SUIT COLOURS", "YOUR SUIT COLOUR IS YOURS - YOUR ANTENNA SHOWS YOUR TEAM");

  section(ctx, "TWELVE SUITS", 160, W);
  night(ctx, 40, 190, 1520, 690);
  const who = (i) => (i % 4 === 3 ? { kind: MOODS[Math.floor(i / 4) % 3] } : selfie(i));
  SUIT_NAMES.forEach((suit, i) => {
    const x = 40 + (i % 6) * 253;
    const y = 200 + Math.floor(i / 6) * 345;
    put(ctx, portrait(suit, who(i), { team: TEAMS[(i + Math.floor(i / 6)) % 3] }), x + (253 - BIG.width * 4) / 2, y, 4);
    label(ctx, suit, x + 126, y + BIG.height * 4 + 18, 3);
  });

  section(ctx, "EVERY COLOUR ON EVERY TEAM", 930, W);
  floor(ctx, 40, 960, 1520, 576);
  [...TEAMS, null].forEach((team, row) => {
    const y = 966 + row * 142;
    label(ctx, team ? `${team} team` : "no team", 90, y + 78, 2, team ? C[team][1] : "#ffffff", { edge: true });
    SUIT_NAMES.forEach((suit, i) => put(ctx, walkSprite(suit, who(i), POSES.stand[0], { team }), 142 + i * 117, y, 4));
  });
}

// ---------- teams ----------

/** A made-up crowd with mixed suits, the teams in turn. */
function crowd(count, seed) {
  const pick = random(seed);
  const decks = Object.fromEntries(TEAMS.map((t) => [t, []]));
  return Array.from({ length: count }, (_, i) => {
    const team = TEAMS[i % 3];
    if (!decks[team].length) decks[team] = [...SUIT_NAMES];
    const suit = decks[team].splice(Math.floor(pick() * decks[team].length), 1)[0];
    const who = pick() < 0.75 ? selfie(Math.floor(pick() * faces.length)) : { kind: MOODS[Math.floor(pick() * 3)] };
    const pose = pick() < 0.5 ? POSES.stand[0] : POSES.walk[Math.floor(pick() * 4)];
    return { team, suit, who, pose, name: NAMES[i % NAMES.length] };
  });
}

/** Spread the crowd over the places that pass `free`, keeping them apart; one of them is you. */
function place(people, view, free, seed) {
  const pick = random(seed);
  const taken = [];
  for (const p of people) {
    for (let tries = 0; tries < 4000; tries++) {
      const x = Math.round(view.x + 16 + pick() * (view.w - 32));
      const y = Math.round(view.y + 44 + pick() * (view.h - 50));
      const apart = taken.every((o) => Math.abs(o.x - x) > 34 || Math.abs(o.y - y) > 44);
      if (apart && free(x, y)) {
        taken.push(Object.assign(p, { x, y }));
        break;
      }
    }
  }
  Object.assign(taken[Math.floor(taken.length / 2)], { you: true, name: "YOU" });
  return taken.sort((a, b) => a.y - b.y);
}

/** One astronaut in world units, feet at (x, y), with the name above; a yellow oval marks you. */
function walker(ctx, { x, y, suit, team, who, name, pose, you = false }) {
  if (you) {
    const ring = new Pix(30, 10, -15, -5);
    ring.disc(0, 0, 13, C.ink, 4.6).disc(0, 0, 12, C.amber[1], 3.6).disc(0, 0, 9, 0, 2.2);
    ctx.drawImage(ring.canvas(), x - 15, y - 4);
  }
  ctx.drawImage(walkSprite(suit, who, pose, { team, shadow: !you }), x - FEET.x, y - FEET.y);
  label(ctx, name, x, y - FEET.y - 4, 1, you ? C.amber[1] : "#ffffff", { edge: true });
}

function scene(ctx, [x, y, w, h], view, paint, people) {
  const scale = w / view.w;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x - view.x * scale, y - view.y * scale);
  ctx.scale(scale, scale);
  paint(scale);
  ctx.imageSmoothingEnabled = false;
  for (const p of people) walker(ctx, p);
  ctx.restore();
}

function teams(ctx, W) {
  heading(ctx, "TEAMS BY ANTENNA", "SUITS ARE MIXED - THE BULB AND STEM TAKE THE TEAM COLOUR");

  section(ctx, "ONE SUIT - THREE TEAMS", 160, W);
  night(ctx, 40, 190, 1520, 350);
  [...TEAMS, null].forEach((team, i) => {
    const x = 40 + i * 380;
    put(ctx, portrait("yellow", selfie(0), { team }), x + (380 - BIG.width * 4) / 2, 196, 4);
    label(ctx, team ? `${team} team` : "no team yet", x + 190, 520, 2, team ? C[team][1] : "#e8e3db");
  });

  section(ctx, "ON THE SHIP - TEAMS MIXED", 590, W);
  // Read the map in one go, so the sheet is complete as soon as the page has loaded.
  const request = new XMLHttpRequest();
  request.open("GET", new URL("../../ship/ship-map.json", import.meta.url), false);
  request.send();
  const map = JSON.parse(request.responseText);
  const ship = createShip(map);
  const art = createShipArt(map);
  const view = { x: 440, y: 292, w: 506, h: 206 };
  scene(ctx, [40, 620, 1520, 620], view, (scale) => art.draw(ctx, { scale, time: 1, names: false }),
    place(crowd(15, 41), view, (x, y) => ship.canStand(x, y), 7));

  section(ctx, "ON MARS", 1292, W);
  const field = { x: 0, y: 0, w: 506, h: 160 };
  scene(ctx, [40, 1322, 1520, 480], field, () => {
    ctx.imageSmoothingEnabled = false;
    const ground = M.ground("near");
    ctx.drawImage(ground, -60, -230);
    // The ground is narrower than this view: carry it on with a mirror image.
    ctx.save();
    ctx.translate((ground.width - 60) * 2, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(ground, -60, -230);
    ctx.restore();
    ctx.drawImage(M.module("habitat", "running"), 10, 8);
    ctx.drawImage(M.module("solar", "running"), 420, 12);
  }, place(crowd(12, 97), field, (x, y) => !(x < 100 && y < 120) && !(x > 390 && y < 125), 23));

  section(ctx, "CLOSE TO PHONE SIZE", 1848, W);
  floor(ctx, 40, 1874, 1520, 56, 40);
  crowd(24, 5).forEach((p, i) => {
    const sharp = document.createElement("canvas");
    sharp.width = WALK.width * 4;
    sharp.height = WALK.height * 4;
    const g = sharp.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.drawImage(walkSprite(p.suit, p.who, POSES.stand[0], { team: p.team }), 0, 0, sharp.width, sharp.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(sharp, 60 + i * 62, 1877, WALK.width * 1.5, WALK.height * 1.5);
    ctx.imageSmoothingEnabled = false;
  });
}

// ---------- poses ----------

function poses(ctx, W) {
  heading(ctx, "PORTHOLE WITH LEGS", "A HUGE HELMET WITH YOUR FACE BEHIND THE GLASS - ON A TINY SUIT");

  section(ctx, "THE LOOK - LARGE VIEW", 160, W);
  night(ctx, 40, 190, 1520, 500);
  [
    ["pink", selfie(0), "red", "PINK - RED TEAM"],
    ["teal", selfie(1), "blue", "TEAL - BLUE TEAM"],
    ["yellow", selfie(2), "green", "YELLOW - GREEN TEAM"],
    ["white", { kind: "grin" }, null, "NO TEAM - NO SELFIE"],
  ].forEach(([suit, who, team, name], i) => {
    put(ctx, portrait(suit, who, { team }), 40 + i * 380 + (380 - BIG.width * 6) / 2, 196, 6);
    label(ctx, name, 40 + i * 380 + 190, 674, 2);
  });

  section(ctx, "WALKING SIZE - ENLARGED", 748, W);
  floor(ctx, 40, 782, 1520, 240);
  [
    ["pink", selfie(0), "red", "SELFIE"], ["teal", selfie(1), "blue", "SELFIE"],
    ["yellow", selfie(2), "green", "SELFIE"], ["lilac", selfie(3), null, "SELFIE"],
    ["orange", { kind: "grin" }, "red", "GRIN"], ["purple", { kind: "flat" }, "blue", "FLAT"],
    ["sand", { kind: "wow" }, "green", "SURPRISED"], ["grey", { kind: "bot" }, "red", "BOT"],
  ].forEach(([suit, who, team, name], i) => {
    put(ctx, walkSprite(suit, who, POSES.stand[0], { team }), 40 + i * 190 + (190 - WALK.width * 7) / 2, 786, 7);
    label(ctx, name, 40 + i * 190 + 95, 1048, 2);
  });

  section(ctx, "STANDING AND WALKING", 1096, W);
  floor(ctx, 40, 1130, 1520, 212);
  [[POSES.stand[0], "STAND"], [POSES.stand[1], "BREATHE"], ...POSES.walk.map((p, i) => [p, `WALK ${i + 1}`])].forEach(([pose, name], i) => {
    const x = 40 + i * 245 + 148 - (WALK.width * 6) / 2 + (i > 1 ? 40 : 0);
    put(ctx, walkSprite("pink", selfie(0), pose, { team: "red" }), x, 1136, 6);
    label(ctx, name, x + (WALK.width * 6) / 2, 1368, 2);
  });
}

/** Draw one sheet, named as in SIZES, on the canvas. */
export function render(canvas, name) {
  const [w, h] = SIZES[name];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#0b0e17";
  ctx.fillRect(0, 0, w, h);
  ({ colours, teams, poses })[name](ctx, w);
}
