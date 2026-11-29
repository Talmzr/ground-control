// The landing as an animation: drawBrake while the team brakes, drawEnding for the
// soft landing or the crash. Both draw one frame for a given time; they keep no state.
// Art only: the game does not call this yet (docs/LANDING-IMPLEMENTATION.md).

import * as P from "./pieces.js";
import { GROUND, SITES, SKY_H, orbit, ship, site as ground, sky, streak } from "./scenes.js";

export const BRAKE_SECONDS = 6;
export const ENDING_SECONDS = 3;
/** From here on the ending is only the clearing dust: draw Mars underneath first. */
export const CLEARING_FROM = 2.8;

const ORBIT_UNTIL = 2.2;
const FADE = 0.35;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const span = (t, from, to) => clamp((t - from) / (to - from));
const lerp = (a, b, k) => a + (b - a) * k;
const easeIn = (k) => k * k;
const easeOut = (k) => 1 - (1 - k) ** 2;
const frame = (t, fps, n) => Math.floor(t * fps) % n;
/** A steady pseudo-random number from 0 to 1. */
const jitter = (n) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const layers = new Map();
/** A reusable drawing surface in art pixels. */
function surface(key, w, h) {
  let c = layers.get(key);
  if (!c) layers.set(key, (c = document.createElement("canvas")));
  if (c.width !== w || c.height !== h) (c.width = w), (c.height = h);
  const g = c.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, w, h);
  return [c, g];
}

/** Draw `art` with the point (ax, ay) of it, as fractions, at (x, y). */
function at(g, art, x, y, ax = 0.5, ay = 1, scale = 1) {
  g.drawImage(art, Math.round(x - art.width * scale * ax), Math.round(y - art.height * scale * ay), art.width * scale, art.height * scale);
}

/** Screen pixels per art pixel for the close views. */
export const closeScale = (w, h) => Math.max(2, Math.floor(Math.min(w / 190, h / 170)));

function shadow(g, x, y, rx, strength) {
  g.fillStyle = `rgba(20,12,16,${0.45 * strength})`;
  const ry = Math.max(2, Math.round(rx / 5));
  for (let j = -ry; j <= ry; j++) {
    const half = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.5)) ** 2));
    g.fillRect(Math.round(x - half), Math.round(y + j), half * 2, 1);
  }
}

function skyAt(g, w, h, altitude) {
  const picture = sky(w);
  // altitude 1 shows the top of the picture, 0 the bottom.
  const y = Math.round((1 - clamp(altitude)) * (SKY_H - h));
  g.drawImage(picture, 0, -y);
}

// ---------- while braking ----------

/** The dotted way down of landing.png, bowed a little, its dots lighting up in turn. */
export function wayDown(g, from, to, t, dots = 14) {
  for (let i = 1; i <= dots; i++) {
    const x = lerp(from.x, to.x, i / dots) + Math.sin((i / dots) * Math.PI) * 14;
    const y = lerp(from.y, to.y, i / dots);
    if (Math.hypot(x - from.x, y - from.y) < 12) continue;
    g.fillStyle = "#15141b";
    g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 4, 5);
    g.fillStyle = frame(t - i * 0.05, 5, 4) === 0 ? "#ffffff" : "#fff3c0";
    g.fillRect(Math.round(x), Math.round(y), 2, 3);
  }
}

