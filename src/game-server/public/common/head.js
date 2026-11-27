// Round heads with the player's selfie on the front, flat (2D), for every scene.
// No dependencies. Each head is painted once per (player, size) into a small pixel
// sprite with a dark outline, so drawing many heads per frame is only drawImage.
//
//   import { createHeads } from "/common/head.js";
//   const heads = createHeads();
//   heads.draw(ctx, { image, x, y, radius, key });
//
// image   HTMLImageElement, ImageBitmap or canvas with the face (an oval crop is fine),
//         or null for a drawn default face.
// x, y    head centre, radius: in the context's current units (its transform is honoured,
//         so a head drawn inside a scaled world is still sharp).
// key     optional cache id (player id). Without it the image object itself is the key.
// A `yaw` is accepted and ignored: heads were 3D once and callers may still pass it.

const INK = [21, 20, 27]; // the ship art's outline colour (#15141b)
const ART_MAX = 28; // largest head radius in art pixels; bigger heads are these pixels scaled up
const HAIR = [91, 58, 41]; // shown where the photo is transparent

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

/** One flat head: the photo's oval stretched over a disc of radius r art pixels, outlined. */
function paint(image, r) {
  const ts = Math.max(16, r * 3);
  const t = canvasOf(ts, ts).getContext("2d", { willReadFrequently: true });
  t.imageSmoothingQuality = "high";
  t.drawImage(image, 0, 0, ts, ts);
  const { data } = t.getImageData(0, 0, ts, ts);

  const size = r * 2 + 3; // one pixel each side for the outline, one spare
  const c = canvasOf(size, size);
  const g = c.getContext("2d");
  const out = g.createImageData(size, size);
  const px = out.data;
  const centre = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5 - centre) / r;
      const ny = (y + 0.5 - centre) / r;
      const d = Math.hypot(nx, ny);
      const i = (y * size + x) * 4;
      if (d > 1) {
        // A dark ring round the disc, as on every sprite in the ship art.
        if (d * r <= r + 1.15) [px[i], px[i + 1], px[i + 2], px[i + 3]] = [...INK, 255];
        continue;
      }
      const u = Math.min(ts - 1, Math.floor((0.5 + 0.47 * nx) * ts));
      const v = Math.min(ts - 1, Math.floor((0.5 + 0.47 * ny) * ts));
      const j = (v * ts + u) * 4;
      const color = data[j + 3] < 128 ? HAIR : [data[j], data[j + 1], data[j + 2]];
      [px[i], px[i + 1], px[i + 2], px[i + 3]] = [...color, 255];
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}

export function createHeads() {
  const sprites = new Map(); // "key|r" -> canvas
  const keyImage = new Map(); // key -> image last drawn with it
  const anonymous = new WeakMap(); // image -> generated key
  let nextId = 0;

  function draw(ctx, { image = null, x, y, radius, key }) {
    if (!(radius > 0) || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const face = ready(image) ? image : drawnFace();
    if (key === undefined || key === null) {
      if (!anonymous.has(face)) anonymous.set(face, `img${nextId++}`);
      key = anonymous.get(face);
    }
    if (keyImage.get(key) !== face) {
      // A new selfie for the same player: drop that player's old sprites.
      for (const id of [...sprites.keys()]) if (id.startsWith(`${key}|`)) sprites.delete(id);
      keyImage.set(key, face);
    }

    // Size the sprite in real screen pixels, so it stays sharp under the context's scale.
    const m = ctx.getTransform();
    const r = Math.min(Math.max(2, Math.round(radius * (Math.hypot(m.a, m.b) || 1))), ART_MAX);
    const id = `${key}|${r}`;
    let sprite = sprites.get(id);
    if (!sprite) {
      try {
        sprite = paint(face, r);
      } catch {
        sprite = paint(drawnFace(), r); // a cross-origin image cannot be read
      }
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
