// Canvas drawing for the phone: pixel text, sprites, faces and one view per stage.
// Stage views draw in CSS pixels (the caller sets the device-pixel transform); world views take `dpr`.
import { C, Pix, random, textWidth, writeText } from "/ship/art/pixels.js";
import { drawBackground, drawPlayer, drawShip } from "/ship/ship-render.js";
import { A, CARD_LANDER_Y, PAD_TOP } from "/screen/stage-art.js";
import { at as marsAt, drawMap } from "/mars-drafts/art/map.js";
import { sceneOf } from "/mars/scene.js"; // Tal's stage designs (public/stage-drafts), as on the big screen
import { BIG, BIG_FEET, FEET, big, walker } from "/suit/art/sprites.js";
export { SUITS, SUIT_NAMES } from "/suit/art/suits.js";

export const TEAM = { red: C.red, blue: C.blue, green: C.green };
const SELF = "#ffe14d";

const cache = new Map();
const cached = (key, make) => (cache.has(key) ? cache.get(key) : cache.set(key, make()).get(key));

// ---------- pixel text ----------

/** The art's pixel font, outlined in ink, at 1 pixel per art pixel. Unknown characters become spaces. */
// The ship font (ship/art/pixels.js) has no "+" or ":"; these two are drawn here, so "+5" and "1:04" show on the
// phone (without them a "+" came out as a space). The "+" is 5 x 5: a 3 x 3 one turned into a blob in the outline.
const EXTRA = { "+": ".....|..#..|..#..|#####|..#..|..#..|.....".split("|"), ":": ".|.|#|.|#|.|.".split("|") };
// One more pixel after a "+": with the black outline, one pixel of space let it run into the digit.
const charWidth = (ch) => (EXTRA[ch] ? EXTRA[ch][0].length : textWidth(ch)) + (ch === "+" ? 1 : 0);
const pxWidth = (text) => [...text].reduce((sum, ch) => sum + charWidth(ch) + 1, 0) - 1;

