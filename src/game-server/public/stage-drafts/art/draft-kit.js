// Drawing helpers for the stage art drafts, built on the ship design's pixel kit.

import { C, Pix, random, rgba, textWidth, writeText } from "../../ship/art/pixels.js";

export { C, Pix, random, rgba, textWidth, writeText };

export const LANE = { w: 320, h: 485 }; // half of a big-screen lane (640 x 970)
export const TEAMS = ["red", "blue", "green"];

/** A piece of art on its own layer, outlined like the ship's furniture. */
export function sprite(w, h, draw, { outline = C.ink } = {}) {
  const p = new Pix(w, h);
  draw(p);
  if (outline) p.outline(outline);
  return p;
}

/** Copy a sprite onto a picture with its top-left corner at (x, y). */
export function stamp(target, art, x, y, { flip = false } = {}) {
  x = Math.round(x);
  y = Math.round(y);
  for (let j = 0; j < art.height; j++) {
    for (let i = 0; i < art.width; i++) {
      const v = art.data[j * art.width + i];
      if (v) target.set(x + (flip ? art.width - 1 - i : i), y + j, v);
    }
  }
}

/** The same shape in one flat translucent colour, for drop shadows. */
export function shadow(target, art, x, y, color = "#00000055") {
  const c = rgba(color);
  for (let j = 0; j < art.height; j++) {
    for (let i = 0; i < art.width; i++) {
      if (art.data[j * art.width + i] >>> 24 > 200) target.set(Math.round(x) + i, Math.round(y) + j, c);
    }
  }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** Ordered-dither threshold for a pixel, from 0 to 1. */
export const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

/** Narrow the dithered zone, so colours form clean bands with a speckled seam. */
const crisp = (f) => Math.min(1, Math.max(0, (f - 0.5) * 2.4 + 0.5));

/** A vertical gradient through `stops` [[0..1, colour]], dithered between neighbours. */
export function gradient(p, x, y, w, h, stops) {
  for (let j = 0; j < h; j++) {
    const t = j / Math.max(1, h - 1);
    let k = 0;
    while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [t0, a] = stops[k];
    const [t1, b] = stops[k + 1];
    const f = crisp((t - t0) / (t1 - t0));
    for (let i = 0; i < w; i++) p.set(x + i, y + j, rgba(f > dither(x + i, y + j) ? b : a));
  }
}

/** Smooth repeatable noise from 0 to 1. */
export function noise(seed) {
  const rand = random(seed);
  const size = 64;
  const grid = Float32Array.from({ length: size * size }, rand);
  const at = (x, y) => grid[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  const smooth = (t) => t * t * (3 - 2 * t);
  const value = (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx;
    const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx;
    return top + (bottom - top) * fy;
  };
  return (x, y) => value(x, y) * 0.57 + value(x * 2.1, y * 2.1) * 0.29 + value(x * 4.3, y * 4.3) * 0.14;
}

/** Pick a tone for a light level from 0 to 1, dithering between neighbouring tones. */
export function tone(tones, level, x, y) {
  const at = Math.min(tones.length - 1, Math.max(0, level * (tones.length - 1)));
  const low = Math.floor(at);
  return rgba(tones[crisp(at - low) > dither(x, y) ? Math.min(tones.length - 1, low + 1) : low]);
}

/** Deep space with soft clouds, as behind the ship. */
export function space(p, x, y, w, h, { seed = 11, cloud = ["#171335", "#241a47", "#0f2b36", "#123a42"], strength = 1 } = {}) {
  const a = noise(seed);
  const b = noise(seed + 18);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = (a(i / 90, j / 90) - 0.5) * 5 * strength;
      const v = (b(i / 70, j / 70) - 0.56) * 5 * strength;
      let colour = "#090a11";
      if (u > dither(i, j)) colour = u - 0.8 > dither(i, j) ? cloud[1] : cloud[0];
      if (v > dither(i + 2, j + 1)) colour = v - 0.8 > dither(i, j) ? cloud[3] : cloud[2];
      p.set(x + i, y + j, rgba(colour));
    }
  }
}

