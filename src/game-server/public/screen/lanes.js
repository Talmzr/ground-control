// One team's lane on the big screen: whatever stage that team is in.
// Lane coordinates: 640 x 970, the top 56 are the header. `g` holds everything a scene needs:
// { ctx, t (seconds), team (state), lane (effects), crew (interpolated players), ship, px }.

import { drawShip } from "/ship/ship-render.js";
import { C, TEAM, asteroid, bar, blit, cached, drawCharacter, drawHead, flag, flame, ground, lander, module, panel, rocket, sprite, stars, text } from "./art.js";

export const LW = 640;
export const LH = 970;
const TOP = 56;
const STAGE_NAME = { draw: "TEAM DRAW", launch: "LAUNCH", flight: "FLIGHT", landing: "LANDING", base: "BASE", done: "FINISHED" };
const SITE_NAME = { ice: "ICE CRATER", plain: "FLAT PLAIN", ridge: "RIDGE" };
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const ordinal = (n) => ["1ST", "2ND", "3RD"][n - 1] ?? `${n}TH`;

export function drawLane(g, shownStage) {
  const { ctx, team, lane, t } = g;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, LW, LH);
  ctx.clip();
  if (lane.shakeUntil > t) ctx.translate(Math.round(Math.sin(t * 90) * 6), Math.round(Math.cos(t * 70) * 4));
  ({ launch, flight, landing, base, done: base }[shownStage] ?? (() => {}))(g);
  ctx.restore();
  header(g, shownStage);
  effects(g);
  banner(g);
}

function header({ ctx, team }, stage) {
  const tm = TEAM[team.id];
  ctx.fillStyle = tm.dark;
  ctx.fillRect(0, 0, LW, TOP);
  ctx.fillStyle = tm.color;
  ctx.fillRect(0, 0, LW, TOP - 8);
  text(ctx, `${tm.name} TEAM`, 18, 24, 4, "#ffffff", "left");
  text(ctx, STAGE_NAME[stage] ?? "", LW - 18, 24, 4, "#ffffff", "right");
  if (team.boosted) text(ctx, "BOOST!", LW / 2 + 40, 24, 3, C.amber[1]);
}

// ---------- 1 Launch ----------

const ART = 4; // screen pixels per art pixel in the launch and landing scenes
const PAD_Y = 864; // the rocket sprite has 6 empty rows under the nozzle; the pad top is at 840

const sky = () => sprite("sky", 160, 243, (p) => {
  const bands = ["#3f6fae", "#4a7fbd", "#5a90c9", "#6aa2d4", "#7db4de", "#94c6e6", "#acd6ec", "#c4e3f0"];
  bands.forEach((c, i) => p.rect(0, i * 26, 160, 27, c));
});
const pad = () => sprite("pad", 160, 243, (p) => {
  p.rect(0, 200, 160, 43, "#4c4f57").rect(0, 200, 160, 2, "#6e727b");
  for (let x = 0; x < 160; x += 8) p.rect(x, 206 + (x % 16 ? 3 : 0), 4, 1, "#3d4047");
  p.rect(56, 196, 48, 6, C.steel[2]).rect(56, 196, 48, 2, C.steel[1]); // pad
  // The tower: a lattice with an arm.
  p.rect(108, 90, 3, 108, C.accentLo).rect(120, 90, 3, 108, C.accentLo);
  for (let y = 92; y < 196; y += 8) p.line(110, y, 121, y + 8, C.accent).line(121, y, 110, y + 8, C.accent);
  p.rect(90, 120, 20, 3, C.accentLo).rect(104, 86, 22, 5, C.dark[0]);
  p.rect(115, 80, 2, 6, C.steel[1]).rect(114, 78, 4, 2, C.red[1]);
  p.outline(C.ink);
});

