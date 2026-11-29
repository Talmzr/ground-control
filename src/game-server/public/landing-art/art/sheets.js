// Review sheets for the landing art, saved as the pictures in docs/design/landing/.

import { C, Pix, textWidth, writeText } from "../../ship/art/pixels.js";
import { testFace } from "../../common/head.js";
import { M } from "../../mars-drafts/art/pieces.js";
import * as P from "./pieces.js";
import { site as ground, sky } from "./scenes.js";
import { card } from "../../stage-drafts/art/landing.js";
import { CLEARING_FROM, drawBrake, drawEnding } from "./timeline.js";

export const SIZES = { "storyboard-soft": [1600, 1650], "storyboard-crash": [1600, 1650], pieces: [1600, 2080], sites: [1600, 1500] };

export const demo = { suit: "yellow", who: { image: testFace() } };
const SITE_NAMES = { ice: "ICE CRATER", plain: "FLAT PLAIN", ridge: "RIDGE" };

function label(ctx, text, x, y, scale = 2, color = "#e8e3db", { align = "centre" } = {}) {
  const p = new Pix(textWidth(text) + 4, 11, -2, -2);
  const w = textWidth(text);
  writeText(p, text, w / 2, 3.5, color);
  // The pixel font has no full stop: paint one where each belongs.
  [...text].forEach((ch, i) => ch === "." && p.rect(textWidth(text.slice(0, i)) + 1, 6, 1, 1, color));
  const left = align === "left" ? x : x - (w * scale) / 2;
  ctx.drawImage(p.canvas(), Math.round(left - 2 * scale), Math.round(y - 5.5 * scale), p.width * scale, p.height * scale);
}

function section(ctx, title, y, width) {
  label(ctx, title, 62, y, 3, "#ffd57d", { align: "left" });
  ctx.fillStyle = "#2b3145";
  ctx.fillRect(30, y - 2, 20, 3);
  const from = 62 + textWidth(title) * 3 + 20;
  ctx.fillRect(from, y - 2, width - 30 - from, 3);
}

function heading(ctx, title, subtitle) {
  label(ctx, title, 40, 52, 8, "#ffffff", { align: "left" });
  label(ctx, subtitle, 40, 108, 3, "#adb9bd", { align: "left" });
}

/** The brake bar as the phone draws it (play/view.js), so the storyboard shows the real screen. */
function brakeBar(ctx, w, h, t) {
  const phase = (t % 1.6) / 1.6;
  const pos = phase < 0.5 ? phase * 2 : 2 - phase * 2;
  const x0 = 20;
  const bw = w - 40;
  const y = Math.round(h * 0.38);
  const box = (x, by, bwidth, bh, color) => ((ctx.fillStyle = color), ctx.fillRect(Math.round(x), by, Math.round(bwidth), bh));
  box(x0 - 4, y - 4, bw + 8, 64, C.ink);
  box(x0, y, bw, 56, "#3a1b1b");
  box(x0 + 0.275 * bw, y, 0.45 * bw, 56, C.green[0]);
  box(x0 + 0.45 * bw, y, 0.1 * bw, 56, C.green[1]);
  box(x0 + pos * bw - 4, y - 14, 8, 84, "#ffffff");
  box(x0 + pos * bw - 1, y - 14, 2, 84, C.ink);
  label(ctx, "BRAKE IN THE GREEN", w / 2, y - 40, 2, "#ffffff");
}

/** One phone view of the landing at a moment: {brake: t} or {end: t}. */
export function view(canvas, moment, { team = "red", site = "plain", soft = true, brakedAt = 3.7, suit = demo.suit, who = demo.who } = {}) {
  const ctx = canvas.getContext("2d");
  const { width: w, height: h } = canvas;
  ctx.imageSmoothingEnabled = false;
  if (moment.brake !== undefined) {
    const barBottom = Math.round(h * 0.38) + 70;
    drawBrake(ctx, w, h, { team, site, t: moment.brake, brakedAt: moment.brake >= brakedAt ? brakedAt : null, barBottom });
    brakeBar(ctx, w, h, moment.brake);
    return;
  }
  if (moment.end >= CLEARING_FROM) {
    // Under the clearing dust: Mars.
    const mars = M.ground("near");
    const k = Math.max(w / mars.width, h / mars.height);
    ctx.drawImage(mars, (w - mars.width * k) / 2, (h - mars.height * k) / 2, mars.width * k, mars.height * k);
  }
  drawEnding(ctx, w, h, { team, site, soft, accuracy: soft ? 0.82 : 0.31, t: moment.end, suit, who });
}

