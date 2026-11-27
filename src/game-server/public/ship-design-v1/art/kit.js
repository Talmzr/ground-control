// Building blocks for room furniture. Every piece gets a one-pixel outline and a
// short shadow, and is checked for overlapping doors, stations, symbols or walls.

import { C, Mask, Pix, random } from "./pixels.js";
import { signBoxes } from "./interior.js";

const tone = (name) => C[name] ?? name;

/** Drawing tools that paint into one piece. `fx` collects lamps and animations. */
function tools(p, fx) {
  const t = {
    rect: (x, y, w, h, color) => p.rect(x, y, w, h, color),
    disc: (x, y, r, color, ry) => p.disc(x, y, r, color, ry),
    line: (x0, y0, x1, y1, color, width) => p.line(x0, y0, x1, y1, color, width),
    poly: (points, color) => p.poly(points, color),
    path: (points, color, width) => p.path(points, color, width),

    /** A raised block, lit from the top left. */
    box(x, y, w, h, name = "metal") {
      const [base, light, shade] = tone(name);
      p.rect(x, y, w, h, base).rect(x, y, w, 2, light).rect(x, y, 1, h, light);
      p.rect(x, y + h - 2, w, 2, shade).rect(x + w - 1, y + 1, 1, h - 1, shade);
    },

    /** A block with a sunken lid. */
    panel(x, y, w, h, name = "metal") {
      const [base, light, shade] = tone(name);
      t.box(x, y, w, h, name);
      p.rect(x + 3, y + 3, w - 6, h - 6, shade).rect(x + 4, y + 4, w - 7, h - 7, base);
      p.rect(x + 4, y + h - 4, w - 7, 1, light);
    },

    /** A tube lying along its longer side. */
    tube(x, y, w, h, name = "metal") {
      const [base, light, shade] = tone(name);
      p.rect(x, y, w, h, base);
      if (w >= h) {
        p.rect(x, y + h * 0.16, w, Math.max(1, h * 0.2), light).rect(x, y + h * 0.7, w, h * 0.3, shade);
        for (const [cx, cy] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]]) p.rect(cx, cy, 1, 1, 0);
      } else {
        p.rect(x + w * 0.16, y, Math.max(1, w * 0.2), h, light).rect(x + w * 0.7, y, w * 0.3, h, shade);
        for (const [cx, cy] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]]) p.rect(cx, cy, 1, 1, 0);
      }
    },

    dome(x, y, r, name = "metal") {
      const [base, light, shade] = tone(name);
      p.disc(x, y, r, shade).disc(x - 1, y - 1, r - 1.4, base);
      p.disc(x - r * 0.34, y - r * 0.38, r * 0.3, light);
    },

    screen(x, y, w, h, name = "teal") {
      const [base, light, shade] = tone(name);
      p.rect(x, y, w, h, C.ink).rect(x + 1, y + 1, w - 2, h - 2, shade);
      p.rect(x + 2, y + 2, w - 4, h - 4, base);
      for (let i = 3; i < h - 3; i += 3) p.rect(x + 3, y + i, Math.max(1, (w - 6) * (i % 2 ? 0.8 : 0.5)), 1, light);
      p.rect(x + 2, y + 2, 2, 1, "#ffffff");
    },

    grill(x, y, w, h) {
      p.rect(x, y, w, h, C.dark[2]);
      if (w >= h) for (let i = 1; i < w - 1; i += 4) p.rect(x + i, y + 1, 2, h - 2, C.steel[0]);
      else for (let i = 1; i < h - 1; i += 4) p.rect(x + 1, y + i, w - 2, 2, C.steel[0]);
    },

    pipe(points, name = "metal", width = 6) {
      const [base, light, shade] = tone(name);
      p.path(points, shade, width).path(points.map(([x, y]) => [x - 0.5, y - 0.5]), base, width - 2);
      p.path(points.map(([x, y]) => [x - 1, y - 1]), light, 1);
      for (const [x, y] of points) p.rect(x - width / 2, y - width / 2, width, width, shade).rect(x - width / 2 + 1, y - width / 2 + 1, width - 3, width - 3, base);
    },

    buttons(x, y, colors, gap = 4) {
      colors.forEach((name, i) => p.rect(x + i * gap, y, 2, 2, tone(name)[0]));
    },

    /** The jumble of machinery that lines FTL-style walls. */
    clutter(x, y, w, h, seed) {
      const rand = random(seed);
      const across = w >= h;
      const length = across ? w : h;
      const depth = across ? h : w;
      for (let at = 0; at < length - 3; ) {
        const size = Math.min(length - at, 5 + Math.floor(rand() * 10));
        const reach = Math.max(5, Math.round(depth * (0.55 + rand() * 0.45)));
        const [bx, by, bw, bh] = across ? [x + at, y, size, reach] : [x, y + at, reach, size];
        const kind = Math.floor(rand() * 6);
        if (kind === 0) t.panel(bx, by, bw, bh, "metal");
        else if (kind === 1) t.tube(bx, by, bw, bh, rand() < 0.5 ? "steel" : "metal");
        else if (kind === 2 && size > 6) t.dome(bx + bw / 2, by + bh / 2, Math.min(bw, bh) / 2, "steel");
        else if (kind === 3 && size > 5) t.grill(bx, by, bw, bh);
        else if (kind === 4 && size > 7 && reach > 7) t.screen(bx, by, bw, bh);
        else {
          t.box(bx, by, bw, bh, "metal");
          t.buttons(bx + 2, by + Math.floor(bh / 2), rand() < 0.5 ? ["teal", "dark"] : ["amber"]);
        }
        at += size + 1;
      }
    },

    light(x, y, color, period = 1.4, phase = 0) {
      p.rect(x, y, 2, 2, C.dark[2]);
      fx.lights.push({ x, y, color, period, phase });
    },

    anim: (spec) => fx.anims.push(spec),
  };
  return t;
}

