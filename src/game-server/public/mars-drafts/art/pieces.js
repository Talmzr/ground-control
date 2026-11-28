// New pieces on the Mars map, in the base design's style: module states, the ice drill, supply pads,
// carried items, cables and effects. Each is a Pix drawn once; views turn them into cached canvases.

import { C, Pix, ball, dither, noise, random, sprite, stamp, tone } from "../../stage-drafts/art/draft-kit.js";
import { ICE, SOIL } from "../../stage-drafts/art/landing.js";
import { baseBackdrop, devil, landerTop, moduleArt, plot } from "../../stage-drafts/art/base.js";
import { badge } from "./signs.js";

export const ITEMS = ["ice", "battery", "food"];

/** A cyan cube of ice with a white highlight and a crack. */
export function iceBlock() {
  return sprite(16, 16, (p) => {
    p.poly([[3, 4], [11, 2], [14, 5], [14, 12], [6, 14], [2, 11]], ICE[2]);
    p.poly([[3, 4], [11, 2], [14, 5], [6, 7]], ICE[3]);
    p.poly([[6, 7], [14, 5], [14, 12], [6, 14]], ICE[1]);
    p.rect(4, 4, 4, 1, ICE[4]).rect(3, 6, 1, 3, ICE[4]).rect(5, 4, 1, 1, "#ffffff");
    p.line(9, 7, 11, 9, ICE[4], 1).line(11, 9, 10, 12, ICE[4], 1);
  });
}

/** An amber cell with a green charge band and steel caps. */
export function battery() {
  return sprite(16, 16, (p) => {
    p.rect(4, 3, 8, 11, C.amber[0]).rect(5, 3, 2, 11, C.amber[1]).rect(10, 3, 2, 11, C.amber[2]);
    p.rect(4, 2, 8, 2, C.steel[1]).rect(6, 1, 4, 1, C.steel[0]).rect(4, 13, 8, 2, C.steel[2]);
    p.rect(4, 7, 8, 3, C.green[0]).rect(5, 7, 2, 3, C.green[1]);
  });
}

/** A wooden crate with leaves coming out of the top. */
export function foodCrate() {
  return sprite(16, 16, (p) => {
    for (const [x, y] of [[4, 4], [8, 3], [11, 4]]) p.disc(x, y, 2.6, C.green[0]).rect(x - 1, y - 2, 2, 1, C.green[1]);
    p.rect(2, 5, 12, 9, C.wood[0]).rect(2, 5, 12, 2, C.wood[1]).rect(2, 12, 12, 2, C.wood[2]);
    p.line(3, 7, 12, 12, C.wood[2], 1).rect(2, 5, 2, 9, C.wood[2]).rect(12, 5, 2, 9, C.wood[2]);
  });
}

export const itemArt = (kind) => ({ ice: iceBlock, battery, food: foodCrate })[kind]();

/** The ice drill seen from above: a tripod, an orange motor box and a warning light. */
export function drillRig(blink = 0) {
  return sprite(44, 44, (p) => {
    for (const [x, y] of [[6, 8], [38, 8], [22, 40]]) {
      p.line(22, 22, x, y, C.steel[2], 5).line(22, 21, x, y - 1, C.steel[1], 1);
      p.disc(x, y, 4.5, C.metal[2]).disc(x - 1, y - 1, 3, C.metal[0]);
    }
    p.rect(13, 13, 18, 18, C.door[0]).rect(13, 13, 18, 3, C.door[1]).rect(13, 28, 18, 3, C.door[2]);
    ball(p, 22, 22, 5.5, [C.dark[2], C.dark[0], C.dark[1]]);
    p.disc(22, 22, 2, ICE[3]);
    p.disc(27, 16, 3, C.ink).disc(27, 16, 2, blink % 2 ? C.amber[1] : C.red[2]);
  });
}

/** Where a running module puts its output. */
export function supplyPad() {
  return sprite(26, 26, (p) => {
    p.rect(1, 1, 24, 24, C.dark[2]).rect(2, 2, 22, 22, "#2a2c35");
    for (const [x, y, dx, dy] of [[1, 1, 1, 1], [24, 1, -1, 1], [1, 24, 1, -1], [24, 24, -1, -1]]) {
      p.rect(dx > 0 ? x : x - 6, dy > 0 ? y : y - 1, 7, 2, C.amber[0]).rect(dx > 0 ? x : x - 1, dy > 0 ? y : y - 6, 2, 7, C.amber[0]);
    }
    for (let i = 6; i < 20; i += 5) p.rect(i, 12, 2, 2, "#e6a23a55");
  });
}