function phone(ctx, x, y, moment, options, caption) {
  const c = document.createElement("canvas");
  c.width = 376;
  c.height = 420;
  view(c, moment, options);
  ctx.fillStyle = "#2b3145";
  ctx.fillRect(x - 5, y - 5, 386, 430);
  ctx.drawImage(c, x, y);
  label(ctx, caption, x + 188, y + 446, 2);
}

function storyboard(ctx, W, soft) {
  heading(ctx, soft ? "SOFT LANDING" : "CRASH", soft ? "FROM ORBIT TO A CHEER - THEN THE DUST CLEARS TO MARS" : "FROM ORBIT TO A WRECK - THEN THE DUST CLEARS TO MARS");
  const options = soft ? { team: "red", site: "plain", soft } : { team: "blue", site: "ice", soft, suit: "pink" };
  section(ctx, "WHILE BRAKING - 6 SECONDS", 160, W);
  [[{ brake: 0.5 }, "0.5 S - OVER THE PLANET"], [{ brake: 1.8 }, "1.8 S - DOWN THE DOTTED PATH"], [{ brake: 3.2 }, "3.2 S - THE SITE RISES"], [{ brake: 5.2 }, "5.2 S - BRAKED"]]
    .forEach(([m, c], i) => phone(ctx, 24 + i * 392, 192, m, options, c));
  section(ctx, "THE ENDING - 3 SECONDS", 690, W);
  const shots = soft
    ? [[0.15, "THE CHUTE LETS GO"], [0.48, "FINAL DROP"], [0.78, "CONTACT"], [1.12, "THE PLATE DROPS IN"], [1.6, "HATCH OPEN - YOU HOP OUT"], [2.15, "CHEER AND FLAG"], [2.74, "DUST SWEEPS IN"], [2.9, "AND CLEARS TO MARS"]]
    : [[0.2, "THE CHUTE TEARS"], [0.5, "TOO FAST"], [0.64, "IMPACT"], [0.86, "DUST AND ROCKS"], [1.2, "CRASH!"], [1.78, "THE CHUTE COMES DOWN"], [2.45, "STILL ALIVE"], [2.9, "THE DUST CLEARS TO MARS"]];
  shots.forEach(([t, c], i) => phone(ctx, 24 + (i % 4) * 392, 722 + Math.floor(i / 4) * 462, { end: t }, options, `${t.toFixed(1)} - ${c}`));
}

/** A row of pieces on a panel, each at `scale` with a caption. */
function row(ctx, y, height, items, { scale = 2, panel = "#171b29", ink = "#e8e3db", width = 1520 } = {}) {
  ctx.fillStyle = panel;
  ctx.fillRect(40, y, width, height);
  const step = width / items.length;
  items.forEach(([art, caption], i) => {
    const k = Math.min(scale, (step - 8) / art.width, (height - 28) / art.height);
    ctx.drawImage(art, Math.round(40 + i * step + (step - art.width * k) / 2), Math.round(y + (height - 22 - art.height * k) / 2), art.width * k, art.height * k);
    label(ctx, caption, 40 + i * step + step / 2, y + height - 12, 2, ink);
  });
}