/** The planet from orbit, the picture of landing.png: ship, dotted way down, lander on its chute. */
function orbitView(ctx, w, h, { team, site, t, barBottom }) {
  const k = w / 320;
  const vh = Math.ceil(h / k);
  const goal = { x: SITES[site].x + 48, y: SITES[site].y + 40 };
  const q = easeOut(span(t, 0, ORBIT_UNTIL + 0.6)) * 0.8;
  // Where the lander's feet stay on the screen, clear of the brake bar.
  const perch = Math.min(h - 18, barBottom + 118) / k;
  // The camera starts on the moon and the ship, then tips down until the chosen site is under the lander.
  const lowest = Math.max(0, 485 - vh);
  const pan = span(t, 0.35, 1.8);
  const cam = lerp(Math.min(18, lowest), clamp(goal.y - perch + 8, 0, lowest), pan * pan * (3 - 2 * pan));
  const beside = goal.x + (goal.x < 150 ? 58 : -58);
  const lander = { x: lerp(168, beside, q / 0.8) + Math.sin(q * 3.4) * 14, y: cam + perch - 14 * (1 - q) };

  const [c, g] = surface("orbit", 320, vh);
  g.fillStyle = "#090a11";
  g.fillRect(0, 0, 320, vh);
  g.drawImage(orbit(), 0, Math.round(-cam));
  g.translate(0, Math.round(-cam));

  // The ship that dropped the lander drifts away, trailing dashes.
  const sx = 236 + t * 22;
  const sy = 94 - t * 6;
  for (let i = 1; i < 8; i++) {
    g.fillStyle = "#a9b0cc88";
    g.fillRect(Math.round(sx - i * 7), Math.round(sy + 22 + i * 1.6), 3, 1);
  }
  g.drawImage(ship(team), Math.round(sx), Math.round(sy));

  wayDown(g, { x: lander.x, y: lander.y + 4 }, goal, t);
  // The chosen site pulses.
  g.strokeStyle = frame(t, 4, 2) ? "#ffd57d" : "#ffffff";
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(goal.x, goal.y, 52 + Math.sin(t * 7) * 3, 28 + Math.sin(t * 7) * 2, 0, 0, Math.PI * 2);
  g.stroke();

  const swing = Math.round(Math.sin((t / 1.6) * Math.PI * 2));
  at(g, P.openChute(team, swing), lander.x, lander.y - 50);
  at(g, P.engineLander(team, "off", frame(t, 3, 2)), lander.x + swing, lander.y - 56, 0.5, 0);

  ctx.drawImage(c, 0, 0, 320 * k, vh * k);
}

/** Low down: the sky warms, the site rises into view, the lander flies under the brake bar. */
function lowView(ctx, w, h, { team, site, t, brakedAt, barBottom }) {
  const S = closeScale(w, h);
  const aw = Math.ceil(w / S);
  const ah = Math.ceil(h / S);
  const [c, g] = surface("low", aw, ah);
  const q = span(t, ORBIT_UNTIL, BRAKE_SECONDS);
  skyAt(g, aw, ah, lerp(0.72, 0.1, easeOut(q)));

  if (t < 4) {
    const rise = easeOut(span(t, ORBIT_UNTIL, 3.4));
    at(g, ground(site, aw, ah, 0.55), 0, ah + Math.round((1 - rise) * GROUND * 0.7), 0, 1);
  } else {
    const rise = easeOut(span(t, 4, 5.2));
    at(g, ground(site, aw, ah, 0.55), 0, ah - Math.round(rise * 10), 0, 1);
    at(g, ground(site, aw, ah, 1), 0, ah + Math.round((1 - rise) * (GROUND + 70)), 0, 1);
  }

  // Rushing air, thinning out once the engine slows the fall.
  const braked = brakedAt !== null && brakedAt !== undefined && t >= brakedAt;
  const speed = braked ? 90 : 190;
  for (let i = 0; i < (braked ? 5 : 12); i++) {
    const y = ah - ((t * speed + jitter(i) * ah * 2) % (ah + 30));
    at(g, streak(i % 3), 8 + jitter(i + 40) * (aw - 16), y);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, 0, 0, aw * S, ah * S);

  // The lander, in whole screen pixels: half size where the bar leaves little room.
  const size = h - barBottom >= 270 ? 2 : 1;
  const [f, d] = surface("flyer", 130, 150);
  const since = braked ? t - brakedAt : -1;
  let engine = "off";
  if (braked) engine = since < 0.12 ? "spark" : since < 0.38 ? "burst" : since < 0.52 ? "fade" : frame(t, 12, 2) ? "low" : "fade";
  const swing = Math.round(Math.sin((t / 1.6) * Math.PI * 2));
  at(d, P.openChute(team, swing), 65, 58);
  at(d, P.engineLander(team, engine, frame(t, 3, 2)), 65 + swing * 2, 52, 0.5, 0);

  const low = Math.min(barBottom + 112 * size, h - 30);
  const high = Math.max(low, h - 26 * S - 14 * size);
  const bob = braked && since < 0.6 ? Math.sin((since / 0.6) * Math.PI) * 10 : 0;
  const x = Math.round(w / 2);
  const feet = Math.round(lerp(low, high, easeOut(q)) - bob * size);
  if (t > 3.6) shadow(ctx, x, Math.max(feet + 12, h - 22 * S), lerp(8, 24, span(t, 3.6, 6)) * S, span(t, 3.6, 6) * 0.8);
  // The feet are 108 art pixels down the flyer picture.
  ctx.drawImage(f, x - 65 * size, feet - 108 * size, 130 * size, 150 * size);
  if (braked) at(ctx, P.stamped(), Math.min(w - 50, x + 78 + 10 * size), feet - 30 * size, 0.5, 0.5, 2);
}