export function stars(p, x, y, w, h, count, seed = 5, fade = () => 1) {
  const rand = random(seed);
  const shades = ["#3d4158", "#6a7090", "#a9b0cc", "#eef0ff"];
  for (let n = 0; n < count; n++) {
    const sx = x + Math.floor(rand() * w);
    const sy = y + Math.floor(rand() * h);
    const k = Math.floor(rand() ** 2.4 * 4);
    if (rand() < fade(sx, sy)) p.rect(sx, sy, 1, 1, shades[k]);
  }
  for (let n = 0; n < count / 70; n++) {
    const sx = x + 2 + Math.floor(rand() * (w - 4));
    const sy = y + 2 + Math.floor(rand() * (h - 4));
    if (rand() >= fade(sx, sy)) continue;
    const warm = rand() < 0.3 ? "#ffd9a8" : "#dfe8ff";
    p.rect(sx - 2, sy, 5, 1, `${warm}77`).rect(sx, sy - 2, 1, 5, `${warm}77`).rect(sx, sy, 1, 1, warm);
  }
}

/** Fill a polygon as a rounded body lit from the left: `tones` is [base, light, shade]. */
export function rounded(p, points, [base, light, shade]) {
  const mask = new Pix(p.width, p.height).poly(points, C.ink);
  for (let y = 0; y < mask.height; y++) {
    let first = -1;
    let last = -1;
    for (let x = 0; x < mask.width; x++) {
      if (!mask.data[y * mask.width + x]) continue;
      if (first < 0) first = x;
      last = x;
    }
    for (let x = first; x >= 0 && x <= last; x++) {
      if (!mask.data[y * mask.width + x]) continue;
      const u = (x - first + 0.5) / (last - first + 1);
      let colour = base;
      if (u > 0.1 + dither(x, y) * 0.08 && u < 0.34 + dither(x, y) * 0.08) colour = light;
      if (u > 0.68 + dither(x, y) * 0.1) colour = shade;
      p.set(x, y, rgba(colour));
    }
  }
}

/** Paint a stripe across a rounded body spanning x0 to x1, shaded like the body. */
export function band(p, points, x0, x1, [base, light, shade]) {
  const mask = new Pix(p.width, p.height).poly(points, C.ink);
  const on = (x, y) => y >= 0 && y < mask.height && mask.data[y * mask.width + x] !== 0;
  for (let y = 0; y < mask.height; y++) {
    for (let x = 0; x < mask.width; x++) {
      if (!on(x, y)) continue;
      const u = (x - x0 + 0.5) / (x1 - x0);
      let colour = u > 0.1 && u < 0.34 ? light : u > 0.7 ? shade : base;
      if (!on(x, y - 2)) colour = light;
      if (!on(x, y + 2)) colour = shade;
      p.set(x, y, rgba(colour));
    }
  }
}

/** A shaded ball, lit from the upper left. */
export function ball(p, cx, cy, r, tones) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = (x + 0.5 - cx) / r;
      const dy = (y + 0.5 - cy) / r;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const light = -dx * 0.5 - dy * 0.62 + Math.sqrt(1 - d) * 0.55;
      p.set(x, y, tone(tones, (light + 0.45) / 1.45, x, y));
    }
  }
}

/** A lumpy lit rock, optionally with craters. */
export function rock(r, seed, tones = ["#3d3237", "#5d4b47", "#82695a", "#a68a70", "#c7ab8b"]) {
  const size = Math.ceil(r * 2 + 6);
  const rand = random(seed);
  const c = size / 2;
  const sides = Math.max(7, Math.round(r / 2.4));
  const points = Array.from({ length: sides }, (_, i) => {
    const a = ((i + rand() * 0.5) / sides) * Math.PI * 2;
    const reach = r * (0.78 + rand() * 0.3);
    return [c + Math.cos(a) * reach, c + Math.sin(a) * reach];
  });
  const grain = noise(seed + 3);
  return sprite(size, size, (p) => {
    const mask = new Pix(size, size).poly(points, C.ink);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!mask.data[y * size + x]) continue;
        const dx = (x - c) / r;
        const dy = (y - c) / r;
        const light = 0.52 - dx * 0.3 - dy * 0.38 + (grain(x / 5, y / 5) - 0.5) * 0.9;
        p.set(x, y, tone(tones, light, x, y));
      }
    }
    for (let n = 0; n < Math.floor(r / 6); n++) {
      const a = rand() * Math.PI * 2;
      const far = rand() * r * 0.55;
      const x = c + Math.cos(a) * far;
      const y = c + Math.sin(a) * far;
      const s = 1.5 + rand() * r * 0.14;
      p.disc(x + 0.8, y + 0.8, s, tones[4]).disc(x, y, s, tones[0]).disc(x + 0.6, y + 0.8, s - 1, tones[1]);
    }
  });
}

