// Canvas drawing for the phone: pixel text, sprites, faces and one view per stage.
// Stage views draw in CSS pixels (the caller sets the device-pixel transform); world views take `dpr`.
import { C, Pix, random, textWidth, writeText } from "/ship/art/pixels.js";
import { drawBackground, drawPlayer, drawShip } from "/ship/ship-render.js";

export const TEAM = { red: C.red, blue: C.blue, green: C.green };
export const LANDER = { x: 480, y: 1400 }; // same as game.js
const SELF = "#ffe14d";

const cache = new Map();
const cached = (key, make) => (cache.has(key) ? cache.get(key) : cache.set(key, make()).get(key));

// ---------- pixel text ----------

/** The art's pixel font, outlined in ink, at 1 pixel per art pixel. Unknown characters become spaces. */
export function pxCanvas(text, color = "#ffffff", outline = C.ink) {
  const clean = String(text).toUpperCase().replace(/[^A-Z0-9 !-]/g, " ");
  return cached(`t|${clean}|${color}|${outline}`, () => {
    const pix = new Pix(textWidth(clean) + 4, 11);
    writeText(pix, clean, pix.width / 2, 5.5, color);
    if (outline) pix.outline(outline);
    return pix.canvas();
  });
}

/** A DOM canvas showing pixel text at a whole-number scale. */
export function pxElement(text, scale = 3, color, outline) {
  const src = pxCanvas(text, color, outline);
  const el = document.createElement("canvas");
  el.width = src.width;
  el.height = src.height;
  el.getContext("2d").drawImage(src, 0, 0);
  el.style.width = `${src.width * scale}px`;
  el.style.height = `${src.height * scale}px`;
  el.setAttribute("aria-label", text);
  return el;
}

export function label(ctx, text, x, y, scale = 2, color) {
  const src = pxCanvas(text, color);
  ctx.drawImage(src, Math.round(x - (src.width * scale) / 2), Math.round(y - (src.height * scale) / 2), src.width * scale, src.height * scale);
}

// ---------- faces ----------