function launch({ ctx, team, lane, t }) {
  const lifting = lane.liftoff !== null ? t - lane.liftoff : -1;
  const fuel = lifting >= 0 ? 1 : team.fuel / 100;
  ctx.drawImage(stars(160, 243, 7), 0, TOP, 640, 972);
  ctx.globalAlpha = clamp01(1 - fuel * 0.8 - Math.max(0, lifting) * 0.3);
  ctx.drawImage(sky(), 0, TOP, 640, 972);
  ctx.globalAlpha = 1;
  ctx.drawImage(pad(), 0, TOP, 640, 972);

  const rise = lifting >= 0 ? 30 * lifting + 220 * lifting * lifting : 0;
  const shiver = lane.fuelUp > t ? Math.round(Math.sin(t * 60) * 2) : 0;
  const x = 320 + shiver;
  const y = PAD_Y - rise;
  if (lifting >= 0) flame(ctx, x, y - 26, ART, 18 + 8 * Math.min(1, lifting), t);
  blit(ctx, rocket(team.id), x, y, ART, 0.5, 1);
  if (lifting >= 0 || fuel > 0.6) smoke(ctx, t, lifting >= 0 ? 1 + lifting : (fuel - 0.6) * 1.5);

  bar(ctx, 560, 150, 40, 600, 0, C.amber[0]); // frame, then a vertical fill
  ctx.fillStyle = fuel >= 1 ? C.green[1] : C.amber[0];
  const h = Math.round(600 * fuel);
  ctx.fillRect(560, 750 - h, 40, h);
  text(ctx, "FUEL", 580, 125, 3);
  text(ctx, `${Math.floor(fuel * 100)}%`, 580, 780, 3);
  if (lifting < 0 && Math.floor(t * 2) % 2 === 0) text(ctx, "SHAKE!", 270, 150, 8, C.amber[1]);
}

function smoke(ctx, t, amount) {
  ctx.fillStyle = "#e6e3dcd0";
  for (let i = 0; i < 14 * Math.min(1, amount); i++) {
    const side = i % 2 ? 1 : -1;
    const age = (t * 0.7 + i * 0.137) % 1;
    const s = Math.round(10 + age * 26 * Math.min(2, amount));
    ctx.fillRect(Math.round(320 + side * (30 + age * 160 * Math.min(2, amount)) - s / 2), Math.round(PAD_Y - 28 - age * 30 - s / 2), s, s);
  }
}

// ---------- 2 Flight ----------

const S = 0.38; // screen pixels per ship world unit
const SHIP_X = (LW - 960 * S) / 2;
const SHIP_Y = LH - 1680 * S - 4;
const ZONE_TOP = 130;
const ZONE_BOTTOM = SHIP_Y + 300 * S; // asteroid y = 1 lands on the front of the ship
export const laneToScreen = (x, y) => ({ x: x * LW, y: ZONE_TOP + y * (ZONE_BOTTOM - ZONE_TOP) });

function blueprint(data) {
  return cached("blueprint", () => {
    const c = document.createElement("canvas");
    c.width = 480;
    c.height = 840;
    const g = c.getContext("2d");
    g.scale(0.5, 0.5);
    drawShip(g, data);
    return c;
  });
}
const stripes = (ctx) => cached("stripes", () => {
  const c = document.createElement("canvas");
  c.width = c.height = 24;
  const g = c.getContext("2d");
  g.fillStyle = "#e8483a";
  for (let i = -24; i < 48; i += 12) {
    g.beginPath();
    g.moveTo(i, 0); g.lineTo(i + 6, 0); g.lineTo(i + 30, 24); g.lineTo(i + 24, 24);
    g.fill();
  }
  return ctx.createPattern(c, "repeat");
});