/** A copy of a module in its state on the map. */
export function moduleState(kind, state) {
  const full = moduleArt(kind.toUpperCase());
  if (state === "running") {
    const p = new Pix(full.width, full.height);
    stamp(p, full, 0, 0);
    p.disc(56, 9, 5.5, C.ink).disc(56, 9, 4, C.green[0]).rect(54, 7, 2, 2, "#ffffff");
    return p;
  }
  if (state !== "placed") return full;
  // Placed but not assembled: washed out, with orange scaffolding over it.
  const p = new Pix(full.width, full.height);
  for (let i = 0; i < full.data.length; i++) {
    const v = full.data[i];
    if (!v) continue;
    const r = v & 255;
    const g = (v >>> 8) & 255;
    const b = (v >>> 16) & 255;
    const grey = Math.round(0.3 * r + 0.55 * g + 0.15 * b);
    p.data[i] = ((153 << 24) | (grey << 16) | (grey << 8) | grey) >>> 0;
  }
  const scaffold = new Pix(full.width, full.height);
  for (const x of [8, 32, 56]) scaffold.rect(x, 4, 2, 58, C.door[0]);
  for (const y of [10, 34, 58]) scaffold.rect(4, y, 58, 2, C.door[0]);
  scaffold.line(9, 11, 32, 34, C.door[1], 1).line(57, 11, 34, 34, C.door[1], 1).line(9, 58, 32, 35, C.door[1], 1).line(57, 58, 34, 35, C.door[1], 1);
  scaffold.outline(C.ink);
  stamp(p, scaffold, 0, 0);
  return p;
}

/** A module on someone's head: half size, outlined again. */
export function smallModule(kind) {
  const full = moduleArt(kind.toUpperCase());
  const small = new Pix(33, 33);
  for (let j = 0; j < 33; j++) for (let i = 0; i < 33; i++) small.data[j * 33 + i] = full.data[j * 2 * full.width + i * 2];
  return small.outline(C.ink);
}

/** Bolts and sparks flying off a sabotaged module. */
export function looseBolts(frame) {
  const p = new Pix(76, 76);
  const rand = random(frame * 19 + 7);
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2;
    const d = 18 + rand() * 16 + frame * 2;
    const x = Math.round(38 + Math.cos(a) * d);
    const y = Math.round(38 + Math.sin(a) * d);
    p.disc(x, y, 3, C.ink).disc(x, y, 2, C.steel[1]).rect(x - 1, y, 3, 1, C.steel[2]);
  }
  for (let i = 0; i < 7; i++) {
    const a = rand() * Math.PI * 2;
    const d = 10 + rand() * 20;
    p.line(38 + Math.cos(a) * d, 38 + Math.sin(a) * d, 38 + Math.cos(a) * (d + 7), 38 + Math.sin(a) * (d + 7), i % 2 ? "#ffe39a" : "#ff9a4a", 2);
  }
  return p;
}

/** The ground for one landing site. The flat plain has its ice far from the plots: the same pool, bottom left. */
export function ground(site) {
  const p = baseBackdrop();
  if (site !== "plain") return p;
  const tones = SOIL.slice(1);
  const wide = noise(91);
  const fine = noise(17);
  const soil = (x, y) => tone(tones, 0.52 + (wide(x / 75, y / 75) - 0.5) * 1.1 + (fine(x / 9, y / 9) - 0.5) * 0.32, x, y);
  for (let y = 0; y < 140; y++) for (let x = 190; x < p.width; x++) p.set(x, y, soil(x, y));
  const frost = noise(5);
  for (let y = 390; y < p.height; y++) {
    for (let x = 0; x < 140; x++) {
      const d = Math.hypot((x - 10) / 84, (y - 480) / 54) + (frost(x / 22, y / 22) - 0.5) * 0.9;
      if (d < 1) p.set(x, y, tone(ICE, 0.95 - d * 0.5 + (frost(x / 6, y / 6) - 0.5) * 0.4, x, y));
      else if (d < 1.14 && dither(x, y) < 0.7) p.set(x, y, tone(tones, 1, x, y));
    }
  }
  return p;
}

// ---------- canvases, made once ----------

const cache = new Map();
function once(key, make) {
  if (!cache.has(key)) {
    const art = make();
    cache.set(key, art.canvas ? art.canvas() : art);
  }
  return cache.get(key);
}

export const M = {
  ground: (site) => once(`ground-${site === "plain" ? "far" : "near"}`, () => ground(site)),
  module: (kind, state) => once(`module-${kind}-${state}`, () => moduleState(kind, state)),
  small: (kind) => once(`small-${kind}`, () => smallModule(kind)),
  item: (kind) => once(`item-${kind}`, () => itemArt(kind)),
  drill: (blink) => once(`drill-${blink % 2}`, () => drillRig(blink)),
  pad: () => once("pad", supplyPad),
  plot: () => once("plot", plot),
  lander: (team) => once(`lander-${team}`, () => landerTop(team)),
  devil: (frame) => once(`devil-${frame}`, () => devil(frame)),
  bolts: (frame) => once(`bolts-${frame}`, () => looseBolts(frame)),
  badge: (name) => once(`badge-${name}`, () => badge(name)),
};