const images = new Map();
/** The player's selfie as a loaded image, or null. */
export function faceOf(player) {
  if (!player?.avatar) return null;
  let img = images.get(player.avatar);
  if (!img) {
    img = new Image();
    img.src = player.avatar;
    images.set(player.avatar, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

// Heads (the selfie on a round, flat face) come from /common/head.js; a plain clipped circle until it loads.
let heads = null;
import("/common/head.js").then((m) => (heads = m.createHeads())).catch(() => {});

export function drawHead(ctx, image, x, y, radius, yaw = 0) {
  if (image && heads) {
    try {
      return heads.draw(ctx, { image, x, y, radius, yaw });
    } catch {
      heads = null;
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#f0c9a4";
  ctx.fill();
  ctx.clip();
  if (image) {
    const s = Math.min(image.naturalWidth, image.naturalHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(image, (image.naturalWidth - s) / 2, (image.naturalHeight - s) / 2, s, s, x - radius, y - radius, radius * 2, radius * 2);
  } else {
    const u = radius / 6; // a pixel face for players who skipped the selfie
    ctx.fillStyle = C.ink;
    ctx.fillRect(x - 3 * u, y - 1.5 * u, 1.5 * u, 1.5 * u);
    ctx.fillRect(x + 1.5 * u, y - 1.5 * u, 1.5 * u, 1.5 * u);
    ctx.fillRect(x - 2 * u, y + 2 * u, 4 * u, u);
  }
  ctx.restore();
  ctx.lineWidth = Math.max(1, radius / 8);
  ctx.strokeStyle = C.ink;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
}

/** A small DOM canvas with one face, for the roster and the result screen. */
export function faceElement(player, size = 64) {
  const el = document.createElement("canvas");
  const dpr = devicePixelRatio || 1;
  el.width = el.height = size * dpr;
  const paint = () => {
    const ctx = el.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawHead(ctx, faceOf(player), size / 2, size / 2, size / 2 - 3);
  };
  paint();
  if (player?.avatar && !faceOf(player)) images.get(player.avatar).addEventListener("load", paint, { once: true });
  return el;
}

// ---------- sprites ----------

const darken = (hex, k) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`;

function rocket(team) {
  return cached(`rocket-${team}`, () => {
    const [b, l, d] = TEAM[team];
    const pix = new Pix(15, 21);
    pix.bitmap([
      "......R......",
      ".....RRR.....",
      ".....RLR.....",
      "....RRRRD....",
      "....HWWWS....",
      "...HWWWWWS...",
      "...HWBBBWS...",
      "...HWBTBWS...",
      "...HWBBBWS...",
      "...HWWWWWS...",
      "...HWWWWWS...",
      "...HRRRRRD...",
      "...HWWWWWS...",
      "..RHWWWWWSD..",
      ".RRHWWWWWSDD.",
      "RRRHWWWWWSDDD",
      "RR.GGKKKGG.DD",
      "R...GKKKG...D",
      "....G...G....",
    ], 1, 1, { R: b, L: l, D: d, W: C.white[0], H: C.white[1], S: C.white[2], B: C.teal[2], T: C.teal[1], G: C.steel[0], K: C.steel[2] });
    return pix.outline(C.ink).canvas();
  });
}

function asteroid(n) {
  return cached(`rock-${n}`, () => {
    const r = random(n * 977 + 3);
    const pix = new Pix(20, 20);
    pix.disc(10, 10, 8 + r(), C.metal[2], 7 + r());
    pix.disc(9, 9, 6.5, C.metal[0]);
    pix.disc(7, 7, 2.5, C.metal[1]);
    for (let i = 0; i < 3; i++) pix.disc(6 + r() * 8, 8 + r() * 6, 1.4 + r(), C.metal[2]);
    return pix.outline(C.ink).canvas();
  });
}

function lander() {
  return cached("lander", () => {
    const pix = new Pix(30, 26);
    pix.line(6, 14, 2, 23, C.steel[2], 2).line(24, 14, 28, 23, C.steel[2], 2);
    pix.rect(0, 22, 6, 2, C.steel[0]).rect(24, 22, 6, 2, C.steel[0]);
    pix.disc(15, 10, 10, C.white[0], 8).rect(5, 10, 21, 7, C.white[2]);
    pix.disc(15, 8, 3.5, C.teal[2]).disc(14, 7, 1.5, C.teal[1]);
    pix.rect(11, 17, 9, 4, C.steel[2]);
    return pix.outline(C.ink).canvas();
  });
}

/** One icon per base module kind, about 20 art pixels wide. */
function module(kind) {
  return cached(`mod-${kind}`, () => {
    const pix = new Pix(24, 22);
    if (kind === "habitat") pix.disc(12, 15, 10, C.white[0], 8).rect(2, 15, 21, 5, C.white[2]).rect(9, 13, 6, 7, C.amber[0]).rect(15, 9, 3, 3, C.teal[1]);
    if (kind === "solar") pix.rect(11, 12, 2, 8, C.steel[2]).poly([[2, 2], [22, 2], [20, 12], [4, 12]], C.blue[2]).path([[7, 2], [7, 12]], C.blue[1]).path([[12, 2], [12, 12]], C.blue[1]).path([[17, 2], [17, 12]], C.blue[1]).rect(6, 19, 12, 2, C.steel[0]);
    if (kind === "greenhouse") pix.disc(12, 14, 10, C.teal[1], 9).rect(2, 14, 21, 6, C.teal[2]).disc(8, 14, 3, C.green[0]).disc(15, 12, 4, C.green[1]).disc(13, 15, 2, C.green[2]);
    if (kind === "antenna") pix.rect(11, 8, 2, 12, C.steel[2]).disc(12, 7, 8, C.white[0], 5).disc(12, 5, 5, C.white[2], 2).rect(11, 1, 2, 4, C.red[0]).rect(5, 19, 14, 2, C.steel[0]);
    if (kind === "garage") pix.rect(1, 6, 22, 15, C.amber[0]).rect(1, 4, 22, 3, C.amber[2]).rect(5, 10, 14, 11, C.dark[0]).path([[5, 13], [18, 13]], C.dark[1]).path([[5, 16], [18, 16]], C.dark[1]);
    return pix.outline(C.ink).canvas();
  });
}

function sprite(ctx, img, x, y, scale = 1) {
  ctx.drawImage(img, Math.round(x - (img.width * scale) / 2), Math.round(y - (img.height * scale) / 2), img.width * scale, img.height * scale);
}

const STARS = (() => {
  const r = random(7);
  return Array.from({ length: 90 }, () => ({ x: r(), y: r(), s: r() < 0.2 ? 2 : 1 }));
})();

function stars(ctx, w, h, scroll = 0) {
  ctx.fillStyle = "#090a11";
  ctx.fillRect(0, 0, w, h);
  for (const s of STARS) {
    ctx.fillStyle = s.s > 1 ? "#e6ebec" : "#6e727b";
    ctx.fillRect(Math.round(s.x * w), Math.round(((s.y + scroll * s.s) % 1) * h), s.s * 2, s.s * 2);
  }
}

function bar(ctx, x, y, w, h, part, color, text) {
  ctx.fillStyle = C.ink;
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = "#22242e";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, part))), h);
  if (text) label(ctx, text, x + w / 2, y + h / 2, 2);
}

function flame(ctx, x, y, size, time) {
  for (const [spread, reach, color] of [[1, 1, "#d2521f"], [0.65, 0.7, "#f69a2e"], [0.3, 0.4, "#ffe39a"]]) {
    for (let dx = -spread * size; dx <= spread * size; dx += 3) {
      const shape = 1 - (dx / (spread * size + 2)) ** 2;
      const len = Math.round(size * 2.2 * reach * shape * (0.7 + 0.4 * Math.abs(Math.sin(time * 23 + dx))));
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x + dx), y, 3, len);
    }
  }
}

// ---------- stage views ----------

export function drawLaunch(ctx, w, h, { team, time, kick }) {
  const fuel = team.fuel / 100;
  const bands = ["#1c3557", "#1a2f4c", "#172941", "#132236", "#0f1a2b", "#0b1320"];
  bands.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, Math.round((h * (5 - i)) / 6), w, Math.ceil(h / 6));
  });
  for (const s of STARS.slice(0, 40)) {
    ctx.fillStyle = "#6e727b";
    ctx.fillRect(Math.round(s.x * w), Math.round(s.y * h * 0.5), 2, 2);
  }
  const ground = Math.round(h * 0.84);
  ctx.fillStyle = C.dark[0];
  ctx.fillRect(0, ground, w, h - ground);
  ctx.fillStyle = C.dark[1];
  ctx.fillRect(0, ground, w, 4);

  const img = rocket(team.id);
  const s = Math.max(2, Math.floor((h * 0.55) / img.height));
  const cx = Math.round(w * 0.4);
  const top = ground - img.height * s - 3 * s;
  // Launch tower: a steel lattice beside the rocket.
  const tx = cx - (img.width * s) / 2 - 7 * s;
  ctx.fillStyle = C.steel[2];
  ctx.fillRect(tx, top + 2 * s, 2 * s, ground - top - 2 * s);
  ctx.fillRect(tx + 4 * s, top + 2 * s, 2 * s, ground - top - 2 * s);
  for (let y = top + 4 * s; y < ground; y += 5 * s) ctx.fillRect(tx, y, 6 * s, s);
  ctx.fillStyle = C.dark[1];
  ctx.fillRect(cx - 9 * s, ground - 3 * s, 18 * s, 3 * s);

  const jiggle = Math.round(Math.sin(time * 55) * kick * s);
  if (fuel > 0.02) flame(ctx, cx + jiggle, ground - 3 * s, 2.5 * s * (0.4 + fuel), time);
  sprite(ctx, img, cx + jiggle, top + (img.height * s) / 2, s);
  for (let i = 0; i < Math.round(fuel * 6); i++) {
    ctx.fillStyle = "rgba(200,200,210,0.35)";
    const r = (3 + ((i * 7) % 5)) * s;
    ctx.fillRect(Math.round(cx + (i % 2 ? 1 : -1) * (6 + i * 3) * s - r / 2), ground - r, r, r);
  }

  // Fuel gauge: twelve segments up the right side.
  const gx = w - 58;
  const gy = 40;
  const gh = ground - 70;
  ctx.fillStyle = C.ink;
  ctx.fillRect(gx - 4, gy - 4, 40, gh + 8);
  for (let i = 0; i < 12; i++) {
    const on = fuel * 12 > i;
    ctx.fillStyle = on ? (fuel >= 1 ? C.green[1] : i > 8 ? C.amber[1] : C.amber[0]) : "#22242e";
    ctx.fillRect(gx, gy + gh - ((i + 1) * gh) / 12 + 2, 32, gh / 12 - 4);
  }
  label(ctx, "FUEL", gx + 16, gy - 18, 2);
  label(ctx, String(Math.round(team.fuel)), gx + 16, gy + gh + 22, 3);
}

/** The lane: y = 0 at the top, 1 at the ship. Shared with the aim pad in play.js. */
export const laneHeight = (h) => h - 64;

export function drawLane(ctx, w, h, { team, color, aim, others, since, time }) {
  stars(ctx, w, h, time * 0.05);
  const lh = laneHeight(h);
  for (const a of team.asteroids) {
    const y = Math.min(1, a.y + since / 4); // asteroids fall one lane in 4 s (game.js)
    sprite(ctx, asteroid(Number(a.id.slice(1)) % 3), a.x * w, y * lh, 2);
  }
  sprite(ctx, rocket(team.id), w / 2, lh + 20, 2);
  for (const o of others) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(o.x * w) - 4, Math.round(o.y * lh) - 1, 8, 2);
    ctx.fillRect(Math.round(o.x * w) - 1, Math.round(o.y * lh) - 4, 2, 8);
  }
  // Your crosshair, sized to the server's hit radius (0.09 lane units).
  const x = Math.round(aim.x * w);
  const y = Math.round(aim.y * lh);
  const rx = Math.round(0.09 * w);
  const ry = Math.round(0.09 * lh);
  ctx.strokeStyle = SELF;
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = SELF;
  for (const [dx, dy, bw, bh] of [[-rx - 8, -2, 14, 4], [rx - 6, -2, 14, 4], [-2, -ry - 8, 4, 14], [-2, ry - 6, 4, 14]]) ctx.fillRect(x + dx, y + dy, bw, bh);
  ctx.fillRect(x - 2, y - 2, 4, 4);
  flightHud(ctx, w, team);
}

function flightHud(ctx, w, team) {
  const half = (w - 36) / 2;
  bar(ctx, 12, 10, half, 18, team.hull / 100, team.hull > 50 ? C.green[0] : C.red[0], "HULL");
  bar(ctx, 24 + half, 10, half, 18, team.distance / 100, C.blue[0], "PLANET");
}

/** Voyage: the team's points (the score is all the voyage gives). */
function voyageHud(ctx, w, team) {
  ctx.fillStyle = C.ink;
  ctx.fillRect(8, 6, w - 16, 34);
  label(ctx, `${team.voyage.points} POINTS`, w / 2, 23, 3, "#ffd57d");
}

/** Ship art through one adapter: the pixel art in /ship/art/renderer.js if it loads, else the blueprint. */
export async function loadShipArt(map) {
  try {
    const { createShipArt } = await import("/ship/art/renderer.js");
    return createShipArt(map);
  } catch (e) {
    console.warn("ship art not available, using the blueprint", e);
    return blueprintArt(map);
  }
}

export function blueprintArt(map) {
  return {
    draw(ctx, { players, alarm, time }) {
      drawBackground(ctx, { left: -600, top: -600, width: map.size.width + 1200, height: map.size.height + 1200 });
      drawShip(ctx, map);
      ctx.fillStyle = `rgba(230,50,40,${0.3 + 0.2 * Math.sin(time * 8)})`;
      for (const r of map.rooms.filter((r) => alarm.has(r.id))) {
        ctx.beginPath();
        r.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.fill();
      }
      for (const p of [...players].sort((a, b) => a.y - b.y)) drawPlayer(ctx, p, map.playerRadius * 1.4);
    },
  };
}

/** Camera that follows `pos`, `units` world units across the short side. Returns the screen scale. */
function follow(ctx, w, h, dpr, pos, units) {
  const k = (dpr * Math.min(w, h)) / units;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#090a11";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(k, 0, 0, k, Math.round(ctx.canvas.width / 2 - pos.x * k), Math.round(ctx.canvas.height / 2 - pos.y * k));
  return k;
}

function arrowTo(ctx, from, to, color, time) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  const pulse = 3 + 2 * Math.sin(time * 8);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(to.x - 12 - pulse, to.y - 12 - pulse, 24 + pulse * 2, 24 + pulse * 2);
  if (d < 40) return;
  const a = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.save();
  ctx.translate(from.x + Math.cos(a) * (26 + pulse), from.y + Math.sin(a) * (26 + pulse));
  ctx.rotate(a);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-6, -8);
  ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

export function drawShipView(ctx, w, h, dpr, { art, pos, crew, team, target, time }) {
  const k = follow(ctx, w, h, dpr, pos, 220);
  art.draw(ctx, { scale: k, time, players: crew, alarm: new Set(team.faults ?? []), names: true });
  if (target) arrowTo(ctx, pos, target, "#e8483a", time);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (team.voyage) voyageHud(ctx, w, team);
  else flightHud(ctx, w, team);
}

/** Same triangle wave as barPosition in game.js. */
export function barPosition(t, period = 1.6) {
  const p = (((t % period) + period) % period) / period;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}

export function drawLanding(ctx, w, h, { team, since, touchdown, time }) {
  stars(ctx, w, h);
  // The planet below, with the three sites.
  const r = w * 1.1;
  ctx.fillStyle = "#a8775a";
  ctx.beginPath();
  ctx.arc(w / 2, h + r * 0.55, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#c98e5a";
  ctx.beginPath();
  ctx.arc(w / 2, h + r * 0.6, r, 0, Math.PI * 2);
  ctx.fill();
  if (team.landing === "vote") {
    label(ctx, "PICK A SITE", w / 2, 40, 3);
    label(ctx, String(Math.max(0, Math.ceil(10 - team.stageTime - since))), w / 2, h * 0.42, 8, "#ffe14d");
  } else if (team.landing === "brake") {
    const t = team.stageTime - team.landingAt + since;
    const pos = barPosition(t);
    const centre = team.shifted ? 0.18 : 0.5; // a mole's false reading draws the zone in the wrong place
    const x0 = 20;
    const bw = w - 40;
    const y = Math.round(h * 0.38);
    ctx.fillStyle = C.ink;
    ctx.fillRect(x0 - 4, y - 4, bw + 8, 64);
    ctx.fillStyle = "#3a1b1b";
    ctx.fillRect(x0, y, bw, 56);
    ctx.fillStyle = C.green[0];
    ctx.fillRect(Math.round(x0 + (centre - 0.225) * bw), y, Math.round(0.45 * bw), 56); // soft landing: 0.55 accuracy
    ctx.fillStyle = C.green[1];
    ctx.fillRect(Math.round(x0 + (centre - 0.05) * bw), y, Math.round(0.1 * bw), 56);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(Math.round(x0 + pos * bw) - 4, y - 14, 8, 84);
    ctx.fillStyle = C.ink;
    ctx.fillRect(Math.round(x0 + pos * bw) - 1, y - 14, 2, 84);
    label(ctx, "BRAKE IN THE GREEN", w / 2, y - 40, 2);
    sprite(ctx, lander(), w / 2, y + 120 + Math.sin(time * 3) * 4, 3);
  } else {
    sprite(ctx, lander(), w / 2, h * 0.72, 3);
    label(ctx, touchdown?.soft === false ? "HARD LANDING" : "TOUCHDOWN", w / 2, h * 0.3, 4, touchdown?.soft === false ? C.red[1] : C.green[1]);
    if (touchdown?.soft === false) label(ctx, "DIGGING OUT", w / 2, h * 0.3 + 44, 2);
  }
}

const GROUND = { ice: ["#cfe3ea", "#a9c6d1"], plain: ["#c98e5a", "#a8734a"], ridge: ["#a8775a", "#86593f"] };
const ROCKS = (() => {
  const r = random(11);
  return Array.from({ length: 320 }, () => ({ x: r() * 960, y: r() * 1680, s: 2 + Math.floor(r() * 4) }));
})();

export function drawBase(ctx, w, h, dpr, { team, pos, crew, target, time, meId }) {
  follow(ctx, w, h, dpr, pos, 300);
  const [ground, shade] = GROUND[team.site] ?? GROUND.plain;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, 960, 1680);
  ctx.fillStyle = shade;
  for (const r of ROCKS) ctx.fillRect(Math.round(r.x), Math.round(r.y), r.s * 2, r.s);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 960, 1680);

  for (const p of team.plots) {
    ctx.fillStyle = "rgba(21,20,27,0.18)";
    ctx.fillRect(p.x - 24, p.y - 24, 48, 48);
    ctx.fillStyle = C.door[0];
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.fillRect(p.x + sx * 24 - (sx > 0 ? 8 : 0), p.y + sy * 24 - 1, 8, 3);
      ctx.fillRect(p.x + sx * 24 - 1, p.y + sy * 24 - (sy > 0 ? 8 : 0), 3, 8);
    }
  }
  sprite(ctx, lander(), LANDER.x, LANDER.y, 3);
  for (const m of team.modules) {
    if (m.carrier) continue;
    sprite(ctx, module(m.kind), m.x, m.y, 2);
  }
  if (target) arrowTo(ctx, pos, target, SELF, time);
  for (const p of [...crew].sort((a, b) => a.y - b.y)) {
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(p.x - 7, p.y + 6, 14, 4);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 6, p.y - 6, 12, 12);
    ctx.fillStyle = darken(p.color, 0.7);
    ctx.fillRect(p.x - 6, p.y + 3, 12, 3);
    drawHead(ctx, p.face, p.x, p.y - 13, 8);
    if (p.self) {
      ctx.strokeStyle = SELF;
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x - 8, p.y - 8, 16, 16);
    }
    const carried = team.modules.find((m) => m.carrier === p.id || (p.self && m.carrier === meId));
    if (carried) sprite(ctx, module(carried.kind), p.x, p.y - 34, 1.5);
    label(ctx, p.name, p.x, p.y - 30 - (carried ? 22 : 0), 1, p.self ? SELF : "#ffffff");
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const placed = team.modules.filter((m) => m.placed).length;
  bar(ctx, 12, 10, w - 24, 18, placed / team.need, C.green[0], `MODULES ${placed} OF ${team.need}`);
}

export function drawDone(ctx, w, h, { team, time }) {
  stars(ctx, w, h);
  const flag = TEAM[team.id][0];
  ctx.fillStyle = C.steel[1];
  ctx.fillRect(w / 2 - 3, h * 0.25, 6, h * 0.45);
  ctx.fillStyle = flag;
  for (let i = 0; i < 12; i++) ctx.fillRect(w / 2 + 3 + i * 8, h * 0.25 + Math.round(Math.sin(time * 5 - i * 0.6) * 4), 8, 56);
  label(ctx, "BASE BUILT", w / 2, h * 0.82, 4, C.green[1]);
}

/** Lobby: your head spinning, then everyone who has joined. */
export function drawLobby(ctx, w, h, { me, players, time }) {
  ctx.clearRect(0, 0, w, h);
  drawHead(ctx, faceOf(me), w / 2, h * 0.32, Math.min(w, h) * 0.24, time * 1.5);
  label(ctx, me.name, w / 2, h * 0.62, 3, SELF);
  const others = players.filter((p) => p.id !== me.id);
  const size = 30;
  const perRow = Math.floor(w / (size + 6));
  others.slice(0, perRow * 2).forEach((p, i) => {
    drawHead(ctx, faceOf(p), (i % perRow) * (size + 6) + size / 2 + 4, h * 0.74 + Math.floor(i / perRow) * (size + 6), size / 2);
  });
}