function flight(g) {
  const { ctx, team, lane, t, crew, ship } = g;
  const speed = 60 + team.hull;
  const off = (t * speed) % 972;
  const field = stars(160, 243, 11);
  ctx.drawImage(field, 0, TOP + off - 972, 640, 972);
  ctx.drawImage(field, 0, TOP + off, 640, 972);

  const engineers = crew.filter((c) => c.p.role === "engineer");
  const bob = Math.round(Math.sin(t * 1.5) * 3);
  ctx.save();
  ctx.translate(SHIP_X, SHIP_Y + bob);
  ctx.scale(S, S);
  if (ship.art) {
    // The renderer paints its own still space backdrop first; skip it so our scrolling stars show.
    // shortcut: matches the backdrop by its rectangle; ask the ship art for a `space: false` option instead.
    const drawImage = ctx.drawImage;
    ctx.drawImage = function (img, ...a) {
      if (ship.space && a.length === 4 && a[0] === ship.space.left && a[1] === ship.space.top) return;
      return drawImage.call(this, img, ...a);
    };
    try {
      ship.art.draw(ctx, {
        scale: S * g.px, time: t, alarm: new Set(team.faults), names: false,
        players: engineers.map((c) => ({ x: c.x, y: c.y, color: TEAM[team.id].color, name: "", moving: c.moving })),
      });
    } finally {
      delete ctx.drawImage;
    }
  } else if (ship.data) {
    for (const th of ship.data.thrusters) {
      const bottom = Math.max(...th.map((q) => q[1]));
      const xs = th.filter((q) => q[1] >= bottom - 2).map((q) => q[0]);
      flame(ctx, (Math.min(...xs) + Math.max(...xs)) / 2, bottom, 8, 9, t, xs[0]);
    }
    ctx.drawImage(blueprint(ship.data), 0, 0, 960, 1680);
    ctx.strokeStyle = TEAM[team.id].color;
    ctx.lineWidth = 7;
    for (const h of ship.data.hull) {
      ctx.beginPath();
      h.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
    }
    ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 8);
    ctx.fillStyle = stripes(ctx);
    for (const room of ship.data.rooms.filter((r) => team.faults.includes(r.id))) {
      ctx.beginPath();
      room.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Our own bigger figures on top: the ship art's crew is too small to read at this scale.
  for (const c of engineers) {
    const x = SHIP_X + c.x * S;
    const y = SHIP_Y + bob + c.y * S;
    drawCharacter(ctx, c.p, x, y, 1.2, TEAM[team.id].color, t, { moving: c.moving });
    if (c.p.holding && Math.floor(t * 6) % 2) text(ctx, "+", x + 12, y - 26, 3, C.amber[1]);
  }

  for (const a of lane.rocks.values()) {
    const kind = Number(a.id.slice(1)) % 3;
    const s = laneToScreen(a.x, a.y);
    blit(ctx, asteroid(kind), s.x, s.y, 3);
  }
  for (const c of crew.filter((c) => c.p.role === "gunner")) {
    const s = laneToScreen(c.ax, c.ay);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(Math.round(s.x) - 14, Math.round(s.y) - 1, 10, 3);
    ctx.fillRect(Math.round(s.x) + 5, Math.round(s.y) - 1, 10, 3);
    ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 14, 3, 10);
    ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) + 5, 3, 10);
    drawHead(ctx, c.p, s.x + 15, s.y - 15, 8, 0, TEAM[team.id].color);
  }

  bar(ctx, 20, 70, 280, 22, team.hull / 100, team.hull > 50 ? C.green[0] : C.red[0], "HULL");
  bar(ctx, 340, 70, 280, 22, team.distance / 100, C.blue[0], "DIST");
}

// ---------- 3 Landing ----------

const SITES = [
  { id: "ice", x: 220, y: 420, color: "#d6e3ec" },
  { id: "plain", x: 420, y: 540, color: "#cfa680" },
  { id: "ridge", x: 250, y: 680, color: "#8a5c4c" },
];
const planet = () => sprite("planet", 160, 243, (p) => {
  const cx = 80;
  const cy = 136;
  p.disc(cx, cy, 74, "#6a3c46");
  p.disc(cx - 4, cy - 5, 70, "#8a5352");
  for (let y = cy - 70; y < cy + 70; y += 9) p.rect(0, y, 160, 3, "#00000014");
  p.disc(cx - 22, cy - 26, 24, "#a8706066");
  p.disc(cx + 30, cy + 34, 16, "#5a323a88");
  p.outline("#d89a8080");
});

