// The backdrop: dark space, a faint nebula, stars and a planet.
// Painted at half resolution and shown at double size.

import { Pix, random, rgba } from "./pixels.js";

// Sized for the tall rocket (960 x 1680) plus room around it for the flames and a wide screen.
export const SPACE = { left: -600, top: -300, width: 2160, height: 2300, color: "#090a11" };
const PLANET = { x: 1260, y: 1420, r: 390 };

function noise(seed) {
  const rand = random(seed);
  const size = 64;
  const grid = Float32Array.from({ length: size * size }, rand);
  const at = (x, y) => grid[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  const smooth = (t) => t * t * (3 - 2 * t);
  const value = (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx;
    const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx;
    return top + (bottom - top) * fy;
  };
  return (x, y) => value(x, y) * 0.57 + value(x * 2.1, y * 2.1) * 0.29 + value(x * 4.3, y * 4.3) * 0.14;
}

export function paintSpace() {
  const pix = new Pix(SPACE.width / 2, SPACE.height / 2);
  const cloudA = noise(11);
  const cloudB = noise(29);
  const land = noise(53);
  const base = [9, 10, 17];
  for (let y = 0; y < pix.height; y++) {
    for (let x = 0; x < pix.width; x++) {
      const wx = x * 2 + SPACE.left;
      const wy = y * 2 + SPACE.top;
      // Soft banding keeps the clouds looking like pixel art.
      const step = (v) => Math.floor(Math.max(0, v) * 14 + ((x + y) % 2) * 0.5) / 14;
      const a = step((cloudA(wx / 330, wy / 330) - 0.48) * 2);
      const b = step((cloudB(wx / 260, wy / 260) - 0.54) * 2);
      let r = base[0] + a * 38 + b * 4;
      let g = base[1] + a * 17 + b * 34;
      let bl = base[2] + a * 48 + b * 40;

      const dx = (wx - PLANET.x) / PLANET.r;
      const dy = (wy - PLANET.y) / PLANET.r;
      const d = Math.hypot(dx, dy);
      if (d < 1) {
        const z = Math.sqrt(1 - d * d);
        const light = Math.max(0, -dx * 0.55 - dy * 0.72 + z * 0.28);
        const band = step(land(wx / 170 + dy * 2, wy / 70));
        const shade = 0.14 + step(light) * 0.95;
        r = (46 + band * 66) * shade;
        g = (28 + band * 34) * shade;
        bl = (40 + band * 22) * shade;
        if (d > 0.975) {
          r += light * 90;
          g += light * 60;
          bl += light * 60;
        }
      } else if (d < 1.09) {
        const glow = (1 - (d - 1) / 0.09) ** 2 * Math.max(0, -dx * 0.55 - dy * 0.72 + 0.25);
        r += step(glow) * 80;
        g += step(glow) * 46;
        bl += step(glow) * 56;
      }
      pix.data[y * pix.width + x] = ((255 << 24) | (bl << 16) | (g << 8) | r) >>> 0;
    }
  }

  const rand = random(5);
  const onPlanet = (x, y) => Math.hypot(x * 2 + SPACE.left - PLANET.x, y * 2 + SPACE.top - PLANET.y) < PLANET.r;
  const shades = ["#3d4158", "#6a7090", "#a9b0cc", "#eef0ff"].map(rgba);
  for (let i = 0; i < 2600; i++) {
    const x = Math.floor(rand() * pix.width);
    const y = Math.floor(rand() * pix.height);
    const k = Math.floor(rand() ** 2.6 * 4);
    if (!onPlanet(x, y)) pix.set(x, y, shades[k]);
  }
  for (let i = 0; i < 34; i++) {
    const x = Math.floor(rand() * pix.width);
    const y = Math.floor(rand() * pix.height);
    if (onPlanet(x, y)) continue;
    const warm = rand() < 0.3 ? "#ffd9a8" : "#dfe8ff";
    pix.rect(x - 1, y, 3, 1, `${warm}88`).rect(x, y - 1, 1, 3, `${warm}88`).rect(x, y, 1, 1, warm);
  }
  return pix.canvas();
}
