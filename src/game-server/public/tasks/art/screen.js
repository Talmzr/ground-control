// The shared look of a ship task on a phone: 180 x 360 art pixels, shown scaled up. The frame (header plate,
// repair sign, points chip, instruction line, deck) is the same for every task; each task draws its machine.

import { C, Pix, random, textWidth, writeText } from "../../ship/art/pixels.js";
import { tools } from "../../ship/art/kit.js";
import { sprite, stamp } from "../../stage-drafts/art/draft-kit.js";
import { badge } from "../../stage-drafts/art/flight.js";

export const W = 180;
export const H = 360;
/** Where a task draws its machine. */
export const AREA = { x: 4, y: 62, w: 172, h: 232 };
/** The strip under it, at thumb height. */
export const DECK = { y: 298, h: 62 };
/** The usual single button. */
export const BUTTON = { x: 22, y: 307, w: 136, h: 44 };

export const TIERS = {
  critical: { name: "CRITICAL", tones: C.red },
  important: { name: "IMPORTANT", tones: C.amber },
  gunnery: { name: "GUNNERY", tones: C.teal },
  support: { name: "SUPPORT", tones: C.blue },
};

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

// ---------- lettering: the ship's pixel font, plus a plus sign ----------

export const measure = (str, scale = 1) => textWidth(String(str).replaceAll("+", "-"), scale);

/** Text centred on (cx, cy). */
export function text(p, str, cx, cy, color = "#ffffff", scale = 1) {
  let x = Math.round(cx - measure(str, scale) / 2);
  const y = Math.round(cy - 3.5 * scale);
  for (const ch of String(str)) {
    const w = measure(ch, scale);
    if (ch === "+") p.rect(x, y + 3 * scale, 3 * scale, scale, color).rect(x + scale, y + 2 * scale, scale, 3 * scale, color);
    else writeText(p, ch, x + w / 2, y + 3.5 * scale, color, scale);
    x += w + scale;
  }
}

/** The same with a dark edge, for text over pictures. */
export function title(p, str, cx, cy, color = "#ffffff", scale = 1) {
  const art = sprite(measure(str, scale) + 4, 7 * scale + 4, (s) => text(s, str, s.width / 2, s.height / 2, color, scale));
  stamp(p, art, cx - art.width / 2, cy - art.height / 2);
}

// ---------- shared pieces ----------

/** Ship floor tiles, as in the rooms. */
export function floor(p, x = AREA.x, y = AREA.y, w = AREA.w, h = AREA.h, base = C.floor, line = C.tile) {
  p.rect(x, y, w, h, base);
  for (let i = x + 13; i < x + w; i += 24) p.rect(i, y, 1, h, line);
  for (let j = y + 11; j < y + h; j += 24) p.rect(x, j, w, 1, line);
  p.rect(x, y, w, 3, "#3a2f2433").rect(x, y, 2, h, "#3a2f2422");
}

/** A piece of machinery drawn with the ship's furniture tools, outlined and shadowed like on the ship. */
export function piece(p, draw, { shadow = true } = {}) {
  const layer = new Pix(p.width, p.height);
  draw(tools(layer, { lights: [], anims: [] }), layer);
  layer.outline(C.ink);
  if (shadow) {
    for (let y = 0; y < layer.height; y++) {
      for (let x = 0; x < layer.width; x++) {
        if (layer.data[y * layer.width + x] && !layer.get(x + 2, y + 3)) p.rect(x + 2, y + 3, 1, 1, "#2a211a45");
      }
    }
  }
  p.blit(layer);
}

/** A ring between two radii. */
export function ring(p, cx, cy, r0, r1, color, from = 0, to = Math.PI * 2) {
  for (let y = Math.floor(cy - r1); y <= cy + r1; y++) {
    for (let x = Math.floor(cx - r1); x <= cx + r1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d < r0 || d > r1) continue;
      const a = (Math.atan2(y + 0.5 - cy, x + 0.5 - cx) + Math.PI * 2.5) % (Math.PI * 2); // 0 at the top, clockwise
      if (a >= from && a <= to) p.rect(x, y, 1, 1, color);
    }
  }
}

