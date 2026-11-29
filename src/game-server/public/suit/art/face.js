// What shows in the porthole: the selfie as art pixels, or the dark-glass face.

import { C } from "../../ship/art/pixels.js";

/**
 * Shrink a loaded picture to a gw x gh window. Returns one "#rrggbb" per pixel.
 * A drawn test face (a canvas, public/common/head.js) is cropped to eyes and mouth by `crop` and `centre`, as tuned on
 * the sheets. A real selfie (an image from the server) is the face scan's oval, so the face fills the picture: the
 * whole oval is fitted into the window, `fit` times larger for a margin (fix plan C2; a real selfie was zoomed in
 * too far). The cloud's square head texture is the oval's middle square, so its oval is taken as 1.375 x as tall.
 * `punch` (0..1) keeps dark features (eyes, brows, mouth) from fading into the skin.
 */
export const OVAL = 1.375; // the scan oval's height / width (play/style.css #cam 3:4, #oval 64% x 66%)
export function photo(image, gw, gh, { crop = 0.78, centre = 0.57, punch = 0, fit = 0.9 } = {}) {
  const N = 5; // samples per window pixel, each way
  const c = document.createElement("canvas");
  c.width = gw * N;
  c.height = gh * N;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  let cropW, cropH, left, top;
  if (typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement) {
    const side = Math.min(width, height);
    cropW = side * crop;
    cropH = (cropW * gh) / gw;
    left = (width - cropW) / 2;
    top = (height - side) / 2 + side * centre - cropH / 2;
  } else {
    const ovalH = Math.max(height, width * OVAL);
    cropW = Math.max(width, (ovalH * gw) / gh) * fit;
    cropH = (cropW * gh) / gw;
    left = (width - cropW) / 2;
    top = (height - cropH) / 2;
    g.fillStyle = "#24344d"; // the glass, wherever the margin reaches past the picture
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(image, 0, 0, width, 1, 0, 0, c.width, c.height); // ... in the colour along the photo's top edge
  }
  // The whole picture is drawn into a destination box (not a source box), so a box past the edges works in Safari too.
  const k = c.width / cropW;
  g.drawImage(image, -left * k, -top * k, width * k, height * k);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  const light = ([r, green, b]) => 0.3 * r + 0.55 * green + 0.15 * b;
  const mean = (list) => [0, 1, 2].map((k) => list.reduce((sum, p) => sum + p[k], 0) / list.length);
  const hex = (n) => Math.round(n).toString(16).padStart(2, "0");
  return Array.from({ length: gw * gh }, (_, i) => {
    const samples = [];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const j = ((Math.floor(i / gw) * N + y) * c.width + (i % gw) * N + x) * 4;
        samples.push([data[j], data[j + 1], data[j + 2]]);
      }
    }
    let color = mean(samples);
    const dark = mean(samples.sort((p, q) => light(p) - light(q)).slice(0, 7));
    const gap = light(color) - light(dark);
    const pull = punch * Math.max(0, Math.min(1, (gap - 18) / 40));
    color = color.map((v, k) => v + (dark[k] - v) * pull);
    return `#${color.map(hex).join("")}`;
  });
}

const MOUTHS = {
  grin: [[3, 6], [4, 7], [5, 7], [6, 7], [7, 7], [8, 6]],
  flat: [[4, 7], [5, 7], [6, 7], [7, 7]],
  wow: [[5, 6], [6, 6], [5, 7], [6, 7]],
};

/**
 * Colour of one pixel of the walking sprite's glass. (u, v) runs over the window's own
 * box, gw wide and gh tall. `look` is {photo} or {kind: "grin" | "flat" | "wow" | "bot"}.
 */
export function glass(look, u, v, gw, gh) {
  if (look.photo) return look.photo[v * gw + u];
  const x = u - Math.floor((gw - 12) / 2);
  if (look.kind === "bot") {
    if (v === 5 && x >= 3 && x <= 8) return C.green[1];
    if (v === 4 && (x === 2 || x === 9)) return C.green[0];
  } else {
    if ([3, 4, 7, 8].includes(x) && v >= 2 && v <= 4) return (x === 3 || x === 7) && v === 2 ? "#ffffff" : "#c3f3ec";
    if (MOUTHS[look.kind].some(([mx, my]) => mx === x && my === v)) return "#c3f3ec";
  }
  if ((v === 0 && u < gw / 2 + 1) || (v === 1 && u < 3) || (v === 2 && u < 2)) return "#46699a";
  return v >= gh - 2 ? "#1b2740" : "#24344d";
}