/**
 * The collision shapes of one painted piece: an ellipse for each round part,
 * otherwise a stack of rectangles that follows its outline.
 */
function footprint(id, p) {
  const { width, height, data } = p;
  const seen = new Uint8Array(data.length);
  const shapes = [];
  for (let start = 0; start < data.length; start++) {
    if (!data[start] || seen[start]) continue;
    const rows = new Map(); // y -> [first x, last x]
    const queue = [start];
    seen[start] = 1;
    let size = 0;
    while (queue.length) {
      const i = queue.pop();
      const x = i % width;
      const y = Math.floor(i / width);
      const row = rows.get(y);
      rows.set(y, row ? [Math.min(row[0], x), Math.max(row[1], x)] : [x, x]);
      size++;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const j = ny * width + nx;
        if (nx >= 0 && ny >= 0 && nx < width && ny < height && data[j] && !seen[j]) {
          seen[j] = 1;
          queue.push(j);
        }
      }
    }
    if (size < 10) continue;

    const ys = [...rows.keys()].sort((a, b) => a - b);
    const left = Math.min(...[...rows.values()].map((r) => r[0]));
    const right = Math.max(...[...rows.values()].map((r) => r[1])) + 1;
    const w = right - left;
    const h = ys.at(-1) + 1 - ys[0];
    const filled = ys.reduce((sum, y) => sum + rows.get(y)[1] - rows.get(y)[0] + 1, 0) / (w * h);
    if (filled > 0.68 && filled < 0.86 && Math.max(w, h) / Math.min(w, h) < 1.3) {
      shapes.push({ x: p.ox + left + w / 2, y: p.oy + ys[0] + h / 2, rx: w / 2 + 0.5, ry: h / 2 + 0.5 });
      continue;
    }
    // Rows join the same rectangle while both ends stay close to its first row.
    const bands = [];
    for (const y of ys) {
      const [a, b] = rows.get(y);
      const band = bands.at(-1);
      if (band && Math.abs(a - band.first[0]) <= 5 && Math.abs(b - band.first[1]) <= 5) {
        Object.assign(band, { a: Math.min(band.a, a), b: Math.max(band.b, b), bottom: y });
      } else {
        bands.push({ first: [a, b], a, b, top: y, bottom: y });
      }
    }
    for (const [n, band] of bands.entries()) {
      // A little extra below, so a head does not overlap the piece.
      const pad = n === bands.length - 1 ? 2 : 0;
      shapes.push({ x: p.ox + band.a, y: p.oy + band.top, w: band.b - band.a + 1, h: band.bottom - band.top + 1 + pad });
    }
  }
  return shapes.map((shape, n) => ({ id: `${id}-${n + 1}`, ...shape }));
}