/**
 * One frame while the team brakes, t seconds (0..6) after the brake began.
 * brakedAt is the time this phone tapped BRAKE, or null. barBottom is where the game's
 * brake bar ends, in the same pixels as w and h. The game draws the bar on top.
 */
export function drawBrake(ctx, w, h, { team, site, t, brakedAt = null, barBottom = h * 0.38 + 70 }) {
  const state = { team, site, t, brakedAt, barBottom };
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (t < ORBIT_UNTIL + FADE) orbitView(ctx, w, h, state);
  if (t >= ORBIT_UNTIL) {
    ctx.globalAlpha = span(t, ORBIT_UNTIL, ORBIT_UNTIL + FADE);
    lowView(ctx, w, h, state);
    ctx.globalAlpha = 1;
  }
  const tag = P.siteTag(site);
  at(ctx, tag, w / 2, 8, 0.5, 0, 2);
  at(ctx, P.ladder(1 - span(t, 0, BRAKE_SECONDS) * 0.9), w - 6, 30, 1, 0, 1);
  ctx.restore();
}

// ---------- the ending ----------

/** Dust that rolls out sideways from both feet. */
function ring(g, site, x, y, age) {
  if (age < 0 || age > 0.75) return;
  const k = age / 0.75;
  g.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
  for (const side of [-1, 1]) {
    for (let i = 4; i >= 0; i--) {
      const reach = easeOut(k) * (14 + i * 14);
      const r = Math.max(3, Math.round((14 - i * 2) * Math.sin(Math.min(1, 0.2 + k * 1.2) * Math.PI * 0.75)));
      const art = (i % 2 ? P.deepDust : P.dust)(site, r, i + (side > 0 ? 20 : 10));
      at(g, art, x + side * (28 + reach), y + 1 - (i % 2) * 7 * k, 0.5, 0.72);
    }
  }
  g.globalAlpha = 1;
}

/** Low wisps pushed along the ground by the engine. */
function wash(g, site, x, y, t, strength) {
  for (let i = 0; i < 8; i++) {
    const k = (t * 2.2 + i / 8) % 1;
    const side = i % 2 ? 1 : -1;
    g.globalAlpha = strength * (1 - k);
    at(g, P.dust(site, 3 + Math.round(k * 5), i), x + side * (10 + k * 70), y - k * 6, 0.5, 0.7);
  }
  g.globalAlpha = 1;
}

/** The crash: a column of dust that mushrooms and falls, with rocks and parts thrown in arcs. */
function burst(g, site, x, y, age) {
  if (age < 0) return;
  if (age < 1.2) {
    const k = age / 1.2;
    g.globalAlpha = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
    for (let i = 0; i < 22; i++) {
      const up = easeOut(Math.min(1, k * 1.7)) * (18 + jitter(i) * 74) - Math.max(0, k - 0.5) ** 2 * 90;
      const out = (jitter(i + 9) - 0.5) * (30 + easeOut(k) * 130);
      const r = 5 + Math.round(jitter(i + 3) * 8 * (0.5 + Math.min(1, k * 2)));
      at(g, P.dust(site, r, i), x + out, y - up, 0.5, 0.6);
    }
    g.globalAlpha = 1;
  }
  for (let i = 0; i < 17; i++) {
    const side = i % 2 ? 1 : -1;
    const vx = side * (22 + jitter(i + 20) * 70);
    const vy = 85 + jitter(i + 31) * 110;
    const rest = y + 2 + jitter(i + 47) * 18;
    // Fall until it lands, then stay there.
    const landing = (vy + Math.sqrt(vy * vy + 4 * 150 * (rest - y))) / 300;
    const a = Math.min(age, landing);
    const piece = i < 12 ? P.chunk(site, i) : P.debris(i - 12);
    at(g, piece, x + vx * a, y - vy * a + 150 * a * a, 0.5, 0.5);
  }
}

