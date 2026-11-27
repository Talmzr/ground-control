// Shared drawing for the big screen: pixel text, characters with faces, and the sprites
// of every scene. Built on Tal's ship-design kit, so all scenes share one palette.

import { C, Pix, random, textWidth, writeText } from "/ship/art/pixels.js";
import { drawCrew } from "/ship/art/crew.js";

export { C, Pix, random };

export const TEAM = {
  red: { name: "RED", color: C.red[0], light: C.red[1], dark: C.red[2] },
  blue: { name: "BLUE", color: C.blue[0], light: C.blue[1], dark: C.blue[2] },
  green: { name: "GREEN", color: C.green[0], light: C.green[1], dark: C.green[2] },
};
export const NEUTRAL = "#9aa0aa";

const cache = new Map();
export function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

/** A Pix painted by `paint`, as a canvas, made once. */
export const sprite = (key, w, h, paint) =>
  cached(key, () => {
    const p = new Pix(w, h);
    paint(p);
    return p.canvas();
  });

/** Draw a sprite with its pixels kept square, centred on (x, y) unless told otherwise. */
export function blit(ctx, canvas, x, y, scale = 1, ax = 0.5, ay = 0.5) {
  const w = canvas.width * scale;
  const h = canvas.height * scale;
  ctx.drawImage(canvas, Math.round(x - w * ax), Math.round(y - h * ay), Math.round(w), Math.round(h));
}

// ---------- Text ----------

