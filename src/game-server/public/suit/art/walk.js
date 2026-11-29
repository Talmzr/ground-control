// The astronaut at walking size, one art pixel per ship unit: "porthole with legs".
// In the game through ./sprites.js (docs/SUIT-IMPLEMENTATION.md).

import { C, Pix, rgba } from "../../ship/art/pixels.js";
import { glass, photo } from "./face.js";
import { SUITS, antennaTones } from "./suits.js";

export const SIZE = { width: 26, height: 33 };
/** The point of the sprite that stands on the ground. */
export const FEET = { x: 13, y: 31 };

// Parts, one character per pixel: o ink, B H S suit, m M n metal, d D e boots,
// w W x white, a A q antenna or lamp, t T trim, g glass (filled by the face).

const HELMET = [
  "......oooooooo......",
  "....ooHHHHBBBBoo....",
  "...oHHBBBBBBBBBSo...",
  "..oHBBBooooooBBBSo..",
  ".oHBBooggggggooBBSo.",
  "oHBBoggggggggggoBBSo",
  "oHBoggggggggggggoBSo",
  "oBBoggggggggggggoBSo",
  "oBBoggggggggggggoBSo",
  "oBBoggggggggggggoBSo",
  "oBBoggggggggggggoSSo",
  ".oBBoggggggggggoSSo.",
  ".oBBBooggggggooSSSo.",
  "..oBBBBooooooSSSSo..",
  "...ooBBSSSSSSSSoo...",
  ".....oooooooooo.....",
];

const TORSO = [
  "....oMMMmmmmmnno....",
  "....oHBBWWWwBBSo....",
  "...oHBBBwAaxBBSSo...",
  "...ottttTmmTtttto...",
  "...oBBBBBBBBBBSSo...",
  "....oooooooooooo....",
];

const TANK = [
  ".oooo.",
  "oMMmno",
  "oMmmno",
  "oaaaqo",
  "oMmmno",
  "oMmmno",
  "ommnno",
  ".oooo.",
];

// The last row is the stem, which stays on the helmet while the bulb sways.
const BULB = [
  "..ooo..",
  ".oWAao.",
  "oAaaaqo",
  "oaaaqqo",
  ".oaqqo.",
  "..ooo..",
  "..oao..",
];

const BOOT_LEFT = [
  "..ooooo",
  ".oDDddo",
  "oDddeeo",
  ".ooooo.",
];

// Written out rather than mirrored, so the light stays on the left.
const BOOT_RIGHT = [
  "ooooo..",
  "oDDddo.",
  "oDddeeo",
  ".ooooo.",
];

const MITT = [
  ".ooo.",
  "oWWwo",
  "oWwxo",
  ".ooo.",
];

const mirror = (rows) => rows.map((r) => [...r].reverse().join(""));

/**
 * One pose. lean tips the upper body (-1, 0, 1), bob lifts it, feet and hands lift
 * each side, bulb drags the antenna, tank is the side the backpack peeks from (1 right).
 */
const STAND = { lean: 0, bob: 0, feet: [0, 0], hands: [0, 0], bulb: 0, tank: 1 };
export const POSES = {
  /** Two frames of breathing. */
  stand: [STAND, { ...STAND, bob: -1 }],
  /** Four frames, about 8 a second, walking right. Walking left: set tank to 1. */
  walk: [
    { lean: -1, bob: 0, feet: [0, 1], hands: [2, 0], bulb: 1, tank: -1 },
    { lean: 0, bob: 1, feet: [0, 0], hands: [1, 1], bulb: -1, tank: -1 },
    { lean: 1, bob: 0, feet: [1, 0], hands: [0, 2], bulb: -1, tank: -1 },
    { lean: 0, bob: 1, feet: [0, 0], hands: [1, 1], bulb: 1, tank: -1 },
  ],
};

function palette(suit) {
  const { tones: [B, H, S], trim } = SUITS[suit];
  return {
    o: C.ink, B, H, S,
    t: trim ? trim[0] : S, T: trim ? trim[1] : B,
    m: C.metal[0], M: C.metal[1], n: C.metal[2],
    d: C.dark[0], D: C.dark[1], e: C.dark[2],
    w: C.white[0], W: C.white[1], x: C.white[2],
    a: C.amber[0], A: C.amber[1], q: C.amber[2],
  };
}