function smokeColumn(g, x, y, t, n, seed) {
  for (let i = 0; i < n; i++) {
    const k = (t * 0.55 + i / n + jitter(seed)) % 1;
    g.globalAlpha = (1 - k) * 0.9;
    at(g, P.smoke(3 + Math.round(k * 7), i + seed), x + Math.sin(k * 5 + seed) * 5 + k * 12, y - k * 56, 0.5, 0.5);
  }
  g.globalAlpha = 1;
}

/** A wall of dust that sweeps in (p 0..0.5) and thins away (p 0.5..1). */
function curtain(g, site, w, h, p) {
  const cols = Math.ceil(w / 30) + 2;
  const rows = Math.ceil(h / 30) + 2;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const n = j * cols + i;
      const place = (i + jitter(n) * 1.5) / (cols + 1);
      const arrive = place * 0.34;
      const leave = 0.52 + place * 0.28 + jitter(n + 5) * 0.08;
      const grow = span(p, arrive, arrive + 0.16) * (1 - span(p, leave, leave + 0.16));
      if (grow <= 0) continue;
      const art = (jitter(n + 8) < 0.45 ? P.deepDust : P.dust)(site, 18 + (n % 3) * 6, (n % 7) + 60);
      const size = 0.35 + 0.75 * grow;
      g.globalAlpha = Math.min(1, grow * 1.6);
      at(g, art, i * 30 - 14 + (p - 0.5) * 40 + jitter(n + 2) * 14, j * 30 - 12 + jitter(n + 3) * 14, 0.5, 0.5, size);
    }
  }
  g.globalAlpha = 1;
}

function softScene(g, aw, ah, s) {
  const { t, team, site, suit, who, accuracy } = s;
  const x = Math.round(aw / 2);
  const gy = ah - Math.round(GROUND * 0.42); // where the foot pads rest
  skyAt(g, aw, ah, 0.08);
  at(g, ground(site, aw, ah, 1), 0, ah, 0, 1);

  const drop = easeIn(span(t, 0.3, 0.6));
  const hover = easeOut(span(t, 0, 0.3)) * 6;
  const feet = Math.round(lerp(gy - 48 - hover, gy, drop));
  shadow(g, x, gy + 1, lerp(14, 32, span(t, 0, 0.6)), span(t, 0, 0.6));

  if (t > 0.28 && t < 0.62) wash(g, site, x, gy, t, span(t, 0.28, 0.45));
  // The chute lets go and climbs out of the picture.
  if (t < 0.75) {
    const step = Math.min(3, Math.floor(span(t, 0, 0.5) * 4));
    at(g, t < 0.05 ? P.openChute(team, 0) : P.releasedChute(team, step), x + t * 70, feet - 50 - easeIn(span(t, 0, 0.75)) * (feet + 30));
  }
  let lander;
  if (t < 0.6) lander = P.engineLander(team, ["on0", "on1", "on2"][frame(t, 14, 3)], frame(t, 6, 2));
  else if (t < 0.92) lander = P.squatLander(team, [3, 2, 0, 1, 0][Math.min(4, Math.floor((t - 0.6) / 0.065))]);
  else if (t < 1.2) lander = P.engineLander(team, "off", frame(t, 3, 2));
  else lander = P.hatchLander(team, Math.min(3, Math.floor((t - 1.2) / 0.07)));
  g.drawImage(lander, x - 32, feet - 55);
  ring(g, site, x, gy, t - 0.6);

  // The flag, then you: out of the hatch, a squash, and a cheer.
  const stand = x - 52;
  if (t > 1.9) {
    const open = Math.min(2, Math.floor((t - 1.9) / 0.1));
    at(g, P.flag(team, open, frame(t, 5, 2)), stand - 24, gy + 7, 3 / 30, 1);
  }
  if (t > 1.4) {
    const k = span(t, 1.4, 1.75);
    const hx = lerp(x + 9, stand, k);
    const hy = lerp(gy - 22, gy + 9, k) - Math.sin(k * Math.PI) * 30;
    let pose = k < 1 ? (k < 0.12 ? "crouch" : "leap") : t < 1.9 ? "crouch" : frame(t - 1.9, 5, 2) ? "cheer" : "leap";
    const hop = pose === "leap" && k >= 1 ? 7 : 0;
    shadow(g, hx, gy + 9, 9, k);
    at(g, P.astronaut(suit, who, team, pose), hx, hy - hop + 2, 0.5, 1);
    if (t > 2 && t < 2.6) {
      for (const [dx, dy, at0] of [[-20, -34, 2], [24, -40, 2.18]]) {
        if (t > at0 && frame(t - at0, 8, 2) === 0) at(g, P.sparkle(), stand + dx, gy + dy, 0.5, 0.5);
      }
    }
  }

  if (t > 0.9) {
    const k = span(t, 0.9, 1.25);
    const bounce = k < 0.65 ? easeIn(k / 0.65) : 1 - Math.sin(((k - 0.65) / 0.35) * Math.PI) * 0.16;
    const top = Math.round(lerp(-34, Math.max(8, gy - 128), bounce));
    at(g, P.plate(true), x, top, 0.5, 0);
    if (t > 1.3) at(g, P.meter(accuracy, true), x, top + 31, 0.5, 0);
  }
}