const parachute = (team) => sprite(`chute-${team}`, 36, 30, (p) => {
  p.disc(18, 12, 17, TEAM[team].color, 11).rect(0, 12, 36, 12, 0);
  for (let x = 6; x < 32; x += 12) p.rect(x, 2, 6, 10, "#ffffff");
  p.outline(C.ink);
  for (const x of [2, 12, 24, 34]) p.line(x, 12, 18, 29, "#e6ebec");
});

function landing(g) {
  const { ctx, team, lane, t } = g;
  ctx.drawImage(stars(160, 243, 21), 0, TOP, 640, 972);
  if (team.landing === "vote") {
    ctx.drawImage(planet(), 0, TOP, 640, 972);
    const best = Math.max(...team.votes);
    SITES.forEach((s, i) => {
      const lead = best > 0 && team.votes[i] === best;
      ctx.fillStyle = C.ink;
      ctx.fillRect(s.x - 26, s.y - 26, 52, 52);
      ctx.fillStyle = lead ? C.amber[1] : "#ffffff";
      ctx.fillRect(s.x - 23, s.y - 23, 46, 46);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 18, s.y - 18, 36, 36);
      text(ctx, team.votes[i], s.x, s.y + 1, 4, "#ffffff");
      text(ctx, SITE_NAME[s.id], s.x, s.y + 46, 3, lead ? C.amber[1] : "#ffffff");
    });
    text(ctx, "VOTE A SITE", 320, 140, 6, "#ffffff");
    text(ctx, Math.max(0, Math.ceil(10 - team.stageTime)), 320, 210, 8, C.amber[1]);
    return;
  }
  const surface = 830;
  ctx.drawImage(ground(team.site, 160, 40), 0, surface - 20, 640, 160);
  text(ctx, SITE_NAME[team.site] ?? "", 320, 940, 3);
  const size = team.crewCount || 1;
  if (team.landing === "brake") {
    const p = clamp01(Math.max((team.stageTime - team.landingAt) / 12, team.braked / size) * 0.92);
    const y = 470 + p * (surface - 470);
    if (p < 0.6) {
      blit(ctx, parachute(team.id), 320, y - 96, 4, 0.5, 1);
    } else flame(ctx, 320, y - 12, 4, 10, t);
    blit(ctx, lander(team.id), 320, y, 4, 0.5, 1);
    text(ctx, "BRAKE!", 320, 140, 8, Math.floor(t * 3) % 2 ? C.amber[1] : "#ffffff");
    text(ctx, `${team.braked}/${size} BRAKED`, 320, 205, 4);
    return;
  }
  const soft = lane.touch ? lane.touch.soft : true;
  const age = lane.touch ? t - lane.touch.t0 : 9;
  if (!soft) {
    ctx.fillStyle = "#3b2a26";
    ctx.beginPath();
    ctx.ellipse(320, surface + 8, 120, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  blit(ctx, lander(team.id), 320, surface + (soft ? 0 : 26), 4, 0.5, 1);
  if (age < 1.5) {
    ctx.fillStyle = "#d8c0a0c0";
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1;
      const s = 12 + age * 20;
      ctx.fillRect(320 + side * (40 + age * 120 + i * 6) - s / 2, surface - 10 - (i % 4) * 8, s, s);
    }
  }
  text(ctx, soft ? "SOFT LANDING!" : "CRASH! DIGGING OUT", 320, 160, soft ? 6 : 5, soft ? C.green[1] : C.red[1]);
}

// ---------- 4 Base (and done) ----------

const BS = (LH - TOP) / 1680;
const BX = (LW - 960 * BS) / 2;
const world = (x, y) => ({ x: BX + x * BS, y: TOP + y * BS });

