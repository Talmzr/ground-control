// A tiny pixel-art toolkit: hard-edged shapes, masks, a pixel font and the palette.
// One art pixel is one world unit.

export const C = {
  ink: "#15141b",
  floor: "#e8e3db", tile: "#cbc4b9",
  hall: "#d2ccc2", hallTile: "#b8b1a5",
  frame: "#5a5f69", frameHi: "#7a808b",
  hull: "#c4beb3", hullHi: "#e4e0d6", hullLo: "#948e84", hullPlate: "#aea89d",
  engine: "#7f7b75", engineHi: "#a29d95", engineLo: "#55524e",
  accent: "#bd6040", accentHi: "#da835c", accentLo: "#8a4330",
  icon: "#585a62",
  label: "#5f5a52",
  // Material tones: [base, light, shade]
  metal: ["#b9b3a9", "#dcd7ce", "#8b857c"],
  steel: ["#8e949e", "#b8bec7", "#626873"],
  dark: ["#52555d", "#6e727b", "#393b42"],
  white: ["#e6ebec", "#ffffff", "#adb9bd"],
  teal: ["#6cc9c6", "#c3f3ec", "#2f7f86"],
  blue: ["#78a5d8", "#bcd8f3", "#46699a"],
  red: ["#c6443c", "#ee7b68", "#8a2926"],
  amber: ["#e6a23a", "#ffd57d", "#a4661d"],
  green: ["#6d9d50", "#a3d074", "#436633"],
  wood: ["#a98b63", "#cbb089", "#745d41"],
  door: ["#ee9234", "#ffc473", "#a5561a"],
};

/** "#rrggbb" or "#rrggbbaa" to a canvas pixel (little-endian ABGR). */
export function rgba(hex) {
  const n = (i) => parseInt(hex.slice(i, i + 2), 16);
  const a = hex.length > 7 ? n(7) : 255;
  return ((a << 24) | (n(5) << 16) | (n(3) << 8) | n(1)) >>> 0;
}

const toPixel = (color) => (typeof color === "string" ? rgba(color) : color >>> 0);

export class Pix {
  /** `ox`, `oy` are the world coordinates of the top-left pixel. */
  constructor(width, height, ox = 0, oy = 0) {
    this.width = Math.ceil(width);
    this.height = Math.ceil(height);
    this.ox = Math.floor(ox);
    this.oy = Math.floor(oy);
    this.data = new Uint32Array(this.width * this.height);
    this.clip = null; // optional (x, y) => boolean in world coordinates
  }

  index(x, y) {
    const px = x - this.ox;
    const py = y - this.oy;
    return px < 0 || py < 0 || px >= this.width || py >= this.height ? -1 : py * this.width + px;
  }

  get(x, y) {
    const i = this.index(Math.floor(x), Math.floor(y));
    return i < 0 ? 0 : this.data[i];
  }

  /** Paint one pixel. Colour 0 erases; a translucent colour blends. */
  set(x, y, color) {
    const i = this.index(x, y);
    if (i < 0 || (this.clip && !this.clip(x, y))) return;
    const a = color >>> 24;
    const under = this.data[i];
    if (a === 255 || color === 0 || under >>> 24 === 0) {
      this.data[i] = color;
      return;
    }
    const t = a / 255;
    const mix = (shift) => Math.round(((color >>> shift) & 255) * t + ((under >>> shift) & 255) * (1 - t));
    const alpha = Math.min(255, a + (under >>> 24));
    this.data[i] = ((alpha << 24) | (mix(16) << 16) | (mix(8) << 8) | mix(0)) >>> 0;
  }

  rect(x, y, w, h, color) {
    const c = toPixel(color);
    for (let py = Math.round(y); py < Math.round(y + h); py++) {
      for (let px = Math.round(x); px < Math.round(x + w); px++) this.set(px, py, c);
    }
    return this;
  }

