// The Mars map, drawn the same way for the big-screen lane and the phone: lane pixels, 640 x 970 for a
// world of 960 x 1680 units. Pictures only: a scene lists what stands where.

import { C, TEAM, blit, drawAstronaut, text } from "../../screen/art.js";
import { M } from "./pieces.js";

export const LW = 640;
export const LH = 970;
const K = (LH - 56) / 1680;
const BX = (LW - 960 * K) / 2;
/** World units to lane pixels. */
export const at = (x, y) => ({ x: BX + x * K, y: 56 + y * K });

export const PLOT_X = (i) => 160 + i * 160;
export const LANDER = { x: 480, y: 1400 };
export const onLander = (i) => ({ x: LANDER.x - 180 + i * 90, y: LANDER.y - 90 });
/** Where a module's supply pad lies: below it, to the right. */
export const padOf = (m) => ({ x: m.x + 62, y: m.y + 128 });
const LINKS = [["solar", "greenhouse"], ["greenhouse", "habitat"], ["antenna", "habitat"]];

/** A dark cable with a steel line; while something flows, the team's colour pulses along it. */
function cable(ctx, a, b, color, lit) {
  const low = Math.max(a.y, b.y) + 40;
  const points = [[a.x, a.y + 24], [a.x, low], [b.x, low], [b.x, b.y + 24]];
  const stroke = (width, style) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  stroke(7, C.ink);
  stroke(3, lit ? color.light : C.steel[0]);
  if (!lit) return;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const long = Math.hypot(x1 - x0, y1 - y0);
    for (let d = 8; d < long; d += 22) {
      const x = Math.round(x0 + ((x1 - x0) * d) / long);
      const y = Math.round(y0 + ((y1 - y0) * d) / long);
      ctx.fillStyle = C.ink;
      ctx.fillRect(x - 5, y - 5, 10, 10);
      ctx.fillStyle = color.color;
      ctx.fillRect(x - 3, y - 3, 6, 6);
    }
  }
}

/** The greenhouse's ten seconds of growing, as a ring over it. */
export function growRing(ctx, x, y, part, r = 24) {
  const arc = (width, style, to) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + to * Math.PI * 2);
    ctx.stroke();
  };
  arc(11, C.ink, 1);
  arc(6, "#2a2c35", 1);
  arc(6, C.green[1], part);
}

export function drawMap(ctx, scene, { arrow = null, labelSize = 1 } = {}) {
  const team = TEAM[scene.team];
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(M.ground(scene.site), 0, 0, LW, LH);
  const byKind = Object.fromEntries(scene.modules.map((m) => [m.kind, m]));

  for (const [a, b] of LINKS) {
    const from = byKind[a];
    const to = byKind[b];
    if (from?.state === "running" && to?.state === "running") cable(ctx, at(from.x, from.y), at(to.x, to.y), team, scene.flow?.includes(a));
  }
  for (const plot of scene.plots) {
    const s = at(PLOT_X(plot), scene.plotY ?? (scene.site === "ridge" ? 900 : 320)); // plotY: the game's plots (nearer the lander)
    if (!scene.modules.some((m) => m.state !== "lander" && m.state !== "carried" && m.x === PLOT_X(plot))) blit(ctx, M.plot(), s.x, s.y);
  }
  for (const [i, d] of scene.drills.entries()) {
    const s = at(d.x, d.y);
    blit(ctx, M.drill(i + (scene.blink ?? 0)), s.x, s.y);
  }
  const lander = at(LANDER.x, LANDER.y);
  blit(ctx, M.lander(scene.team), lander.x, lander.y + 20);

  for (const m of scene.modules.filter((m) => m.state !== "carried")) {
    const s = at(m.x, m.y);
    blit(ctx, M.module(m.kind, m.state), s.x, s.y);
    if (m.state === "running" && (m.kind === "solar" || m.kind === "greenhouse")) {
      const pad = at(padOf(m).x, padOf(m).y);
      blit(ctx, M.pad(), pad.x, pad.y);
    }
  }
  // Waiting supplies on their pads.
  for (const item of scene.items.filter((i) => !i.carrier)) {
    const s = at(item.x, item.y);
    blit(ctx, M.item(item.kind), s.x, s.y);
  }
  for (const m of scene.modules.filter((m) => m.state === "placed")) {
    const s = at(m.x, m.y);
    blit(ctx, M.badge("wrench"), s.x + 24, s.y - 30);
  }
  if (scene.bolts) {
    const s = at(byKind[scene.bolts].x, byKind[scene.bolts].y);
    blit(ctx, M.bolts(1), s.x, s.y);
  }
  const green = byKind.greenhouse;
  if (green?.state === "running") {
    const s = at(green.x, green.y);
    if (scene.growing != null) growRing(ctx, s.x, s.y, scene.growing);
    (scene.wants ?? []).forEach((kind, i, all) => blit(ctx, M.item(kind), s.x + (i - (all.length - 1) / 2) * 22, s.y - 44, 1.25));
  }

  blit(ctx, M.devil(1), ...Object.values(at(scene.devil?.x ?? 760, scene.devil?.y ?? 760)), 1, 0.5, 1);

  for (const c of [...scene.crew].sort((a, b) => a.y - b.y)) {
    const s = at(c.x, c.y);
    if (c.self) {
      // A yellow ring on the ground marks your own figure.
      ctx.strokeStyle = "#ffe14d";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(Math.round(s.x), Math.round(s.y) + 1, 17, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Tal's astronaut at scale 1, antenna in the team colour; what it carries rides above the antenna.
    drawAstronaut(ctx, c, s.x, s.y, 1, scene.time ?? 0, { team: scene.team, moving: c.moving, left: c.left, shadow: !c.self });
    if (c.carry) {
      const module = !["ice", "battery", "food"].includes(c.carry);
      blit(ctx, module ? M.small(c.carry) : M.item(c.carry), s.x, s.y - (module ? 56 : 50), module ? 1 : 1.5);
    }
  }

  // What an unfinished greenhouse or habitat will want, above it so nobody stands on the words.
  for (const m of scene.modules.filter((m) => m.state === "placed")) {
    const needs = { greenhouse: ["NEEDS ICE", "+ BATTERY"], habitat: ["NEEDS FOOD"] }[m.kind];
    needs?.forEach((line, i) => text(ctx, line, at(m.x, m.y).x, at(m.x, m.y).y - 44 - (needs.length - 1 - i) * 9 * labelSize, labelSize, C.amber[1]));
  }
  if (arrow) {
    // To the most useful next thing: corner marks round it and a head pointing from the player.
    const to = at(arrow.x, arrow.y);
    const me = scene.crew.find((c) => c.self);
    const from = at(me.x, me.y);
    ctx.fillStyle = "#ffe14d";
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = Math.round(to.x + dx * 30);
      const y = Math.round(to.y + dy * 30);
      ctx.fillRect(Math.min(x, x - dx * 12), y - 2, 12, 4);
      ctx.fillRect(x - 2, Math.min(y, y - dy * 12), 4, 12);
    }
    const a = Math.atan2(to.y - from.y, to.x - from.x);
    if (Math.hypot(to.x - from.x, to.y - from.y) > 60) {
      ctx.save();
      ctx.translate(from.x + Math.cos(a) * 34, from.y - 8 + Math.sin(a) * 34);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-6, -10);
      ctx.lineTo(-6, 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }
}
