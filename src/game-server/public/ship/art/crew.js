// The crew on the ship: Tal's astronaut (../../suit/), suit colour per player, antenna in the team colour,
// the selfie behind the glass. Name tags sit above the antenna; your own figure has a yellow oval and name.

import { C, Pix, textWidth, writeText } from "./pixels.js";
import { FEET, walker } from "../../suit/art/sprites.js";

const SELF = "#ffe14d";

const cache = new Map();
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

function nameTag(name, self) {
  return cached(`name-${name}-${self}`, () => {
    const pix = new Pix(textWidth(name) + 4, 11);
    writeText(pix, name, pix.width / 2, 5.5, self ? SELF : "#ffffff");
    pix.outline(C.ink);
    return pix.canvas();
  });
}

/** The yellow oval on the ground under your own astronaut (as on Tal's team sheet). */
const ring = () => cached("ring", () => new Pix(30, 10, -15, -5).disc(0, 0, 13, C.ink, 4.6).disc(0, 0, 12, C.amber[1], 3.6).disc(0, 0, 9, 0, 2.2).canvas());

/**
 * (x, y) is the centre of the collision circle; the ground is y + 6.
 * `face` is the loaded selfie (or null), `suit` and `team` come from the player, `left` walks left.
 */
export function drawCrew(ctx, { x, y, suit, team = null, bot = false, name = "", face = null, id, moving = false, left = false, self = false }, time) {
  const fx = Math.round(x);
  const ground = Math.round(y) + 6;
  if (self) ctx.drawImage(ring(), fx - 15, ground - 4);
  ctx.drawImage(walker({ id, suit, bot }, face, time, { moving, left, team, shadow: !self }), fx - FEET.x, ground - FEET.y);
  if (name) {
    const tag = nameTag(name, self);
    ctx.drawImage(tag, fx - Math.round(tag.width / 2), ground - FEET.y - 10);
  }
}