function crashScene(g, aw, ah, s) {
  const { t, team, site, suit, who } = s;
  const x = Math.round(aw / 2);
  const gy = ah - Math.round(GROUND * 0.42);
  skyAt(g, aw, ah, 0.08);
  at(g, ground(site, aw, ah, 1), 0, ah, 0, 1);

  const hit = t >= 0.6;
  if (hit) {
    const step = Math.min(3, 1 + Math.floor((t - 0.6) / 0.12));
    at(g, P.cracks(site, step), x, gy + 2, 0.5, 0.5);
    at(g, P.crater(site, t < 0.72 ? 1 : 2), x, gy + 2, 0.5, 0.5);
  } else shadow(g, x, gy + 1, lerp(14, 34, span(t, 0, 0.6)), span(t, 0, 0.6));

  if (!hit) {
    // Too fast, already tipping.
    const drop = easeIn(span(t, 0.22, 0.6));
    const centre = lerp(gy - 78, gy - 16, drop);
    const lean = t < 0.3 ? 0 : t < 0.45 ? 7 : 14;
    if (t <= 0.12) at(g, P.openChute(team, 1), x + 6, centre - 20);
    else at(g, P.tornChute(team), x + 6 + span(t, 0.12, 0.6) * 30, centre - 22 - span(t, 0.2, 0.6) * 30);
    if (t < 0.3) g.drawImage(P.engineLander(team, frame(t, 10, 2) ? "cough0" : "cough1", 1), x - 32, centre - 30);
    else at(g, P.tipped(team, lean), x, centre, 0.5, 0.5);
    if (t > 0.34) {
      for (const dx of [-26, -9, 12, 28]) at(g, streak(1), x + dx, centre - 40 - jitter(dx) * 8);
    }
  } else {
    // The wreck settles into the crater.
    const settle = span(t, 0.9, 1.1);
    const centre = lerp(gy - 14, gy - 20, Math.sin(settle * Math.PI) * 0.6);
    const spark = t > 1.6 && frame(t, 9, 3) ? frame(t, 9, 3) : 0;
    if (t >= 0.8) at(g, P.brokenLeg(), x - 32, gy + 15, 0.5, 0.5);
    at(g, P.tipped(team, 20, true, spark), x + 4, centre, 0.5, 0.5);
    if (frame(t, 3, 2)) {
      g.fillStyle = "#ee7b6855";
      g.beginPath();
      g.arc(x + 19, centre - 29, 8, 0, Math.PI * 2);
      g.fill();
    }
    // The near lip of the crater hides the foot of the wreck.
    const lip = P.crater(site, t < 0.72 ? 1 : 2);
    g.drawImage(lip, 0, 33, 128, 15, x - 64, gy + 2 - 24 + 33, 128, 15);
    burst(g, site, x, gy, t - 0.6);
    if (t > 1.4) {
      // The torn chute floats down over one side.
      const k = easeOut(span(t, 1.4, 1.95));
      const cx = x + 48 + Math.sin(k * 7) * 8 * (1 - k);
      if (k < 0.8) at(g, P.tornChute(team), cx, lerp(-6, gy - 14, k / 0.8));
      else at(g, P.drapedChute(team, k < 1 ? 0 : 1), x + 50, gy + 17);
    }
    if (t > 1.6) {
      smokeColumn(g, x - 16, gy - 34, t - 1.6, 5, 1);
      smokeColumn(g, x + 18, gy - 26, t - 1.6, 4, 2);
    }
    if (t > 1.7) {
      // You, at the side of the wreck, seeing stars.
      const rise = easeOut(span(t, 1.7, 1.95));
      const hx = x - 68;
      const hy = gy + 8 + Math.round((1 - rise) * 12);
      const pose = t > 2.3 ? "alive" : frame(t, 4, 2) ? "dazed" : "daze2";
      shadow(g, hx, gy + 9, 10, rise);
      const you = P.astronaut(suit, who, team, pose);
      at(g, you, hx, hy, 0.5, 1);
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + (i * Math.PI * 2) / 3;
        at(g, P.star(), hx + Math.cos(a) * 15, hy - 31 + Math.sin(a) * 4, 0.5, 0.5);
      }
    }
  }

  if (t > 0.9) {
    const k = span(t, 0.9, 1.05);
    const shake = t < 1.3 ? Math.round(Math.sin(t * 70) * 2) : 0;
    const top = Math.round(lerp(-48, Math.max(7, gy - 132), easeIn(k)));
    g.save();
    g.translate(x + shake, top + 20);
    g.rotate(-0.06);
    at(g, P.plate(false), 0, 0, 0.5, 0.5);
    g.restore();
    if (t > 1.3) at(g, P.digging(), x, top + 45, 0.5, 0);
  }
}