/** An exhaust flame pointing down. */
export function flame(w, h, seed, colours = ["#c2421c", "#f0772a", "#ffc04a", "#fff3c0"]) {
  const rand = random(seed);
  return sprite(w, h, (p) => {
    colours.forEach((colour, layer) => {
      const spread = (w / 2 - 1) * (1 - layer * 0.23);
      const reach = (h - 1) * (1 - layer * 0.2);
      const left = [];
      const right = [];
      for (let i = 0; i <= 7; i++) {
        const t = i / 7;
        const body = spread * (1 - t ** 1.7);
        const lick = i && i < 7 ? (rand() - 0.45) * w * 0.16 : 0;
        left.push([w / 2 - body - lick, t * reach]);
        right.push([w / 2 + body + (i && i < 7 ? (rand() - 0.45) * w * 0.16 : 0), t * reach]);
      }
      p.poly([...left, ...right.reverse()], colour);
    });
  }, { outline: null });
}

/** A cloud of smoke or dust. */
export function puff(r, seed, [base, light, shade, edge] = ["#c9c3d0", "#efebf4", "#9c94ac", "#5f576f"]) {
  const rand = random(seed);
  const size = Math.ceil(r * 2.6) + 4;
  const c = size / 2;
  const blobs = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2 + rand();
    return [c + Math.cos(a) * r * 0.62, c + Math.sin(a) * r * 0.4, r * (0.4 + rand() * 0.25)];
  });
  blobs.push([c, c, r * 0.72]);
  return sprite(size, size, (p) => {
    for (const [x, y, s] of blobs) p.disc(x, y + 1.5, s, shade);
    for (const [x, y, s] of blobs) p.disc(x - 0.5, y, s - 1.2, base);
    for (const [x, y, s] of blobs) if (y <= c) p.disc(x - s * 0.28, y - s * 0.32, s * 0.4, light);
  }, { outline: edge });
}

/** A tiny crew member, the same build as on the ship. */
export function crew(team, step = 0) {
  const [suit, , shade] = C[team];
  const legs = [["...LL...LL...", "...LL...LL..."], ["...LL...LL...", "...LL........"], ["...LL...LL...", "........LL..."]][step];
  const body = [
    "....HHHHH....", "...HHHHHHH...", "..HHSSSSSHH..", "..HSSSSSSSH..", "..HSESSSESH..", "..HSSSSSSSH..",
    "...SSSSSSS...", "..BBBSSSBBB..", ".BBBBBWBBBBB.", ".BDBBBWBBBDB.", ".SDBBBBBBBDS.", "...DDDDDDD...",
  ];
  return sprite(15, 16, (p) => {
    p.bitmap([...body, ...legs], 1, 1, { H: shade, S: "#f0c9a4", E: C.ink, B: suit, D: shade, W: "#f4f4f0", L: "#3a3b45" });
  });
}

/** Amber and dark warning stripes. */
export function hazard(p, x, y, w, h) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) p.rect(x + i, y + j, 1, 1, Math.floor((i + j) / 5) % 2 ? C.dark[2] : C.amber[0]);
  }
}

/** Pixel lettering with a dark edge, as its own sprite. */
export function lettering(text, colour = "#ffffff", scale = 1) {
  const w = textWidth(text, scale) + 4;
  const h = 7 * scale + 4;
  return sprite(w, h, (p) => writeText(p, text, w / 2, h / 2, colour, scale));
}