  poly(points, color) {
    const c = toPixel(color);
    const ys = points.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const yc = y + 0.5;
      const xs = [];
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        if (yi > yc !== yj > yc) xs.push(xi + ((xj - xi) * (yc - yi)) / (yj - yi));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.ceil(xs[k] - 0.5); x + 0.5 <= xs[k + 1]; x++) this.set(x, y, c);
      }
    }
    return this;
  }

  disc(cx, cy, rx, color, ry = rx) {
    const c = toPixel(color);
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.set(x, y, c);
      }
    }
    return this;
  }

  line(x0, y0, x1, y1, color, width = 1) {
    const c = toPixel(color);
    const dx = x1 - x0;
    const dy = y1 - y0;
    if (width <= 1) {
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
      for (let i = 0; i <= steps; i++) {
        this.set(Math.floor(x0 + (dx * i) / steps), Math.floor(y0 + (dy * i) / steps), c);
      }
      return this;
    }
    const half = width / 2;
    const lengthSq = dx * dx + dy * dy || 1;
    for (let y = Math.floor(Math.min(y0, y1) - half); y <= Math.ceil(Math.max(y0, y1) + half); y++) {
      for (let x = Math.floor(Math.min(x0, x1) - half); x <= Math.ceil(Math.max(x0, x1) + half); x++) {
        const t = Math.max(0, Math.min(1, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / lengthSq));
        if (Math.hypot(x + 0.5 - x0 - dx * t, y + 0.5 - y0 - dy * t) <= half) this.set(x, y, c);
      }
    }
    return this;
  }

  path(points, color, width = 1) {
    for (let i = 1; i < points.length; i++) this.line(...points[i - 1], ...points[i], color, width);
    return this;
  }

  stroke(points, color, width = 1) {
    return this.path([...points, points[0]], color, width);
  }

  /** Rows of characters; `colors` maps a character to a colour. */
  bitmap(rows, x, y, colors, scale = 1) {
    rows.forEach((row, j) => {
      [...row].forEach((ch, i) => {
        if (colors[ch]) this.rect(x + i * scale, y + j * scale, scale, scale, colors[ch]);
      });
    });
    return this;
  }

  /** Surround every painted pixel with a one-pixel line. */
  outline(color) {
    const c = toPixel(color);
    const { width: w, height: h, data } = this;
    const solid = data.map((v) => (v >>> 24 > 200 ? 1 : 0));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (solid[i]) continue;
        if ((x && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y && solid[i - w]) || (y < h - 1 && solid[i + w])) {
          data[i] = c;
        }
      }
    }
    return this;
  }

  /** Copy another layer on top, in world coordinates. */
  blit(layer) {
    for (let y = 0; y < layer.height; y++) {
      for (let x = 0; x < layer.width; x++) {
        const v = layer.data[y * layer.width + x];
        if (v) this.set(x + layer.ox, y + layer.oy, v);
      }
    }
    return this;
  }

  /** Paint every pixel for which `test(x, y)` is true. */
  where(test, color) {
    const c = toPixel(color);
    for (let y = this.oy; y < this.oy + this.height; y++) {
      for (let x = this.ox; x < this.ox + this.width; x++) if (test(x, y)) this.set(x, y, c);
    }
    return this;
  }

  canvas() {
    const canvas = document.createElement("canvas");
    canvas.width = this.width;
    canvas.height = this.height;
    const bytes = new Uint8ClampedArray(this.data.buffer);
    canvas.getContext("2d").putImageData(new ImageData(bytes, this.width, this.height), 0, 0);
    return canvas;
  }
}

/** Squared distance from every pixel to the nearest set pixel (Felzenszwalb and Huttenlocher). */
function squaredDistance(set, width, height) {
  const FAR = 1e12;
  const grid = new Float64Array(width * height);
  for (let i = 0; i < grid.length; i++) grid[i] = set[i] ? 0 : FAR;
  const n = Math.max(width, height);
  const f = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const pass = (offset, stride, length) => {
    for (let q = 0; q < length; q++) f[q] = grid[offset + q * stride];
    let k = 0;
    v[0] = 0;
    z[0] = -Infinity;
    z[1] = Infinity;
    for (let q = 1; q < length; q++) {
      let s;
      for (;;) {
        const p = v[k];
        s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p);
        if (s > z[k]) break;
        k--;
      }
      v[++k] = q;
      z[k] = s;
      z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < length; q++) {
      while (z[k + 1] < q) k++;
      grid[offset + q * stride] = (q - v[k]) ** 2 + f[v[k]];
    }
  };
  for (let x = 0; x < width; x++) pass(x, width, height);
  for (let y = 0; y < height; y++) pass(y * width, 1, width);
  return grid;
}

/** A yes/no picture of the world that can be grown and shrunk. */
export class Mask {
  constructor(width, height, ox, oy, bits) {
    Object.assign(this, { width, height, ox, oy, bits });
  }

  static from(width, height, draw, ox = 0, oy = 0) {
    const pix = new Pix(width, height, ox, oy);
    draw(pix);
    return new Mask(pix.width, pix.height, pix.ox, pix.oy, Uint8Array.from(pix.data, (v) => (v ? 1 : 0)));
  }