/** The orange corner marks the ship uses around a station. */
export function brackets(p, x, y, w, h, color = C.door[0], long = 7) {
  for (const [cx, dx] of [[x, 1], [x + w - 1, -1]]) {
    for (const [cy, dy] of [[y, 1], [y + h - 1, -1]]) {
      p.rect(dx > 0 ? cx : cx - long + 1, dy > 0 ? cy : cy - 1, long, 2, color);
      p.rect(dx > 0 ? cx : cx - 1, dy > 0 ? cy : cy - long + 1, 2, long, color);
    }
  }
}

/** A chunky pixel button. */
export function button(p, { x, y, w, h, label, tone = C.door, down = false, scale = 2 }) {
  const [base, light, shade] = tone;
  p.rect(x - 2, y - 2, w + 4, h + 4, C.ink);
  p.rect(x, y, w, h, base);
  p.rect(x, y, w, 3, down ? shade : light).rect(x, y, 3, h, down ? shade : light);
  p.rect(x, y + h - 3, w, 3, down ? light : shade).rect(x + w - 3, y, 3, h, down ? light : shade);
  title(p, label, x + w / 2 + (down ? 1 : 0), y + h / 2 + (down ? 1 : 0), "#ffffff", scale);
}

/** A row of lamps showing how many steps are done. */
export function pips(p, cx, cy, total, done, tone = C.green) {
  for (let i = 0; i < total; i++) {
    const x = Math.round(cx + (i - (total - 1) / 2) * 16);
    p.disc(x, cy, 6, C.ink).disc(x, cy, 4.5, i < done ? tone[0] : C.dark[2]);
    if (i < done) p.rect(x - 3, cy - 3, 2, 2, tone[1]);
  }
}

/** The new sign for the gun console: a crosshair in the ship's repair-sign frame. */
export function gunBadge() {
  return sprite(31, 31, (p) => {
    p.rect(2, 1, 27, 29, C.amber[0]).rect(1, 2, 29, 27, C.amber[0]).rect(2, 1, 27, 2, C.amber[1]).rect(2, 28, 27, 2, C.amber[2]);
    p.rect(4, 4, 23, 23, C.ink).rect(5, 5, 21, 21, C.metal[1]).rect(5, 24, 21, 2, C.metal[0]);
    ring(p, 15.5, 15.5, 4.2, 6.4, C.icon);
    p.rect(15, 7, 1, 6, C.icon).rect(15, 18, 1, 6, C.icon).rect(7, 15, 6, 1, C.icon).rect(18, 15, 6, 1, C.icon).rect(15, 15, 1, 1, C.icon);
  });
}

/** Everything that never changes on one task's screen. */
export function paintFrame(p, task) {
  const [base, light, shade] = TIERS[task.tier].tones;
  p.rect(0, 0, W, H, C.frame);

  // Header: a light hull plate with the repair sign, the room, the station and the points.
  p.rect(0, 0, W, 42, C.hull).rect(0, 0, W, 2, C.hullHi).rect(0, 39, W, 3, C.hullLo).rect(0, 42, W, 1, C.ink);
  for (const x of [1, W - 3]) for (const y of [3, 35]) p.rect(x, y, 2, 2, C.hullLo);
  stamp(p, task.sign === "GUNS" ? gunBadge() : badge(task.sign), 4, 5);
  const left = (str, y, color) => text(p, str, 40 + measure(str) / 2, y, color);
  left(task.room, 10, C.ink);
  left(task.station, 21, C.label);
  left(TIERS[task.tier].name, 32, shade);
  p.rect(144, 5, 33, 33, C.ink).rect(145, 6, 31, 31, base).rect(145, 6, 31, 2, light).rect(145, 34, 31, 3, shade);
  title(p, task.tier === "gunnery" ? "+2" : String(task.points), 161, 17, "#ffffff", 2);
  title(p, task.tier === "gunnery" ? "A HIT" : "PTS", 161, 30);

  // The one-line instruction.
  p.rect(0, 43, W, 15, C.ink);
  text(p, task.hint, W / 2, 50, C.amber[1]);

  // The wall around the machine.
  p.rect(0, 58, W, 240, C.frame).rect(0, 58, W, 2, C.frameHi);
  p.rect(AREA.x - 1, AREA.y - 1, AREA.w + 2, AREA.h + 2, C.ink);

  // The deck.
  p.rect(0, DECK.y, W, DECK.h, C.hullPlate).rect(0, DECK.y, W, 1, C.ink).rect(0, DECK.y + 1, W, 2, C.hullHi);
  p.rect(0, H - 3, W, 3, C.hullLo);
  for (const x of [4, W - 12]) for (let y = DECK.y + 12; y < H - 12; y += 5) p.rect(x, y, 8, 2, C.hullLo);
}