export function pxCanvas(text, color = "#ffffff", outline = C.ink) {
  const clean = String(text).toUpperCase().replace(/[^A-Z0-9 !+:-]/g, " ");
  return cached(`t|${clean}|${color}|${outline}`, () => {
    const pix = new Pix(pxWidth(clean) + 4, 11);
    let x = 2;
    for (const ch of clean) {
      const w = charWidth(ch);
      if (EXTRA[ch]) pix.bitmap(EXTRA[ch], x, 2, { "#": color }, 1);
      else writeText(pix, ch, x + w / 2, 5.5, color);
      x += w + 1;
    }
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
  el.className = "pxt"; // style.css shrinks it to fit a narrow phone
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

/** A DOM canvas with the player's large astronaut (Tal's portrait), for the result card. */
export function portraitElement(player, scale = 2) {
  const el = document.createElement("canvas");
  el.width = BIG.width;
  el.height = BIG.height;
  el.style.width = `${BIG.width * scale}px`;
  el.style.height = `${BIG.height * scale}px`;
  const paint = () => el.getContext("2d").drawImage(big(player, faceOf(player)), 0, 0);
  paint();
  if (player?.avatar && !faceOf(player)) images.get(player.avatar).addEventListener("load", () => {
    el.getContext("2d").clearRect(0, 0, el.width, el.height);
    paint();
  }, { once: true });
  return el;
}

// ---------- sprites ----------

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

// ---------- stage views ----------

export function drawLaunch(ctx, w, h, { team, time, kick }) {
  const fuel = team.fuel / 100;
  // The launch pad at dusk from the stage design, covering the screen, bottom-aligned.
  const bg = A.backdrop("launch");
  const k = Math.max(w / bg.width, h / bg.height);
  const ox = Math.round((w - bg.width * k) / 2);
  const oy = Math.round(h - bg.height * k);
  ctx.fillStyle = "#090a11";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bg, ox, oy, bg.width * k, bg.height * k);
  const at = (x, y) => ({ x: ox + x * k, y: oy + y * k });

  // Venting vapour grows with the fuel; the team's rocket shivers with every shake.
  [[10, 74, 386, 4], [13, 96, 392, 9], [9, 196, 392, 6], [7, 214, 388, 2]].forEach(([r, x, y, seed], i) => {
    if (fuel < 0.15) return;
    const puff = A.puff(r, seed);
    const c = at(x + r, y + r - Math.sin(time * 2 + i) * 2);
    ctx.globalAlpha = Math.min(1, (fuel - 0.15) * 2) * (0.7 + 0.3 * Math.sin(time * 3 + i));
    ctx.drawImage(puff, Math.round(c.x - (puff.width * k) / 2), Math.round(c.y - (puff.height * k) / 2), puff.width * k, puff.height * k);
  });
  ctx.globalAlpha = 1;
  const ship = A.rocket(team.id);
  const jiggle = Math.round(Math.sin(time * 55) * kick * k * 2);
  const top = at(160 - ship.width / 2, PAD_TOP - ship.height);
  ctx.drawImage(ship, Math.round(top.x) + jiggle, Math.round(top.y), ship.width * k, ship.height * k);

  const ground = h - 24;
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
/** Voyage: the team's points (the score is all the voyage gives). */
function voyageHud(ctx, w, team) {
  ctx.fillStyle = C.ink;
  ctx.fillRect(8, 6, w - 16, 34);
  const v = team.voyage;
  const tasks = `TASKS ${v.done ?? 0}/${v.tasks ?? 13}`;
  label(ctx, `${v.points} POINTS · ${tasks}`, w / 2, 23, 2, "#ffd57d");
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
  const k = follow(ctx, w, h, dpr, pos, 320); // Yasen, 28 Nov: 220 felt too zoomed in on a real phone
  const stations = team.voyage?.stations ?? {};
  art.draw(ctx, { scale: k, time, players: crew, alarm: new Set(Object.keys(stations).filter((r) => stations[r].broken)), names: true });
  if (target) arrowTo(ctx, pos, target, "#e8483a", time);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (team.voyage) voyageHud(ctx, w, team);
}

/** Same triangle wave as barPosition in game.js. */
export function barPosition(t, period = 1.6) {
  const p = (((t % period) + period) % period) / period;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}

/** Mars base: Tal's Mars map (public/mars-drafts) following the player, with the arrow. */
export function drawMars(ctx, w, h, dpr, { team, players, pos, meId, time, arrow }) {
  const scene = sceneOf(team, players, { selfId: meId, time, pos: { [meId]: pos } });
  const s = marsAt(pos.x, pos.y);
  const k = (dpr * Math.min(w, h)) / 250; // world units across the short side (was 170: too zoomed in on a real phone)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#090a11";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(k, 0, 0, k, Math.round(ctx.canvas.width / 2 - s.x * k), Math.round(ctx.canvas.height / 2 - s.y * k));
  drawMap(ctx, scene, { arrow });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // the points are in the top bar now (play.js marsBar), as in the phone design
}

/** A DOM canvas with a site card from the stage design (the phone's vote buttons). */
export function siteCard(site, team) {
  const src = A.siteCard(site, team);
  const el = document.createElement("canvas");
  el.width = src.width;
  el.height = src.height;
  el.getContext("2d").drawImage(src, 0, 0);
  el.setAttribute("aria-hidden", "true");
  return el;
}

export function drawLanding(ctx, w, h, { team, since, touchdown, time }) {
  // The planet from low orbit with its three marked sites, from the stage design (as on the big screen).
  const bg = A.backdrop("landing");
  const k = Math.max(w / bg.width, h / bg.height);
  ctx.fillStyle = "#090a11";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bg, Math.round((w - bg.width * k) / 2), Math.round(h - bg.height * k), bg.width * k, bg.height * k);
  const art = (img, x, y, scale) => ctx.drawImage(img, Math.round(x - (img.width * scale) / 2), Math.round(y - img.height * scale), img.width * scale, img.height * scale);
  const s = Math.max(1, Math.floor(Math.min(w / 160, h / 240))); // whole pixels for the lander
  if (team.landing === "touchdown") {
    // The chosen site, big, with the team's lander upright or tipped over.
    const card = A.card(team.site ?? "plain");
    const cs = Math.max(1, Math.floor((w - 24) / card.width));
    const cx = Math.round((w - card.width * cs) / 2);
    const cy = Math.round(h * 0.32);
    ctx.drawImage(card, cx, cy, card.width * cs, card.height * cs);
    const lx = cx + 66 * cs;
    const ly = cy + (CARD_LANDER_Y[team.site ?? "plain"] + 28) * cs;
    if (touchdown?.soft === false) art(A.hardLanding(team.id), lx, ly + 6, cs / 2);
    else art(A.lander(team.id), lx, ly, cs / 2);
    label(ctx, touchdown?.soft === false ? "HARD LANDING" : "TOUCHDOWN", w / 2, h * 0.18, 4, touchdown?.soft === false ? C.red[1] : C.green[1]);
    if (touchdown?.soft === false) label(ctx, "DIGGING OUT", w / 2, h * 0.18 + 44, 2);
    return;
  }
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
    // The team's lander coming down under its parachute.
    const ly = y + 90 + 56 * s + Math.sin(time * 3) * 4;
    art(A.chute(team.id), w / 2, ly - 52 * s, s);
    art(A.lander(team.id), w / 2, ly, s);
  }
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

/** Lobby: your astronaut large (its suit changes with the colour buttons), then everyone who has joined, small. */
export function drawLobby(ctx, w, h, { me, players, time }) {
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  const k = Math.max(1, Math.floor(Math.min((w * 0.6) / BIG.width, (h * 0.5) / BIG.height))); // whole pixels
  const feet = Math.round(h * 0.56);
  ctx.drawImage(big(me, faceOf(me)), Math.round(w / 2 - BIG_FEET.x * k), feet - BIG_FEET.y * k, BIG.width * k, BIG.height * k);
  label(ctx, me.name, w / 2, feet + 16, 3, SELF);
  const others = players.filter((p) => p.id !== me.id);
  const step = 32;
  const perRow = Math.floor((w - 8) / step);
  others.slice(0, perRow * 2).forEach((p, i) => {
    const x = (i % perRow) * step + step / 2 + 4;
    const y = Math.round(h * 0.78) + Math.floor(i / perRow) * 36;
    ctx.drawImage(walker(p, faceOf(p), time + i * 0.37), Math.round(x - FEET.x), y - FEET.y);
  });
}