  has = (x, y) => {
    const px = x - this.ox;
    const py = y - this.oy;
    return px >= 0 && py >= 0 && px < this.width && py < this.height && this.bits[py * this.width + px] === 1;
  };

  with(bits) {
    return new Mask(this.width, this.height, this.ox, this.oy, bits);
  }

  grow(r) {
    const d = squaredDistance(this.bits, this.width, this.height);
    return this.with(Uint8Array.from(d, (v) => (v <= r * r ? 1 : 0)));
  }

  shrink(r) {
    const d = squaredDistance(this.bits.map((b) => 1 - b), this.width, this.height);
    return this.with(Uint8Array.from(d, (v) => (v > r * r ? 1 : 0)));
  }

  union(other) {
    return this.with(this.bits.map((b, i) => b | other.bits[i]));
  }
}

// Seven rows per glyph; widths vary.
const GLYPHS = Object.fromEntries(
  Object.entries({
    A: ".##.|#..#|#..#|####|#..#|#..#|#..#",
    B: "###.|#..#|#..#|###.|#..#|#..#|###.",
    C: ".###|#...|#...|#...|#...|#...|.###",
    D: "###.|#..#|#..#|#..#|#..#|#..#|###.",
    E: "####|#...|#...|###.|#...|#...|####",
    F: "####|#...|#...|###.|#...|#...|#...",
    G: ".###|#...|#...|#.##|#..#|#..#|.###",
    H: "#..#|#..#|#..#|####|#..#|#..#|#..#",
    I: "###|.#.|.#.|.#.|.#.|.#.|###",
    J: "..##|...#|...#|...#|...#|#..#|.##.",
    K: "#..#|#..#|#.#.|##..|#.#.|#..#|#..#",
    L: "#...|#...|#...|#...|#...|#...|####",
    M: "#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#",
    N: "#..#|##.#|##.#|#.##|#.##|#..#|#..#",
    O: ".##.|#..#|#..#|#..#|#..#|#..#|.##.",
    P: "###.|#..#|#..#|###.|#...|#...|#...",
    Q: ".##.|#..#|#..#|#..#|#..#|#.#.|.#.#",
    R: "###.|#..#|#..#|###.|#.#.|#..#|#..#",
    S: ".###|#...|#...|.##.|...#|...#|###.",
    T: "#####|..#..|..#..|..#..|..#..|..#..|..#..",
    U: "#..#|#..#|#..#|#..#|#..#|#..#|.##.",
    V: "#...#|#...#|#...#|#...#|.#.#.|.#.#.|..#..",
    W: "#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#",
    X: "#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#",
    Y: "#...#|#...#|.#.#.|..#..|..#..|..#..|..#..",
    Z: "####|...#|...#|..#.|.#..|#...|####",
    0: ".##.|#..#|#.##|##.#|#..#|#..#|.##.",
    1: ".#.|##.|.#.|.#.|.#.|.#.|###",
    2: ".##.|#..#|...#|..#.|.#..|#...|####",
    3: "###.|...#|...#|.##.|...#|...#|###.",
    4: "#..#|#..#|#..#|####|...#|...#|...#",
    5: "####|#...|###.|...#|...#|#..#|.##.",
    6: ".##.|#...|#...|###.|#..#|#..#|.##.",
    7: "####|...#|..#.|..#.|.#..|.#..|.#..",
    8: ".##.|#..#|#..#|.##.|#..#|#..#|.##.",
    9: ".##.|#..#|#..#|.###|...#|...#|.##.",
    " ": "..|..|..|..|..|..|..",
    "!": "#|#|#|#|#|.|#",
    "-": "...|...|...|###|...|...|...",
  }).map(([ch, rows]) => [ch, rows.split("|")]),
);

export function textWidth(text, scale = 1) {
  const glyphs = [...text.toUpperCase()].map((ch) => GLYPHS[ch] ?? GLYPHS[" "]);
  return (glyphs.reduce((sum, g) => sum + g[0].length + 1, 0) - 1) * scale;
}

/** Write text with its centre at (cx, cy). */
export function writeText(pix, text, cx, cy, color, scale = 1) {
  let x = Math.round(cx - textWidth(text, scale) / 2);
  const y = Math.round(cy - 3.5 * scale);
  for (const ch of text.toUpperCase()) {
    const glyph = GLYPHS[ch] ?? GLYPHS[" "];
    pix.bitmap(glyph, x, y, { "#": color }, scale);
    x += (glyph[0].length + 1) * scale;
  }
}

/** Repeatable random numbers, so the art looks the same on every device. */
export function random(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