/** True if (x, y) is on the obstacle or within `slack` of it. */
const covers = (o, x, y, slack) =>
  o.w === undefined
    ? ((x - o.x) / (o.rx + slack)) ** 2 + ((y - o.y) / (o.ry + slack)) ** 2 <= 1
    : x >= o.x - slack && x <= o.x + o.w + slack && y >= o.y - slack && y <= o.y + o.h + slack;

/** Furniture for the whole ship, painted onto one layer. */
export function createFurnisher(data, layer) {
  // `footprints` are the shapes to list under `obstacles` in ship-map.json.
  const fx = { lights: [], anims: [], footprints: [], problems: [] };
  const shadow = new Pix(1, 1).rect(0, 0, 1, 1, "#2a211a45").data[0];

  function room(id) {
    const area = [...data.rooms, ...data.corridors].find((a) => a.id === id);
    const xs = area.points.map((p) => p[0]);
    const ys = area.points.map((p) => p[1]);
    const left = Math.floor(Math.min(...xs)) - 4;
    const top = Math.floor(Math.min(...ys)) - 4;
    const width = Math.ceil(Math.max(...xs)) - left + 4;
    const height = Math.ceil(Math.max(...ys)) - top + 4;
    const inside = Mask.from(width, height, (p) => p.poly(area.points, C.ink), left, top).shrink(2);
    const isRoom = data.rooms.includes(area);

    const doors = data.doors.filter((d) => d.between.includes(id));
    const keepClear = [
      ...doors.map((d) => ({ what: `door ${d.between.join("/")}`, x: d.x - 8, y: d.y - 8, w: d.w + 16, h: d.h + 16 })),
      ...data.stations.filter((s) => s.room === id).map((s) => ({ what: s.name, x: s.x - 6, y: s.y - 6, w: 12, h: 12 })),
      ...(isRoom ? signBoxes(id) : []),
    ];

    return {
      /** Every piece blocks walking, so it must be listed under `obstacles` in ship-map.json. */
      piece(name, draw) {
        const p = new Pix(width, height, left, top);
        draw(tools(p, fx));
        p.outline(C.ink);

        // The blueprint's tables are already obstacles under their own names.
        const isTable = data.obstacles.some((o) => o.id === name);
        if (!isTable) fx.footprints.push(...footprint(`${id}-${name}`, p));
        const mine = data.obstacles.filter((o) => (isTable ? o.id === name : o.id.startsWith(`${id}-${name}-`)));

        let outside = 0;
        let walkable = 0;
        const hits = new Set();
        for (let i = 0; i < p.data.length; i++) {
          if (!p.data[i]) continue;
          const x = left + (i % width);
          const y = top + Math.floor(i / width);
          if (!inside.has(x, y)) outside++;
          if (!mine.some((o) => covers(o, x + 0.5, y + 0.5, 3))) walkable++;
          for (const k of keepClear) if (x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h) hits.add(k.what);
        }
        if (outside) fx.problems.push(`${id}: ${name} has ${outside} pixels in a wall`);
        if (walkable > 12) fx.problems.push(`${id}: ${name} has ${walkable} pixels you can walk on`);
        for (const what of hits) fx.problems.push(`${id}: ${name} covers ${what}`);

        layer.clip = inside.has;
        for (let i = 0; i < p.data.length; i++) {
          const x = left + (i % width) + 2;
          const y = top + Math.floor(i / width) + 3;
          if (p.data[i] && !p.get(x, y)) layer.set(x, y, shadow);
        }
        layer.blit(p);
        layer.clip = null;
      },

      /** Paint on the floor: no outline, no shadow, nothing to bump into. */
      decal(draw) {
        layer.clip = inside.has;
        draw(tools(layer, fx));
        layer.clip = null;
      },
    };
  }

  return { room, fx };
}