function pieces(ctx, W) {
  heading(ctx, "LANDING PIECES", "EVERY NEW DRAWING - BUILT ON THE LANDING STAGE DESIGN");
  section(ctx, "ENGINE AND TOUCHDOWN", 160, W);
  row(ctx, 182, 190, [["off", "GLIDING"], ["on0", "ENGINE"], ["on2", "ENGINE"], ["spark", "SPARK"], ["burst", "BRAKE BURST"], ["low", "LOW FLAME"], ["cough0", "COUGHING"]].map(([e, c]) => [P.engineLander("red", e), c]));
  row(ctx, 380, 190, [[P.squatLander("blue", 3), "LEGS BENT"], [P.squatLander("blue", 1), "REBOUND"], [P.hatchLander("blue", 0), "LIT"], [P.hatchLander("blue", 1), "HATCH HALF"], [P.hatchLander("blue", 2), "HATCH OPEN"], [P.hatchLander("blue", 3), "LADDER"]]);
  row(ctx, 578, 220, [[P.tipped("green", 7), "TIPPING"], [P.tipped("green", 14), "TIPPING"], [P.tipped("green", 20, true), "WRECKED"], [P.tipped("green", 20, true, 1), "SPARKING"], [P.brokenLeg(), "SNAPPED LEG"], [P.crater("plain"), "CRATER"], [P.crater("ice"), "BROKEN ICE"]]);

  section(ctx, "PARACHUTE", 838, W);
  row(ctx, 860, 190, [[P.openChute("red", -1), "SWING"], [P.openChute("red", 1), "SWING"], [P.releasedChute("red", 1), "RELEASED"], [P.releasedChute("red", 2), "FOLDING"], [P.releasedChute("red", 3), "GONE"], [P.tornChute("blue"), "TORN"], [P.drapedChute("blue", 0), "FALLING"], [P.drapedChute("blue", 1), "DRAPED"]]);

  section(ctx, "DUST AND WRECKAGE", 1090, W);
  row(ctx, 1112, 130, [
    [P.dust("plain", 12, 1), "RUST DUST"], [P.dust("ridge", 12, 4), "RIDGE DUST"], [P.dust("ice", 12, 2), "ICE DUST"], [P.smoke(10, 3), "SMOKE"],
    [P.chunk("plain", 3), "ROCK"], [P.chunk("ice", 3), "ICE"], [P.debris(0), "BOLT"], [P.debris(1), "FOIL"], [P.debris(2), "PANEL"], [P.debris(3), "FOOT"], [P.star(), "STAR"], [P.cracks("plain", 3), "CRACKS"],
  ], { scale: 3, panel: "#824540" });

  section(ctx, "PLATES AND MARKS", 1282, W);
  row(ctx, 1304, 140, [[P.plate(true), "SOFT"], [P.plate(false), "CRASH"], [P.meter(0.82, true), "TEAM BRAKE"], [P.digging(), "SECOND LINE"]], { scale: 2.5 });
  row(ctx, 1452, 190, [[P.stamped(), "AFTER YOUR TAP"], [P.siteTag("ice"), "SITE TAG"], [P.siteTag("plain"), "SITE TAG"], [P.siteTag("ridge"), "SITE TAG"], [P.ladder(0.7), "HEIGHT"], [P.flag("red", 0), "FLAG"], [P.flag("red", 2), "RED"], [P.flag("blue", 2), "BLUE"], [P.flag("green", 2, 1), "GREEN"]]);

  section(ctx, "YOUR ASTRONAUT", 1682, W);
  const poses = [["crouch", "CROUCH"], ["leap", "LEAP"], ["cheer", "CHEER"], ["dazed", "DAZED"], ["daze2", "DAZED"], ["alive", "STILL ALIVE"]];
  row(ctx, 1704, 170, poses.map(([p, c]) => [P.astronaut(demo.suit, demo.who, "red", p), c]), { scale: 4, panel: "#cbc4b9", ink: "#15141b" });
  row(ctx, 1880, 170, poses.map(([p, c]) => [P.astronaut("teal", { kind: "flat" }, "green", p), `${c} - NO SELFIE`]), { scale: 4, panel: "#cbc4b9", ink: "#15141b" });
}

function sites(ctx, W) {
  heading(ctx, "THE THREE SITES", "FROM THE DESIGN ON LANDING PNG TO THE TOUCHDOWN VIEW");
  ["ice", "plain", "ridge"].forEach((kind, i) => {
    const y = 160 + i * 440;
    section(ctx, SITE_NAMES[kind], y, W);
    const composite = (size, crater = false) => {
      const c = document.createElement("canvas");
      c.width = 188;
      c.height = 130;
      const g = c.getContext("2d");
      g.drawImage(sky(188), 0, -(560 - 130) + 14);
      g.drawImage(ground(kind, 188, 130, size), 0, 0);
      if (crater) {
        g.drawImage(P.crater(kind), 30, 130 - 46);
        g.drawImage(P.tipped("red", 20, true), 50, 130 - 86);
      } else if (size === 1) g.drawImage(P.engineLander("red"), 62, 130 - 24 - 55);
      return c;
    };
    // The site card from landing.png, then the new views drawn from it.
    ctx.drawImage(P.once(`sheet-card-${kind}`, () => card(kind, "red")), 40, y + 30, 128 * 3, 84 * 3);
    label(ctx, "ON LANDING.PNG", 40 + 192, y + 300, 2);
    [[composite(0.55), "ON THE WAY DOWN"], [composite(1), "TOUCHDOWN"], [composite(1, true), "AFTER A CRASH"]].forEach(([c, caption], k) => {
      const x = 450 + k * 376;
      ctx.drawImage(c, x, y + 30, 188 * 1.93, 130 * 1.93);
      label(ctx, caption, x + 181, y + 300, 2);
    });
  });
}

export function render(canvas, name) {
  const [w, h] = SIZES[name];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#0b0e17";
  ctx.fillRect(0, 0, w, h);
  if (name === "pieces") return pieces(ctx, w);
  if (name === "sites") return sites(ctx, w);
  storyboard(ctx, w, name === "storyboard-soft");
}
