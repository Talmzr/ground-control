// The astronaut for the game: walkSprite and portrait built once per look and kept (docs/SUIT-IMPLEMENTATION.md).
// Each build reads the selfie's pixels, so the canvases are cached by suit, team, picture (or face kind) and pose.

import { SUIT_NAMES } from "./suits.js";
import { FEET, POSES, walkSprite } from "./walk.js";
import { portrait } from "./portrait.js";

export { FEET };
export { SIZE as BIG } from "./portrait.js";
/** Where the portrait stands on the ground (the boot soles). */
export const BIG_FEET = { x: 30, y: 71 };

const MOODS = ["grin", "flat", "wow"];
const hash = (s) => [...String(s ?? "")].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const cache = new Map();
const cached = (key, make) => (cache.has(key) ? cache.get(key) : cache.set(key, make()).get(key));

/** The suit a player wears; a player from an older state without one gets a steady pick from the id. */
export const suitOf = (player) => (SUIT_NAMES.includes(player?.suit) ? player.suit : SUIT_NAMES[hash(player?.id) % SUIT_NAMES.length]);

/** What shows behind the glass: the loaded selfie, else dot eyes and a mouth picked from the id; bots a green line. */
function look(player, image) {
  if (image) return [{ image }, image.src || "img"];
  const kind = player?.bot ? "bot" : MOODS[hash(player?.id) % MOODS.length];
  return [{ kind }, kind];
}

/** The pose at `time`: four walking frames at 8 a second (walking left puts the backpack on the right), else standing with a breath now and then. */
function poseAt(time, moving, left, id) {
  if (moving) {
    const i = Math.floor(time * 8) % 4;
    return [`w${i}${left ? "l" : ""}`, left ? { ...POSES.walk[i], tank: 1 } : POSES.walk[i]];
  }
  const breath = (time + (hash(id) % 7) * 0.4) % 2.4 < 0.5 ? 1 : 0;
  return [`s${breath}`, POSES.stand[breath]];
}

/** The walking-size astronaut (26 x 33): put FEET on the ground. `image` only once it has loaded; `team` null before the draw. */
export function walker(player, image, time = 0, { moving = false, left = false, team = player?.team ?? null, shadow = true } = {}) {
  const [poseKey, pose] = poseAt(time, moving, left, player?.id);
  const [who, face] = look(player, image);
  const suit = suitOf(player);
  return cached(`w|${suit}|${team}|${face}|${poseKey}|${shadow}`, () => walkSprite(suit, who, pose, { team, shadow }));
}

/** The large astronaut (60 x 76) for big views: put BIG_FEET on the ground. */
export function big(player, image, { team = player?.team ?? null } = {}) {
  const [who, face] = look(player, image);
  const suit = suitOf(player);
  return cached(`b|${suit}|${team}|${face}`, () => portrait(suit, who, { team }));
}
