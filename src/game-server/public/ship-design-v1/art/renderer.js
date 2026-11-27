// Puts the ship together: still layers are painted once, and everything
// that moves (doors, flames, lamps, alarms, crew) is drawn on top each frame.
// With a viewer, the result is then darkened to what that player can see.

import { C, Mask, Pix } from "./pixels.js";
import { SPACE, paintSpace } from "./space.js";
import { NAV_LIGHTS, NOZZLES, paintHull } from "./hull.js";
import { floorMask, paintInterior, paintNames, paintSymbol } from "./interior.js";
import { paintFurniture } from "./furniture.js";
import { drawCrew } from "./crew.js";
import { createLighting } from "./light.js";

const ALARM_ICON = "#f08030";

/** Hard-edged circle made of rows. */
function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy));
    ctx.fillRect(x - half, y + dy, half * 2 + 1, 1);
  }
}

const box = (ctx, x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

/** A steady pseudo-random number from 0 to 1. */
const jitter = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function drawFlames(ctx, time) {
  const tick = Math.floor(time * 18);
  NOZZLES.forEach(({ x, y, h }, n) => {
    const glow = ctx.createRadialGradient(x - 14, y, 2, x - 14, y, h * 2.4);
    glow.addColorStop(0, "rgba(255,150,60,0.35)");
    glow.addColorStop(1, "rgba(255,120,40,0)");
    box(ctx, x - h * 3, y - h * 2.4, h * 4, h * 4.8, glow);
    const layers = [[0.8, 1, "#d2521fcc"], [0.55, 0.72, "#f69a2e"], [0.3, 0.42, "#ffe39a"]];
    for (const [spread, reach, color] of layers) {
      for (let dy = -Math.round(h * spread); dy < h * spread; dy += 3) {
        const shape = 1 - (dy / (h * spread)) ** 2;
        const length = Math.round((14 + h * 1.7 * shape) * reach * (0.75 + 0.4 * jitter(tick + n * 7, dy)));
        box(ctx, x - length, y + dy, length, 3, color);
      }
    }
  });
}

function drawDoor(ctx, d, open) {
  const flat = d.w >= d.h;
  const length = (flat ? d.w : d.h) - 2;
  const start = Math.round((flat ? d.x : d.y) + 1);
  const middle = Math.round(flat ? d.y + d.h / 2 : d.x + d.w / 2);
  const half = length / 2;
  const shown = Math.round(Math.max(5, half * (1 - 0.82 * open)));
  const [base, light, shade] = C.door;
  for (const from of [start, Math.round(start + length - shown)]) {
    const rect = (along, across, w, h, color) =>
      flat ? box(ctx, along, across, w, h, color) : box(ctx, across, along, h, w, color);
    rect(from, middle - 4, shown, 8, C.ink);
    rect(from + 1, middle - 3, shown - 2, 6, base);
    rect(from + 1, middle - 3, shown - 2, 2, light);
    rect(from + 1, middle + 2, shown - 2, 1, shade);
  }
}

const ANIMATIONS = {
  heat(ctx, { x, y, w, h }, time) {
    box(ctx, x, y, w, h, `rgba(255,214,120,${0.25 + 0.25 * Math.sin(time * 7 + x)})`);
  },
  core(ctx, { x, y, r }, time) {
    const beat = 0.5 + 0.5 * Math.sin(time * 2.6);
    dot(ctx, x, y, r + 9, `rgba(90,230,220,${0.05 + 0.08 * beat})`);
    dot(ctx, x, y, r + 3, `rgba(90,230,220,${0.1 + 0.14 * beat})`);
    dot(ctx, x, y, Math.round(3 + 3 * beat), "#e8fffa");
    for (let i = 0; i < 3; i++) {
      const a = time * 1.8 + (i * Math.PI * 2) / 3;
      box(ctx, Math.round(x + Math.cos(a) * 10) - 1, Math.round(y + Math.sin(a) * 10) - 1, 3, 3, "#c3f3ec");
    }
  },
  fan(ctx, { x, y, r }, time) {
    for (let i = 0; i < 4; i++) {
      const a = time * 6 + (i * Math.PI) / 2;
      for (let k = 2; k <= r; k++) {
        box(ctx, Math.round(x + Math.cos(a + k * 0.07) * k) - 1, Math.round(y + Math.sin(a + k * 0.07) * k) - 1, 2, 2, "#b8bec7");
      }
    }
    box(ctx, x - 1, y - 1, 3, 3, "#dcd7ce");
  },
  ecg(ctx, { x, y, w, h }, time) {
    const beat = [0, 0, 0, -1, 0, 4, -5, 2, 0, 0, 1, 0, 0, 0];
    for (let i = 0; i < w; i++) {
      const k = (i + Math.floor(time * 16)) % beat.length;
      box(ctx, x + i, Math.round(y + h / 2 - beat[k]), 1, 2, "#6dffb0");
    }
  },
  scan(ctx, { x, y, w, h }, time) {
    box(ctx, x + 2, y + 2 + Math.floor((time * 9) % (h - 5)), w - 4, 1, "#ffffff");
  },
  static(ctx, { x, y, w, h }, time) {
    const tick = Math.floor(time * 3 + x * 0.3 + y);
    for (let i = 0; i < 5; i++) {
      box(ctx, x + Math.floor(jitter(tick, i) * (w - 3)), y + Math.floor(jitter(i, tick) * (h - 2)), 3, 2, "#d8fff8aa");
    }
  },
  holo(ctx, { x, y, r }, time) {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      box(ctx, Math.round(x + Math.cos(a) * r * 0.9), Math.round(y + Math.sin(a) * r * 0.45), 1, 1, "#5fd9e8");
    }
    box(ctx, x - 1, y - 1, 3, 3, "#ffd57d");
    for (const [speed, radius] of [[1.3, 0.9], [-0.7, 0.55]]) {
      const a = time * speed;
      box(ctx, Math.round(x + Math.cos(a) * r * radius) - 1, Math.round(y + Math.sin(a) * r * radius * 0.5) - 1, 3, 3, "#c9fbff");
    }
  },
  wave(ctx, { x, y, w, h }, time) {
    for (let i = 0; i < w; i++) {
      box(ctx, x + i, Math.round(y + h / 2 + Math.sin(i * 0.9 - time * 8) * (h / 2 - 1)), 1, 1, "#eafff2");
    }
  },
  charge(ctx, { x, y, w, h, phase }, time) {
    const level = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.35 + phase));
    for (let at = 0; at + 3 <= h * level; at += 4) box(ctx, x, y + h - at - 3, w, 3, level < 0.5 ? "#ffd57d" : "#a3d074");
  },
};

