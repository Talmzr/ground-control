// Round 3D heads with the player's selfie wrapped around the front, for every scene.
// No dependencies. Each head is ray-cast once per (player, size, turn) into a small
// pixel sprite with a dark outline, so drawing many heads per frame is only drawImage.
//
//   import { createHeads } from "/common/head.js";
//   const heads = createHeads();
//   heads.draw(ctx, { image, x, y, radius, yaw, key });
//
// image   HTMLImageElement, ImageBitmap or canvas with the face (an oval crop is fine),
//         or null for a drawn default face.
// x, y    head centre, radius: in the context's current units (its transform is honoured,
//         so a head drawn inside a scaled world is still sharp).
// yaw     radians, 0 faces the viewer; positive turns the face to the viewer's right.
// key     optional cache id (player id). Without it the image object itself is the key.

const INK = [21, 20, 27]; // the ship art's outline colour (#15141b)
const ART_MAX = 28; // largest sphere radius in art pixels; bigger heads are these pixels scaled up
const PIXEL_BUDGET = 6e6; // cached sprite pixels kept before the oldest are dropped (about 24 MB)
const LIGHT = normalize([-0.45, -0.55, 0.7]); // from the upper left, in front

function normalize([x, y, z]) {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

const canvasOf = (w, h) => {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

/** Is the image ready to read? */
function ready(image) {
  if (!image) return false;
  if ("naturalWidth" in image) return image.complete && image.naturalWidth > 0;
  return image.width > 0 && image.height > 0;
}

let defaultFace = null;
/** A plain pixel face for players without a selfie: hair, skin, eyes, mouth. */
function drawnFace() {
  if (defaultFace) return defaultFace;
  const c = canvasOf(32, 32);
  const g = c.getContext("2d");
  const fill = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  fill("#5b3a29", 0, 0, 32, 32); // hair everywhere, the face sits on top
  g.fillStyle = "#f0c9a4";
  g.beginPath();
  g.ellipse(16, 19, 11, 12, 0, 0, Math.PI * 2);
  g.fill();
  fill("#5b3a29", 5, 5, 22, 7); // fringe
  fill("#15141b", 10, 17, 3, 3);
  fill("#15141b", 19, 17, 3, 3);
  fill("#d99a7c", 15, 21, 2, 3);
  fill("#9e4a3c", 12, 26, 8, 2);
  defaultFace = c;
  return c;
}

/** The face as pixels at `size` x `size`, plus colours for the back of the head. */
function texture(image, size) {
  const c = canvasOf(size, size);
  const g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(image, 0, 0, size, size);
  const { data } = g.getImageData(0, 0, size, size);
  // Average the colours just inside the oval: the top is hair, the lower sides are cheeks or hair.
  const ring = (from, to) => {
    const sum = [0, 0, 0];
    let n = 0;
    for (let a = from; a <= to; a += 0.05) {
      const x = Math.floor(size / 2 + Math.cos(a) * size * 0.42);
      const y = Math.floor(size / 2 + Math.sin(a) * size * 0.42);
      const i = (y * size + x) * 4;
      if (data[i + 3] < 128) continue;
      for (let k = 0; k < 3; k++) sum[k] += data[i + k];
      n++;
    }
    return n ? sum.map((v) => v / n) : null;
  };
  const hair = ring(-Math.PI * 0.85, -Math.PI * 0.15) ?? [91, 58, 41];
  const sides = ring(Math.PI * 0.1, Math.PI * 0.35) ?? hair;
  return { data, size, hair, sides };
}

/** Steady noise from 0 to 1 for a cell, so the back of the head has strands that turn with it. */
const noise = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Ray-cast one head: an orthographic sphere of radius r art pixels, turned by yaw. */
function paint(tex, r, yaw) {
  const size = r * 2 + 3; // one pixel each side for the outline, one spare
  const c = canvasOf(size, size);
  const g = c.getContext("2d");
  const out = g.createImageData(size, size);
  const px = out.data;
  const centre = size / 2;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const { data, size: ts, hair, sides } = tex;
  const levels = r < 8 ? 3 : 5; // fewer light steps on tiny heads keep them clean

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5 - centre) / r;
      const ny = (y + 0.5 - centre) / r;
      const d2 = nx * nx + ny * ny;
      if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2);
      // The point in the head's own frame: turn the view back by the yaw.
      const hx = nx * cos - nz * sin;
      const hz = nx * sin + nz * cos;
      let color;
      if (hz > 0) {
        // Front: the photo is projected from straight ahead, its oval stretched over the disc.
        const u = Math.min(ts - 1, Math.max(0, Math.floor((0.5 + 0.47 * hx) * ts)));
        const v = Math.min(ts - 1, Math.max(0, Math.floor((0.5 + 0.47 * ny) * ts)));
        const i = (v * ts + u) * 4;
        color = data[i + 3] < 128 ? hair : [data[i], data[i + 1], data[i + 2]];
        // Fade into the back colour round the sides, where the photo would smear.
        const edge = Math.min(1, hz / 0.28);
        if (edge < 1) {
          const back = ny > 0.45 ? sides : hair;
          color = color.map((v, k) => v * edge + back[k] * (1 - edge));
        }
      } else {
        // Back: hair from the photo's top edge, with strands fixed to the head.
        const lon = Math.atan2(hx, hz);
        const strand = 0.86 + 0.22 * noise(Math.floor(lon * 7), Math.floor(ny * 3));
        const base = ny > 0.62 ? sides : hair;
        color = base.map((v) => v * strand);
      }
      const lambert = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
      const light = 0.5 + 0.62 * Math.round(lambert * levels) / levels;
      const i = (y * size + x) * 4;
      px[i] = Math.min(255, color[0] * light);
      px[i + 1] = Math.min(255, color[1] * light);
      px[i + 2] = Math.min(255, color[2] * light);
      px[i + 3] = 255;
    }
  }
  // A dark outline ring round the disc, as on every sprite in the ship art. Drawn as a ring,
  // not by neighbours, so the top, bottom and sides do not get one-pixel spikes.
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      if (px[i + 3]) continue;
      const d = Math.hypot(x + 0.5 - centre, y + 0.5 - centre);
      if (d <= r + 1.15) [px[i], px[i + 1], px[i + 2], px[i + 3]] = [...INK, 255];
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}