function base(g) {
  const { ctx, team, lane, t, crew } = g;
  ctx.drawImage(ground(team.site, 160, 229), 0, TOP, 640, 916);
  const tm = TEAM[team.id];

  const l = world(480, 1400);
  blit(ctx, lander(team.id), l.x, l.y + 40, 3, 0.5, 1);
  for (const plot of team.plots) {
    const s = world(plot.x, plot.y);
    ctx.strokeStyle = plot.module === null ? "#ffffffcc" : tm.color;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(Math.round(s.x) - 30, Math.round(s.y) - 30, 60, 60);
    ctx.setLineDash([]);
  }
  for (const m of team.modules.filter((m) => !m.carrier)) {
    const s = world(m.x, m.y);
    blit(ctx, module(m.kind), s.x, s.y, 2);
  }
  const sorted = [...crew].sort((a, b) => a.y - b.y);
  for (const c of sorted) {
    const s = world(c.x, c.y);
    drawCharacter(ctx, c.p, s.x, s.y, 1.5, tm.color, t, { moving: c.moving });
  }
  for (const m of team.modules.filter((m) => m.carrier)) {
    const s = world(m.x, m.y);
    blit(ctx, module(m.kind), s.x, s.y - 30, 2);
  }

  if (team.stage !== "done") {
    const placed = team.modules.filter((m) => m.placed).length;
    panel(ctx, 20, 72, 250, 34, "#2a2c35");
    text(ctx, `MODULES ${placed}/${team.need}`, 32, 89, 3, "#ffffff", "left");
    return;
  }
  const f = world(480, team.plots[0]?.y ?? 320);
  blit(ctx, flag(team.id), f.x, f.y + 70, 4, 0.2, 1);
  fireworks(g);
  panel(ctx, 120, 76, 400, 100, "#15141bdd");
  text(ctx, ordinal(team.place ?? 0), 220, 126, 9, C.amber[1]);
  text(ctx, team.finish !== null ? clock(team.finish) : "", 400, 126, 7, "#ffffff");
}

function fireworks({ ctx, t, team }) {
  const colors = [TEAM[team.id].light, C.amber[1], "#ffffff"];
  for (let k = 0; k < 4; k++) {
    const cycle = t * 0.8 + k * 0.37;
    const n = Math.floor(cycle);
    const age = (cycle - n) * 1.5;
    const seed = Math.sin(n * 91.7 + k * 13.1) * 1000;
    const cx = 100 + (Math.abs(seed) % 440);
    const cy = 160 + (Math.abs(seed * 7) % 260);
    ctx.fillStyle = colors[(n + k) % 3];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 90 * Math.min(1, age);
      ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r + age * age * 30), 6, 6);
    }
  }
}

// ---------- Effects and banners ----------

function effects({ ctx, lane, t }) {
  lane.fx = lane.fx.filter((f) => t - f.t0 < 0.6);
  for (const f of lane.fx) {
    const age = t - f.t0;
    if (f.kind === "laser" && age < 0.15) {
      ctx.strokeStyle = "#ff6a5a";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(f.from.x, f.from.y);
      ctx.lineTo(f.x, f.y);
      ctx.stroke();
      ctx.strokeStyle = "#ffe0d0";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const r = 10 + age * 80;
    ctx.fillStyle = age < 0.2 ? "#ffe39a" : age < 0.4 ? "#f69a2e" : "#d2521f";
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + f.t0;
      ctx.fillRect(Math.round(f.x + Math.cos(a) * r) - 4, Math.round(f.y + Math.sin(a) * r) - 4, 8, 8);
    }
  }
}

function banner({ ctx, lane, t }) {
  const b = lane.banners.at(-1);
  if (!b || t - b.t0 > 2.4) return;
  const age = t - b.t0;
  const size = Math.round(Math.min(1, age * 8) * 8);
  if (!size) return;
  ctx.fillStyle = "#15141bdd";
  ctx.fillRect(0, 330, LW, 120);
  ctx.fillStyle = b.color;
  ctx.fillRect(0, 330, LW, 8);
  ctx.fillRect(0, 442, LW, 8);
  text(ctx, b.text, LW / 2, 390, b.text.length > 11 ? Math.min(size, 6) : size, b.color);
  if (b.sub) text(ctx, b.sub, LW / 2, 430, 3, "#ffffff");
}

export { STAGE_NAME, clock, ordinal };
