// Tiny crew sprites in team colours, with the player's face in place of the drawn one.

import { C, Pix, textWidth, writeText } from "./pixels.js";

const BODY = [
  "....HHHHH....",
  "...HHHHHHH...",
  "..HHSSSSSHH..",
  "..HSSSSSSSH..",
  "..HSESSSESH..",
  "..HSSSSSSSH..",
  "...SSSSSSS...",
  "..BBBSSSBBB..",
  ".BBBBBWBBBBB.",
  ".BDBBBWBBBDB.",
  ".SDBBBBBBBDS.",
  "...DDDDDDD...",
];
const LEGS = {
  stand: ["...LL...LL...", "...LL...LL..."],
  left: ["...LL...LL...", "...LL........"],
  right: ["...LL...LL...", "........LL..."],
};
const SELF = "#ffe14d";

const darken = (hex, k) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`;

const cache = new Map();
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

function sprite(color, legs, self) {
  return cached(`${color}-${legs}-${self}`, () => {
    const pix = new Pix(17, 18);
    pix.bitmap([...BODY, ...LEGS[legs]], 2, 2, {
      H: darken(color, 0.55), S: "#f0c9a4", E: C.ink, B: color, D: darken(color, 0.72), W: "#f4f4f0", L: "#3a3b45",
    });
    pix.outline(C.ink);
    if (self) pix.outline(SELF);
    return pix.canvas();
  });
}

function nameTag(name, self) {
  return cached(`name-${name}-${self}`, () => {
    const pix = new Pix(textWidth(name) + 4, 11);
    writeText(pix, name, pix.width / 2, 5.5, self ? SELF : "#ffffff");
    pix.outline(C.ink);
    return pix.canvas();
  });
}

/**
 * (x, y) is the centre of the collision circle; the feet stand just below it.
 * `face` is an image, drawn over the head.
 */
export function drawCrew(ctx, { x, y, color, name = "", face = null, moving = false, self = false }, time) {
  const left = Math.round(x) - 8;
  const top = Math.round(y) - 11;
  const legs = !moving ? "stand" : Math.floor(time * 8) % 2 ? "left" : "right";

  ctx.fillStyle = "#00000040";
  ctx.fillRect(left + 4, top + 15, 10, 3);
  ctx.drawImage(sprite(color, legs, self), left, top);

  if (face) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(left + 8.5, top + 6.5, 4.5, 0, Math.PI * 2);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(face, left + 4, top + 2, 9, 9);
    ctx.restore();
  }
  if (name) {
    const tag = nameTag(name, self);
    ctx.drawImage(tag, left + 9 - Math.round(tag.width / 2), top - 10);
  }
}