/** How far a column moves up or down when the body tips. */
const tip = (x, shear) => (shear ? Math.round(((x + 0.5 - SIZE.width / 2) / 10) * shear) : 0);

function stamp(pix, rows, x, y, colors, shear = 0) {
  rows.forEach((row, j) => {
    [...row].forEach((ch, i) => {
      if (colors[ch]) pix.set(x + i, y + j + tip(x + i, shear), rgba(colors[ch]));
    });
  });
}

function antenna(pix, x, foot, drag, colors, team) {
  const [a, A, q] = antennaTones(team);
  const lit = { ...colors, a, A, q };
  const left = x + 10;
  const top = foot - BULB.length;
  // A soft glow round a team's bulb, as round the ship's lamps.
  if (team) pix.disc(x + 13.5 + drag, top + 3, 5.4, `${a}66`, 4.4);
  stamp(pix, BULB.slice(-1), left, foot - 1, lit);
  stamp(pix, BULB.slice(0, -1), left + drag, top, lit);
}

function face(pix, x, y, who, shear) {
  const cells = [];
  HELMET.forEach((row, j) => [...row].forEach((ch, i) => ch === "g" && cells.push([i, j])));
  const x0 = Math.min(...cells.map((c) => c[0]));
  const y0 = Math.min(...cells.map((c) => c[1]));
  const gw = Math.max(...cells.map((c) => c[0])) - x0 + 1;
  const gh = Math.max(...cells.map((c) => c[1])) - y0 + 1;
  const look = who.image ? { photo: photo(who.image, gw, gh, { crop: 0.66, centre: 0.6, punch: 0.85, fit: 0.8 }) } : { kind: who.kind ?? "grin" };
  for (const [i, j] of cells) pix.set(x + i, y + j + tip(x + i, shear), rgba(glass(look, i - x0, j - y0, gw, gh)));
}

/**
 * A new canvas of SIZE with the astronaut on it. Draw it so that FEET is on the ground.
 * `suit` is a name from SUIT_NAMES. `who` is {image} (a loaded selfie) or
 * {kind: "grin" | "flat" | "wow" | "bot"}. `team` is "red", "blue", "green" or null.
 * It reads the selfie's pixels on every call: keep the canvas, do not call it each frame.
 */
export function walkSprite(suit, who, pose = STAND, { team = null, shadow = true } = {}) {
  const pix = new Pix(SIZE.width, SIZE.height);
  const colors = palette(suit);
  const { lean, bob, feet, hands, bulb, tank } = pose;
  const ox = 3;
  const top = 3; // room for the antenna
  const ux = ox + lean;
  const shear = lean * 0.8; // tipping left lifts the right side
  const up = -bob;
  if (shadow) pix.disc(SIZE.width / 2, SIZE.height - 1.5, 8, "#00000055", 1.6);
  // A planted boot sits behind the suit; a lifted one swings out in front of it.
  const boots = (lifted) => [[BOOT_LEFT, ox + 2, -1], [BOOT_RIGHT, ox + 11, 1]].forEach(([art, x, side], i) => {
    if ((feet[i] > 0) === lifted) stamp(pix, art, x + (lifted ? side : 0), top + 24 - feet[i], colors);
  });

  stamp(pix, tank < 0 ? mirror(TANK) : TANK, tank < 0 ? ux - 2 : ux + 16, top + 15 + up, colors);
  boots(false);
  stamp(pix, TORSO, ux, top + 20 + up, colors, shear / 2);
  boots(true);
  antenna(pix, ux, top + 5 + up, bulb, colors, team);
  stamp(pix, HELMET, ux, top + 5 + up, colors, shear);
  face(pix, ux, top + 5 + up, who, shear);
  stamp(pix, MITT, ux - 1, top + 21 + up - hands[0], colors);
  stamp(pix, MITT, ux + 16, top + 21 + up - hands[1], colors);
  return pix.canvas();
}
