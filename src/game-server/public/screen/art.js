// Shared drawing for the big screen: pixel text, characters with faces, and the sprites
// of every scene. Built on Tal's ship-design kit, so all scenes share one palette.

import { C, Pix, random, textWidth, writeText } from "/ship/art/pixels.js";
import { BIG, BIG_FEET, FEET, big, walker } from "/suit/art/sprites.js";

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
 * Tal's astronaut at walking size, feet at (x, y), `scale` screen pixels per art pixel. `team` (or null) lights the antenna.
 * The selfie shows once it has loaded.
 */
export function drawAstronaut(ctx, player, x, y, scale, time = 0, { team = player.team ?? null, moving = false, left = false, shadow = true } = {}) {
  ctx.imageSmoothingEnabled = false;
  const art = walker(player, avatarImage(player.avatar), time, { team, moving, left, shadow });
  ctx.drawImage(art, Math.round(x - FEET.x * scale), Math.round(y - FEET.y * scale), art.width * scale, art.height * scale);
}

/**
 * A crew member: Tal's astronaut, about 18 x `size` px tall with the feet at (x, y), as the old character was.
 * Large figures use the portrait, small ones the walking sprite. `team` (or null before the draw) is the antenna colour.
 */
export function drawCharacter(ctx, player, x, y, size, team, time, { moving = false, name = false } = {}) {
  if (size > 3.4) {
    const k = (size * 18) / 70; // the portrait is about 70 art pixels from antenna to soles
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(big(player, avatarImage(player.avatar), { team }), Math.round(x - BIG_FEET.x * k), Math.round(y - BIG_FEET.y * k), BIG.width * k, BIG.height * k);
  } else drawAstronaut(ctx, player, x, y, size * 0.6, time, { team, moving });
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