// Characters the kit's font lacks.
const EXTRA = Object.fromEntries(Object.entries({
  ":": ".|.|#|.|#|.|.", ".": ".|.|.|.|.|.|#", ",": ".|.|.|.|.|#|#", "'": "#|#|.|.|.|.|.",
  "/": "..#|..#|.#.|.#.|.#.|#..|#..", "?": ".##.|#..#|...#|..#.|.#..|....|.#..",
  "+": "...|...|.#.|###|.#.|...|...", ">": "#...|.#..|..#.|...#|..#.|.#..|#...",
  "(": ".#|#.|#.|#.|#.|#.|.#", ")": "#.|.#|.#|.#|.#|.#|#.", "%": "##..#|##.#.|..#..|.#...|#.##.|..##.|.....",
  "=": "...|...|###|...|###|...|...", "#": ".#.#.|#####|.#.#.|.#.#.|#####|.#.#.|.....",
}).map(([k, v]) => [k, v.split("|")]));
const PIXEL_TEXT = /^[A-Z0-9 !\-:.,'/?+>()%=#]*$/;
const charWidth = (ch) => (EXTRA[ch] ? EXTRA[ch][0].length : textWidth(ch));

function textCanvas(text, color, outline) {
  return cached(`t|${text}|${color}|${outline}`, () => {
    const chars = [...text];
    const w = chars.reduce((s, ch) => s + charWidth(ch) + 1, -1);
    const p = new Pix(Math.max(1, w) + 2, 9);
    let x = 1;
    for (const ch of chars) {
      const cw = charWidth(ch);
      if (EXTRA[ch]) p.bitmap(EXTRA[ch], x, 1, { "#": color });
      else writeText(p, ch, x + cw / 2, 4.5, color);
      x += cw + 1;
    }
    if (outline) p.outline(outline);
    return p.canvas();
  });
}

/**
 * Pixel text. `size` is screen pixels per font pixel (letters are 7 high).
 * Names the font cannot show (other alphabets) fall back to a bold monospace font.
 */
export function text(ctx, str, x, y, size = 4, color = "#ffffff", align = "center", outline = C.ink) {
  const t = String(str).toUpperCase();
  const ax = align === "left" ? 0 : align === "right" ? 1 : 0.5;
  if (PIXEL_TEXT.test(t)) return blit(ctx, textCanvas(t, color, outline), x, y, size, ax, 0.5);
  ctx.font = `bold ${Math.round(size * 8)}px monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineWidth = size * 1.5;
  ctx.strokeStyle = outline || "transparent";
  ctx.strokeText(t, x, y);
  ctx.fillStyle = color;
  ctx.fillText(t, x, y);
}

/** A panel in the ship's UI style: light plate, white rim, ink outline. */
export function panel(ctx, x, y, w, h, fill = "#d9d4ca") {
  ctx.fillStyle = C.ink;
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

export function bar(ctx, x, y, w, h, value, color, label) {
  ctx.fillStyle = C.ink;
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = "#2a2c35";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, value))), h);
  ctx.fillStyle = "#ffffff33";
  ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, value))), Math.max(2, h / 4));
  if (label) text(ctx, label, x + 8, y + h / 2, Math.max(2, Math.floor(h / 9)), "#ffffff", "left");
}

// ---------- Faces and characters ----------

let heads = null; // the round selfie heads, once /common/head.js has loaded
import("/common/head.js").then((m) => (heads = m.createHeads())).catch(() => {});

const images = new Map();
function avatarImage(url) {
  if (!url) return null;
  if (!images.has(url)) {
    const img = new Image();
    img.src = url;
    images.set(url, img);
  }
  const img = images.get(url);
  return img.complete && img.naturalWidth ? img : null;
}

const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const SKIN = ["#f0c9a4", "#d9a47a", "#a8714a", "#f5d7bd"];
const HAIR = ["#3a2a22", "#7a4a26", "#d8b25a", "#1d1c22", "#b04a2a"];

/** A pixel face for players without a selfie, varied by id. */
function defaultFace(id) {
  const h = hash(id);
  return sprite(`face-${h % 20}`, 16, 16, (p) => {
    p.disc(8, 8, 8, SKIN[h % 4]);
    p.disc(8, 3, 8, HAIR[(h >> 3) % 5], 4.5);
    p.rect(4, 8, 2, 2, C.ink).rect(10, 8, 2, 2, C.ink);
    p.rect(6, 12, 4, 1, "#8a3b33");
  });
}

/** The round head with the player's face (flat, 2D). `yaw` is no longer used. */
export function drawHead(ctx, player, x, y, r, yaw = 0, ring = C.ink) {
  const image = avatarImage(player.avatar) ?? defaultFace(player.id);
  if (heads) {
    try {
      heads.draw(ctx, { image, x, y, radius: r, yaw });
      return;
    } catch {
      heads = null; // a broken head module: fall back for the rest of the game
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.imageSmoothingEnabled = image instanceof HTMLImageElement;
  if (image instanceof HTMLImageElement) {
    const s = Math.min(image.naturalWidth, image.naturalHeight); // centre square of the photo
    ctx.drawImage(image, (image.naturalWidth - s) / 2, (image.naturalHeight - s) / 2, s, s, x - r, y - r, r * 2, r * 2);
  } else ctx.drawImage(image, x - r, y - r, r * 2, r * 2);
  ctx.restore();
  ctx.imageSmoothingEnabled = false;
  ctx.strokeStyle = ring;
  ctx.lineWidth = Math.max(1.5, r * 0.14);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * A crew member: the kit's pixel body with a big round head. (x, y) = feet,
 * `size` = screen pixels per sprite pixel (the body is 17 x 18).
 */
export function drawCharacter(ctx, player, x, y, size, color, time, { moving = false, yaw = 0, name = false } = {}) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y - 7 * size));
  ctx.scale(size, size);
  drawCrew(ctx, { x: 0, y: 0, color, moving }, time);
  ctx.restore();
  ctx.imageSmoothingEnabled = false;
  const r = 6.2 * size;
  drawHead(ctx, player, x + 0.5 * size, y - 12 * size, r, yaw, C.ink);
  if (player.frozen) {
    ctx.fillStyle = "#9fe6ffaa";
    ctx.fillRect(x - 9 * size, y - 19 * size, 19 * size, 20 * size);
  }
  if (name) text(ctx, player.name, x, y + 4 * size, Math.max(1, Math.round(size / 2)), "#ffffff");
}

// ---------- Sprites ----------

/** The rocket for the launch pad and the race strip, in a team colour. 20 x 46. */
export function rocket(team) {
  const t = TEAM[team];
  const col = t ? t.color : NEUTRAL;
  const lit = t ? t.light : "#cfd3da";
  const dk = t ? t.dark : "#5d626b";
  return sprite(`rocket-${team}`, 24, 48, (p) => {
    p.poly([[12, 1], [17, 10], [7, 10]], col); // nose
    p.rect(7, 10, 10, 28, C.hull).rect(7, 10, 3, 28, C.hullHi).rect(15, 10, 2, 28, C.hullLo);
    p.rect(7, 18, 10, 3, col).rect(7, 30, 10, 3, col);
    p.disc(12, 25, 2.6, C.ink).disc(12, 25, 1.8, C.blue[1]);
    p.poly([[7, 30], [2, 40], [7, 38]], col).poly([[17, 30], [22, 40], [17, 38]], dk);
    p.rect(9, 38, 6, 4, C.engineLo).rect(10, 38, 2, 4, C.engineHi);
    p.rect(11, 1, 1, 6, lit);
    p.outline(C.ink);
  });
}

/** A flame under a nozzle, flickering with `time`. (x, y) = top centre, `s` = pixel size. */
export function flame(ctx, x, y, s, length, time, seed = 0) {
  const tick = Math.floor(time * 16);
  for (const [spread, reach, color] of [[3, 1, "#d2521f"], [2, 0.75, "#f69a2e"], [1, 0.45, "#ffe39a"]]) {
    for (let dx = -spread; dx <= spread; dx++) {
      const j = Math.abs(Math.sin((tick + seed) * 12.9 + dx * 78.2)) % 1;
      const h = Math.round(length * reach * (1 - (Math.abs(dx) / (spread + 1)) ** 2) * (0.7 + 0.5 * j));
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x + dx * s - s / 2), Math.round(y), s, h * s);
    }
  }
}

export function asteroid(kind) {
  const r = [5, 7, 9][kind];
  return sprite(`rock-${kind}`, r * 2 + 4, r * 2 + 4, (p) => {
    const rand = random(kind * 7 + 3);
    const c = r + 2;
    p.disc(c, c, r, "#6b5d52");
    p.disc(c - 1, c - 1, r - 1.5, "#8d7d6c");
    p.disc(c - r * 0.35, c - r * 0.4, r * 0.35, "#ab9a86");
    for (let i = 0; i < 3; i++) p.disc(c + (rand() - 0.5) * r, c + (rand() - 0.5) * r, 1.4, "#5a4e45");
    p.outline(C.ink);
  });
}

const MODULE_ART = {
  habitat: (p) => { p.disc(12, 12, 10, C.white[2]); p.disc(11, 11, 8.5, C.white[0]); p.disc(9, 8, 3, C.white[1]); p.rect(9, 18, 6, 4, C.door[0]); },
  solar: (p) => { p.rect(2, 4, 20, 16, C.dark[2]); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) p.rect(3 + i * 5, 5 + j * 5, 4, 4, C.blue[2]).rect(3 + i * 5, 5 + j * 5, 4, 1, C.blue[0]); },
  greenhouse: (p) => { p.rect(3, 6, 18, 14, C.teal[1]); p.rect(3, 6, 18, 14, "#ffffff40"); for (let i = 0; i < 4; i++) p.disc(6 + i * 4, 15, 2, C.green[i % 2]); p.rect(3, 6, 18, 2, C.metal[1]); },
  antenna: (p) => { p.rect(10, 8, 4, 14, C.steel[0]); p.disc(12, 7, 7, C.metal[2], 3.5); p.disc(12, 6, 6, C.metal[1], 2.5); p.rect(11, 1, 2, 5, C.steel[2]); p.rect(11, 0, 2, 2, C.red[1]); },
  garage: (p) => { p.rect(2, 6, 20, 16, C.metal[0]); p.rect(2, 6, 20, 3, C.metal[1]); p.rect(5, 12, 14, 10, C.amber[2]); for (let y = 13; y < 22; y += 2) p.rect(5, y, 14, 1, C.amber[0]); },
};
export const module = (kind) => sprite(`mod-${kind}`, 24, 24, (p) => { (MODULE_ART[kind] ?? MODULE_ART.habitat)(p); p.outline(C.ink); });

export function lander(team) {
  const t = TEAM[team] ?? { color: NEUTRAL, dark: "#5d626b" };
  return sprite(`lander-${team}`, 30, 26, (p) => {
    p.line(6, 16, 2, 24, C.steel[2], 2).line(24, 16, 28, 24, C.steel[2], 2);
    p.rect(0, 23, 5, 2, C.steel[0]).rect(25, 23, 5, 2, C.steel[0]);
    p.disc(15, 11, 10, C.hull, 9);
    p.disc(14, 9, 8, C.hullHi, 6);
    p.rect(5, 12, 20, 3, t.color);
    p.disc(15, 7, 3, C.ink).disc(15, 7, 2, C.blue[1]);
    p.rect(12, 19, 6, 3, C.engineLo);
    p.outline(C.ink);
  });
}

export function flag(team) {
  const t = TEAM[team];
  return sprite(`flag-${team}`, 18, 26, (p) => {
    p.rect(2, 2, 2, 24, C.steel[1]);
    p.rect(4, 2, 12, 8, t.color).rect(4, 2, 12, 2, t.light).rect(8, 4, 4, 4, "#ffffff");
    p.outline(C.ink);
  });
}

/** Planet ground seen from above, painted at one quarter of the lane's resolution. */
export function ground(site, w, h) {
  const tint = { ice: ["#b9c9d6", "#d6e3ec", "#90a3b4"], plain: ["#b88f6a", "#cfa680", "#94704f"], ridge: ["#9b6f5c", "#b58671", "#6d4b3e"] }[site] ?? ["#a77e66", "#c19a7e", "#7c5a48"];
  return sprite(`ground-${site}-${w}x${h}`, w, h, (p) => {
    const rand = random(site?.length ?? 4);
    p.rect(0, 0, w, h, tint[0]);
    for (let i = 0; i < w * h * 0.04; i++) p.rect(Math.floor(rand() * w), Math.floor(rand() * h), 1, 1, rand() < 0.5 ? tint[1] : tint[2]);
    for (let i = 0; i < 9; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 2 + rand() * 5;
      p.disc(x, y, r, tint[2]).disc(x + 0.6, y + 0.6, r - 1, tint[0]);
    }
    if (site === "ridge") for (let i = 0; i < 14; i++) p.disc(rand() * w, rand() * h, 1.5 + rand() * 2, tint[2]);
  });
}

/** A field of stars, `w` x `h` art pixels, for scrolling backdrops. */
export function stars(w, h, seed = 3, density = 0.012) {
  return sprite(`stars-${w}x${h}-${seed}-${density}`, w, h, (p) => {
    const rand = random(seed);
    p.rect(0, 0, w, h, "#090a11");
    for (let i = 0; i < w * h * density; i++) {
      const k = rand() ** 2.4;
      p.rect(Math.floor(rand() * w), Math.floor(rand() * h), 1, 1, k > 0.6 ? "#eef0ff" : k > 0.25 ? "#a9b0cc" : "#3d4158");
    }
  });
}