/**
 * One frame of the ending, t seconds (0..3) after the result arrives.
 * `soft` and `accuracy` are the server's touchdown event; `suit` and `who` are this
 * player's astronaut, as for walkSprite. From CLEARING_FROM on, only the thinning dust
 * is drawn: draw the Mars view underneath first.
 */
export function drawEnding(ctx, w, h, { team, site, soft, accuracy = soft ? 0.8 : 0.3, t, suit = "white", who = { kind: "grin" } }) {
  const S = closeScale(w, h);
  const aw = Math.ceil(w / S);
  const ah = Math.ceil(h / S);
  const [c, g] = surface("ending", aw, ah);
  if (t < CLEARING_FROM) {
    // The crash shakes the whole picture.
    if (!soft && t >= 0.6 && t < 1.0) {
      const power = (1 - span(t, 0.6, 1.0)) * 5;
      g.translate(Math.round(Math.sin(t * 90) * power), Math.round(Math.cos(t * 71) * power));
    }
    (soft ? softScene : crashScene)(g, aw, ah, { t, team, site, suit, who, accuracy });
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!soft && t >= 0.6 && t < 0.68) {
      const flash = g.createRadialGradient(aw / 2, ah - 24, 4, aw / 2, ah - 24, aw * 0.75);
      flash.addColorStop(0, "#fffbe8");
      flash.addColorStop(0.45, "#ffb347dd");
      flash.addColorStop(1, "#c2421c55");
      g.fillStyle = flash;
      g.fillRect(0, 0, aw, ah);
    }
  }
  if (t > 2.6) curtain(g, site, aw, ah, span(t, 2.6, ENDING_SECONDS));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, 0, 0, aw * S, ah * S);
  ctx.restore();
}

/**
 * Draw every piece once, a frame at a time, so none is built in the middle of the animation.
 * Call it when the landing stage begins, with the size of the phone's view.
 */
export function prepare(w, h, { team, suit, who }) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  const jobs = [];
  for (const site of ["ice", "plain", "ridge"]) {
    for (const t of [0, 2.4, 4.2]) jobs.push(() => drawBrake(ctx, w, h, { team, site, t, brakedAt: t > 4 ? 4 : null }));
    for (const soft of [true, false]) {
      for (const t of [0.1, 0.35, 0.55, 0.65, 0.75, 0.88, 1.0, 1.15, 1.25, 1.35, 1.45, 1.6, 1.95, 2.1, 2.4, 2.7, 2.9]) {
        jobs.push(() => drawEnding(ctx, w, h, { team, site, soft, t, suit, who }));
      }
    }
  }
  const next = () => {
    const job = jobs.shift();
    if (!job) return;
    job();
    setTimeout(next, 16);
  };
  next();
}