function drawFire(ctx, x, y, time, seed) {
  const tick = Math.floor(time * 12);
  for (const [spread, tall, color] of [[7, 17, "#b8321f"], [5, 12, "#f0772a"], [2, 7, "#ffe27a"]]) {
    for (let dx = -spread; dx <= spread; dx += 2) {
      const h = Math.round(tall * (1 - (Math.abs(dx) / (spread + 2)) ** 2) * (0.6 + 0.6 * jitter(tick + seed, dx)));
      box(ctx, x + dx - 1, y - h, 2, h + 2, color);
    }
  }
}

export function createShipArt(data) {
  const { width, height } = data.size;
  const floor = floorMask(data);
  const hull = paintHull(data, floor);
  const { deck, walls } = paintInterior(data, floor);
  const base = hull.blit(deck);

  const top = new Pix(width, height);
  const fx = paintFurniture(data, top);
  top.blit(walls);
  for (const room of data.rooms) paintSymbol(top, room.id);

  const names = new Pix(width, height);
  paintNames(names);

  // Striped floor, an orange symbol and places for fire, ready for any room.
  const alarms = new Map(
    data.rooms.map((room) => {
      const inside = Mask.from(width, height, (p) => p.poly(room.points, C.ink)).shrink(2);
      const stripes = new Pix(width, height).where(inside.has, "#f2796a40");
      stripes.where((x, y) => inside.has(x, y) && Math.floor((x + y) / 11) % 2 === 0, "#e8483a58");
      const symbol = new Pix(width, height);
      paintSymbol(symbol, room.id, ALARM_ICON);
      const station = data.stations.find((s) => s.room === room.id);
      const fires = [[-4, 30], [24, 14], [-26, 10], [30, -8], [8, 46], [-34, 34], [-30, -12]]
        .map(([dx, dy]) => [station.x + dx, station.y + dy])
        .filter(([x, y]) => [[0, 0], [-9, 0], [9, 0], [0, -16]].every(([i, j]) => inside.has(x + i, y + j)))
        .slice(0, 3);
      return [room.id, { stripes: stripes.canvas(), symbol: symbol.canvas(), fires }];
    }),
  );

  const layers = { space: paintSpace(), base: base.canvas(), top: top.canvas(), names: names.canvas() };

  // Between 1x and 3x, an upscaled copy keeps pixels even instead of shimmering.
  const doubled = new Map();
  function sharp(canvas, scale) {
    if (scale >= 3) return canvas;
    if (!doubled.has(canvas)) {
      const big = document.createElement("canvas");
      big.width = canvas.width * 2;
      big.height = canvas.height * 2;
      const g = big.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.drawImage(canvas, 0, 0, big.width, big.height);
      doubled.set(canvas, big);
    }
    return doubled.get(canvas);
  }

  const lighting = createLighting(data);

  const openness = data.doors.map(() => 0);
  let last = null;

  /**
   * Draw the ship. The context must already map world units to the screen;
   * `scale` is the number of screen pixels per world unit. Pass one of the players as
   * `viewer` for that player's limited, lit view (`vision` is its radius in world units);
   * leave it out to show the whole ship, as on the big screen.
   */
  function draw(ctx, { scale, time, players = [], alarm = new Set(), names: showNames = true, viewer = null, vision = 90 }) {
    const dt = last === null ? Infinity : Math.max(0, time - last);
    last = time;
    ctx.imageSmoothingEnabled = scale < 3;
    const layer = (canvas) => ctx.drawImage(sharp(canvas, scale), 0, 0, width, height);

    ctx.drawImage(layers.space, SPACE.left, SPACE.top, SPACE.width, SPACE.height);
    drawFlames(ctx, time);
    layer(layers.base);

    const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
    for (const id of alarm) {
      ctx.globalAlpha = 0.65 + 0.35 * pulse;
      layer(alarms.get(id).stripes);
      ctx.globalAlpha = 1;
    }
    layer(layers.top);
    for (const id of alarm) layer(alarms.get(id).symbol);
    if (showNames) layer(layers.names);

    data.doors.forEach((d, i) => {
      const near = players.some((p) => {
        const dx = Math.max(d.x - p.x, 0, p.x - d.x - d.w);
        const dy = Math.max(d.y - p.y, 0, p.y - d.y - d.h);
        return Math.hypot(dx, dy) < 18;
      });
      openness[i] += Math.max(-dt * 5, Math.min(dt * 5, (near ? 1 : 0) - openness[i]));
      drawDoor(ctx, d, openness[i]);
    });

    for (const spec of fx.anims) ANIMATIONS[spec.type](ctx, spec, time);
    for (const l of fx.lights) {
      if ((time / l.period + l.phase) % 1 > 0.6) continue;
      box(ctx, l.x - 1, l.y - 1, 4, 4, `${l.color}44`);
      box(ctx, l.x, l.y, 2, 2, l.color);
    }
    for (const l of NAV_LIGHTS) {
      if ((time * 0.8 + l.x) % 1 > 0.5) continue;
      dot(ctx, l.x, l.y, 5, `${l.color}33`);
      dot(ctx, l.x, l.y, 2, l.color);
    }

    // Corner marks around each station: amber, or flashing red in an alarm.
    for (const s of data.stations) {
      const hot = alarm.has(s.room);
      const grow = hot ? Math.round(pulse * 3) : 0;
      const color = hot ? "#e02e1f" : `rgba(214,120,12,${0.82 + 0.18 * Math.sin(time * 2 + s.x)})`;
      const r = 9 + grow;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x = s.x + sx * r;
        const y = s.y + sy * r;
        box(ctx, Math.min(x, x - sx * 5), y - 1, 5, 2, color);
        box(ctx, x - 1, Math.min(y, y - sy * 5), 2, 5, color);
      }
    }

    const burning = [...alarm].flatMap((id) => alarms.get(id).fires);
    burning.forEach(([x, y], i) => drawFire(ctx, x, y, time, i * 13));

    if (viewer) {
      lighting.shade(ctx, {
        viewer,
        radius: vision,
        redrawDoors: (wanted) => data.doors.forEach((d, i) => wanted(d) && drawDoor(ctx, d, openness[i])),
      });
    }

    // Crew go on top of the lighting; anyone outside the viewer's light is not drawn at all.
    for (const p of [...players].sort((a, b) => a.y - b.y)) {
      if (viewer && p !== viewer) {
        if (!lighting.canSee(viewer, p, vision)) continue;
        ctx.globalAlpha = Math.min(1, (vision - Math.hypot(p.x - viewer.x, p.y - viewer.y)) / (vision * 0.25));
      }
      drawCrew(ctx, p, time);
      ctx.globalAlpha = 1;
    }
  }

  return { draw, canSee: lighting.canSee, problems: fx.problems, footprints: fx.footprints };
}