/** Runs one task: its frame, input, progress bar and the done / try-again endings. */
/** `data` is optional, for screens that need the game's data (the gun console in the game: see gunnery.js). */
export function createRunner(task, seed = 7, data = null) {
  const picture = new Pix(W, H);
  let game;
  let back;
  let status;
  let since;
  let held = null; // the button under the finger
  let round = 0;

  function reset() {
    game = task.create(random(seed * 131 + round++ * 17 + 1), data);
    back = new Pix(W, H);
    paintFrame(back, task);
    game.paint?.(back);
    status = "play";
    since = 0;
    held = null;
  }
  reset();

  return {
    get game() {
      return game;
    },
    get status() {
      return status;
    },
    reset,
    step(dt) {
      since += dt;
      if (status === "play") {
        game.update?.(dt);
        if (game.result) {
          status = game.result;
          since = 0;
        }
      } else if (status === "fail" && since > 1.4) reset();
    },
    down(x, y) {
      if (status !== "play") {
        if (status === "done" && since > 0.8) reset();
        return;
      }
      held = (game.buttons ?? []).find((b) => inside(b, x, y)) ?? null;
      if (held) held.press?.();
      else game.down?.(x, y);
    },
    move(x, y) {
      if (status === "play" && !held) game.move?.(x, y);
    },
    up(x, y) {
      if (status !== "play") return;
      if (held) held.release?.();
      else game.up?.(x, y);
      held = null;
    },
    /** The current picture, and how far to shake it sideways. */
    render() {
      picture.data.set(back.data);
      game.draw(picture);
      for (const b of game.buttons ?? []) button(picture, { ...b, down: held === b });
      // Progress along the bottom of the wall.
      const part = Math.round(AREA.w * clamp(game.progress ?? 0));
      picture.rect(AREA.x, 295, AREA.w, 2, C.ink).rect(AREA.x, 295, part, 2, C.green[1]);
      let shake = 0;
      if (status === "done") {
        picture.rect(AREA.x, AREA.y, AREA.w, AREA.h, `#2f5a28${since < 0.15 ? "e0" : "b0"}`);
        title(picture, "DONE", W / 2, 150, "#ffffff", 4);
        const rise = Math.min(1, since / 0.7);
        title(picture, game.award ?? `+${task.points}`, W / 2, 232 - 40 * rise, C.amber[1], 4);
        if (since > 0.8) {
          picture.rect(0, DECK.y + 3, W, DECK.h - 6, C.hullPlate);
          text(picture, "TAP TO PLAY AGAIN", W / 2, DECK.y + 31, C.ink);
        }
      } else if (status === "fail") {
        picture.rect(AREA.x, AREA.y, AREA.w, AREA.h, "#8a2926a0");
        title(picture, "TRY AGAIN", W / 2, 178, "#ffffff", 3);
        if (since < 0.5) shake = Math.round(Math.sin(since * 70) * 5 * (1 - since * 2));
      }
      return { picture, shake };
    },
  };
}