export function createHeads() {
  const textures = new WeakMap(); // image -> Map(size -> texture)
  const sprites = new Map(); // "key|r|step" -> canvas, oldest first
  const keyImage = new Map(); // key -> image last drawn with it
  const anonymous = new WeakMap(); // image -> generated key
  let pixels = 0;
  let nextId = 0;

  function textureFor(image, size) {
    if (!textures.has(image)) textures.set(image, new Map());
    const bySize = textures.get(image);
    if (!bySize.has(size)) bySize.set(size, texture(image, size));
    return bySize.get(size);
  }

  function remember(id, canvas) {
    sprites.set(id, canvas);
    pixels += canvas.width * canvas.height;
    for (const [old, c] of sprites) {
      if (pixels <= PIXEL_BUDGET) break;
      sprites.delete(old);
      pixels -= c.width * c.height;
    }
  }

  function forget(key) {
    for (const [id, c] of sprites) {
      if (id.startsWith(`${key}|`)) {
        sprites.delete(id);
        pixels -= c.width * c.height;
      }
    }
  }

  function draw(ctx, { image = null, x, y, radius, yaw = 0, key }) {
    if (!(radius > 0) || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const face = ready(image) ? image : drawnFace();
    if (key === undefined || key === null) {
      if (!anonymous.has(face)) anonymous.set(face, `img${nextId++}`);
      key = anonymous.get(face);
    }
    if (keyImage.get(key) !== face) {
      forget(key); // a new selfie for the same player
      keyImage.set(key, face);
    }

    // Size the sprite in real screen pixels, so it stays sharp under the context's scale.
    const m = ctx.getTransform();
    const screen = Math.hypot(m.a, m.b) || 1;
    const device = Math.max(2, Math.round(radius * screen));
    const r = Math.min(device, ART_MAX);
    // Enough turn steps that the face moves about two art pixels per step.
    const steps = Math.max(16, Math.min(96, Math.round((Math.PI * 2 * r) / 2)));
    const turn = ((yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const step = Math.round((turn / (Math.PI * 2)) * steps) % steps;
    const id = `${key}|${r}|${steps}|${step}`;
    let sprite = sprites.get(id);
    if (!sprite) {
      try {
        sprite = paint(textureFor(face, Math.max(16, r * 3)), r, (step / steps) * Math.PI * 2);
      } catch {
        // A cross-origin image cannot be read: use the drawn face instead.
        sprite = paint(textureFor(drawnFace(), Math.max(16, r * 3)), r, (step / steps) * Math.PI * 2);
      }
      remember(id, sprite);
    } else {
      sprites.delete(id); // mark as recently used
      sprites.set(id, sprite);
    }

    const world = (sprite.width / r) * radius; // sprite size in context units
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, x - world / 2, y - world / 2, world, world);
    ctx.imageSmoothingEnabled = smooth;
  }

  function clear() {
    sprites.clear();
    keyImage.clear();
    pixels = 0;
  }

  return { draw, clear };
}

/**
 * A made-up selfie for tests and demos: an oval face with eyes, nose and mouth on a
 * square canvas, the way the phone crops a photo. Not a real person.
 */
export function testFace({ skin = "#e2b08c", hair = "#3b2a20", shirt = "#4f9fe0", size = 128 } = {}) {
  const c = canvasOf(size, size);
  const g = c.getContext("2d");
  const s = size / 128;
  g.fillStyle = "#ffffff"; // a JPEG has no transparency: the corners are white
  g.fillRect(0, 0, size, size);
  g.save();
  g.beginPath();
  g.ellipse(64 * s, 64 * s, 60 * s, 64 * s, 0, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = hair;
  g.fillRect(0, 0, size, size);
  g.fillStyle = shirt;
  g.fillRect(0, 112 * s, size, 16 * s);
  g.fillStyle = skin;
  g.beginPath();
  g.ellipse(64 * s, 72 * s, 38 * s, 46 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = hair; // fringe
  g.beginPath();
  g.ellipse(60 * s, 34 * s, 44 * s, 18 * s, -0.15, 0, Math.PI * 2);
  g.fill();
  const dot = (x, y, rx, ry, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x * s, y * s, rx * s, ry * s, 0, 0, Math.PI * 2);
    g.fill();
  };
  dot(48, 66, 8, 5, "#ffffff");
  dot(80, 66, 8, 5, "#ffffff");
  dot(49, 66, 4, 4, "#2b4f7a");
  dot(81, 66, 4, 4, "#2b4f7a");
  g.fillStyle = hair;
  g.fillRect(38 * s, 54 * s, 18 * s, 4 * s);
  g.fillRect(72 * s, 54 * s, 18 * s, 4 * s);
  dot(64, 84, 5, 8, "#c98a6a");
  dot(64, 100, 13, 5, "#a63c3c");
  dot(64, 98, 11, 3, skin);
  g.restore();
  return c;
}
