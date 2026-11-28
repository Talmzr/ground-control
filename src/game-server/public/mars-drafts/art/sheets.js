// The picture sheets saved in docs/design/mars-drafts/.

import { Pix } from "../../ship/art/pixels.js";
import { C, TEAM, drawCharacter, text } from "../../screen/art.js";
import { H, W, text as pixText, title } from "../../tasks/art/screen.js";
import { growRing } from "./map.js";
import { noise, tone } from "../../stage-drafts/art/draft-kit.js";
import { SOIL } from "../../stage-drafts/art/landing.js";
import { ITEMS, M } from "./pieces.js";
import { PH, PW, phone, phones } from "./phone.js";
import { projector } from "./projector.js";
import { MOMENTS } from "./screens.js";
import { SIGNS, badge } from "./signs.js";

const BACK = "#0b0d15";
const MODULES = ["habitat", "solar", "greenhouse", "antenna", "garage"];

function canvas(w, h, color = BACK) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  return [c, g];
}

function framed(g, x, y, w, h) {
  g.fillStyle = C.frameHi;
  g.fillRect(x - 4, y - 4, w + 8, h + 8);
  g.fillStyle = C.ink;
  g.fillRect(x - 2, y - 2, w + 4, h + 4);
}

/** A patch of open Mars ground with nothing on it, in the map's colours. */
function soil(w, h) {
  const p = new Pix(w, h);
  const tones = SOIL.slice(1);
  const wide = noise(91);
  const fine = noise(17);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) p.set(x, y, tone(tones, 0.52 + (wide(x / 150, y / 150) - 0.5) * 0.7 + (fine(x / 18, y / 18) - 0.5) * 0.25, x, y));
  }
  return p.canvas();
}

/** The new signs, as one card the size of a phone screen. */
function signCard() {
  const p = new Pix(W, H);
  p.rect(0, 0, W, H, "#161926").rect(0, 0, W, 2, C.frameHi);
  title(p, "NEW SIGNS", W / 2, 24, "#ffffff", 2);
  Object.keys(SIGNS).forEach((name, i) => {
    const x = 30 + (i % 2) * 72;
    const y = 46 + Math.floor(i / 2) * 76;
    const art = badge(name);
    for (let j = 0; j < art.height; j++) {
      for (let k = 0; k < art.width; k++) {
        const v = art.data[j * art.width + k];
        if (v) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) p.set(x - 7 + k * 2 + a, y + j * 2 + b, v);
      }
    }
    pixText(p, name.toUpperCase(), x + 24, y + 70, "#d9d4ca");
  });
  return p;
}

/** Task screens, four across and two down, at twice their size. */
function taskSheet(cards) {
  const gap = 24;
  const [c, g] = canvas(4 * W * 2 + 5 * gap, 2 * H * 2 + 3 * gap);
  cards.forEach((card, i) => {
    const x = gap + (i % 4) * (W * 2 + gap);
    const y = gap + Math.floor(i / 4) * (H * 2 + gap);
    framed(g, x, y, W * 2, H * 2);
    g.drawImage(card.canvas(), x, y, W * 2, H * 2);
  });
  return c;
}

function phoneSheet() {
  const gap = 24;
  const [c, g] = canvas(4 * PW + 5 * gap, 2 * (PH + 40) + 3 * gap);
  phones().forEach((spec, i) => {
    const x = gap + (i % 4) * (PW + gap);
    const y = gap + Math.floor(i / 4) * (PH + 40 + gap);
    const [one, o] = canvas(PW, PH);
    phone(o, spec);
    framed(g, x, y, PW, PH);
    g.drawImage(one, x, y);
    text(g, spec.name, x + PW / 2, y + PH + 24, 3, "#d9d4ca");
  });
  return c;
}

/** Every new piece on the map, drawn at one art pixel per lane pixel and saved three times larger. */
function pieceSheet() {
  const [c, g] = canvas(780, 590);
  const put = (art, x, y, scale = 1) => g.drawImage(art, Math.round(x - (art.width * scale) / 2), Math.round(y - (art.height * scale) / 2), art.width * scale, art.height * scale);
  const heading = (label, x, y, w) => {
    g.fillStyle = "#2b3044";
    g.fillRect(x, y, w, 1);
    g.fillStyle = BACK;
    g.fillRect(x + 6, y - 5, label.length * 6 + 8, 11);
    text(g, label, x + 10, y, 1, C.amber[0], "left");
  };
  const ground = (x, y, w, h) => {
    g.drawImage(soil(w, h), x, y);
    g.strokeStyle = C.ink;
    g.lineWidth = 2;
    g.strokeRect(x, y, w, h);
  };
  text(g, "MARS PIECES", 16, 18, 2, "#ffffff", "left");

  heading("THE FIVE MODULES IN FOUR STATES", 12, 40, 560);
  const states = [["lander", "ON THE LANDER"], ["carried", "CARRIED"], ["placed", "NEEDS ASSEMBLY"], ["running", "RUNNING"]];
  ground(96, 62, 476, 354);
  MODULES.forEach((kind, i) => text(g, kind, 144 + i * 95, 52, 1, "#d9d4ca"));
  states.forEach(([state, label], row) => {
    const y = 106 + row * 88;
    text(g, label, 90, y, 1, "#d9d4ca", "right");
    MODULES.forEach((kind, i) => {
      const x = 144 + i * 95;
      if (state === "carried") {
        drawCharacter(g, { id: `c${i}` }, x, y + 32, 1.5, TEAM.red.color, 0);
        put(M.small(kind), x, y - 20);
      } else {
        put(M.module(kind, state), x, y);
        if (state === "placed") put(M.badge("wrench"), x + 26, y - 26);
      }
    });
  });

  heading("ICE DRILL", 588, 40, 180);
  ground(596, 52, 164, 64);
  put(M.drill(0), 636, 84);
  put(M.drill(1), 718, 84);

  heading("SUPPLY PAD", 588, 136, 180);
  ground(596, 148, 164, 52);
  [null, "battery", "food"].forEach((item, i) => {
    put(M.pad(), 624 + i * 54, 174, 1.5);
    if (item) put(M.item(item), 624 + i * 54, 172, 1.5);
  });

  heading("CARRIED ITEMS", 588, 220, 180);
  ground(596, 232, 164, 184);
  ITEMS.forEach((item, i) => {
    const y = 272 + i * 59;
    put(M.item(item), 622, y, 3);
    drawCharacter(g, { id: `i${i}` }, 690, y + 24, 1.5, TEAM.blue.color, 0);
    put(M.item(item), 690, y - 22, 1.5);
    text(g, item === "ice" ? "ICE" : item === "food" ? "FOOD" : "BATTERY", 735, y, 1, "#ffffff");
  });

  heading("CABLES - GROWING - LOOSE BOLTS - DUST", 12, 436, 756);
  ground(12, 448, 756, 66);
  for (const [x, lit, label] of [[24, false, "CABLE"], [146, true, "SUPPLYING"]]) {
    g.fillStyle = C.ink;
    g.fillRect(x, 476, 96, 7);
    g.fillStyle = lit ? TEAM.red.light : C.steel[0];
    g.fillRect(x + 2, 478, 92, 3);
    if (lit) for (let d = 12; d < 90; d += 22) {
      g.fillStyle = C.ink;
      g.fillRect(x + d - 5, 474, 10, 10);
      g.fillStyle = TEAM.red.color;
      g.fillRect(x + d - 3, 476, 6, 6);
    }
    text(g, label, x + 48, 503, 1, "#ffffff");
  }
  [0.15, 0.6, 1].forEach((part, i) => growRing(g, 282 + i * 56, 481, part, 20));
  put(M.bolts(0), 478, 481, 0.85);
  put(M.bolts(2), 552, 481, 0.85);
  [0, 1, 2].forEach((f) => put(M.devil(f), 626 + f * 50, 481, 0.85));

  heading("SIGNS", 12, 534, 756);
  Object.keys(SIGNS).forEach((name, i) => {
    put(M.badge(name), 100 + i * 82, 560);
    text(g, name, 100 + i * 82, 583, 1, "#d9d4ca");
  });
  const [big, b] = canvas(c.width * 3, c.height * 3);
  b.drawImage(c, 0, 0, big.width, big.height);
  return big;
}

export const SHEETS = {
  "tasks-assembly": () => taskSheet(MOMENTS.assembly.map((make) => make())),
  "tasks-more": () => taskSheet([...MOMENTS.more.map((make) => make()), signCard()]),
  pieces: pieceSheet,
  phone: phoneSheet,
  "big-screen": () => {
    const [c, g] = canvas(1920, 1080);
    projector(g);
    return c;
  },
};
