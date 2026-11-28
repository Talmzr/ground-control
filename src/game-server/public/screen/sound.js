// Chiptune sound made by code (Web Audio, no audio files), shared by the big screen and the phones.
// Browsers only allow sound after a tap or click, so each page calls `unlock()` from its first one (iOS too).
// Each page sets its own volume and mute key with `setup()`; the mute choice is remembered on that device.

let ac = null;
let master = null;
let volume = 0.18;
let muted = false;
let muteKey = null;
const last = new Map(); // effect -> when it last played: 30 players doing the same thing stay one sound
const recent = []; // start times of the latest effects, for the overall limit below
const BUDGET = { count: 5, window: 0.5 }; // at most 5 effects in any half second, whatever they are

export function setup(options = {}) {
  volume = options.volume ?? volume;
  muteKey = options.muteKey ?? null;
  try {
    muted = muteKey !== null && localStorage.getItem(muteKey) === "1";
  } catch {} // no storage (private mode): just not remembered
}

export function unlock() {
  try {
    if (!ac) {
      ac = new AudioContext();
      master = ac.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(ac.destination);
      const silent = ac.createBufferSource(); // iOS unlocks audio only once something starts inside the tap
      silent.buffer = ac.createBuffer(1, 1, ac.sampleRate);
      silent.connect(master);
      silent.start();
    }
    return ac.resume();
  } catch {
    return null; // no Web Audio: the game runs silent
  }
}
export const soundOn = () => Boolean(ac) && ac.state === "running" && !muted;
export const isMuted = () => muted;

/** Mute or unmute this page; remembered on this device. Returns true when muted. */
export function toggleMute() {
  muted = !muted;
  try {
    if (muteKey) localStorage.setItem(muteKey, muted ? "1" : "0");
  } catch {}
  if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ac.currentTime, 0.05);
  return muted;
}

function tone(freq, length, { type = "square", at = 0, slide = 0, volume = 0.5, to = master } = {}) {
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(to);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

let noiseBuffer = null;
function noiseSource(loop = false) {
  if (!noiseBuffer) {
    noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = loop;
  return src;
}

/** A burst of filtered noise that fades out; `sweep` slides the filter to that frequency (a whoosh). */
function noise(length, { at = 0, volume = 0.4, low = 800, sweep = 0 } = {}) {
  const t = ac.currentTime + at;
  const src = noiseSource();
  const filter = ac.createBiquadFilter();
  filter.frequency.setValueAtTime(low, t);
  if (sweep) filter.frequency.exponentialRampToValueAtTime(sweep, t + length);
  const gain = ac.createGain();
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
  src.stop(t + length + 0.02);
}

const notes = (list, { step = 0.08, length = 0.1, type = "square", volume = 0.3 } = {}) =>
  list.forEach((f, i) => tone(f, length, { at: i * step, type, volume }));

const EFFECTS = {
  // Big screen
  blip: () => tone(880 + Math.random() * 440, 0.08, { volume: 0.3 }),
  countdown: () => [0, 0.5, 1].forEach((at, i) => tone(i === 2 ? 880 : 440, 0.12, { at, type: "triangle", volume: 0.4 })),
  liftoff: () => { noise(2.4, { volume: 0.6, low: 300, sweep: 120 }); tone(110, 2, { slide: 3, type: "sawtooth", volume: 0.15 }); },
  task: () => notes([988, 1319], { step: 0.06, volume: 0.22 }),
  task15: () => notes([988, 1319, 1568], { step: 0.06, volume: 0.22 }),
  hit: () => { tone(1400, 0.12, { slide: 0.25, volume: 0.18 }); noise(0.1, { at: 0.06, volume: 0.25, low: 2500 }); },
  miss: () => { tone(180, 0.25, { slide: 0.5, type: "triangle", volume: 0.5 }); noise(0.2, { volume: 0.3, low: 400 }); },
  boom: () => noise(0.35, { volume: 0.5, low: 600 }),
  alarm: () => [0, 0.16, 0.32, 0.48].forEach((at, i) => tone(i % 2 ? 495 : 660, 0.14, { at, type: "sawtooth", volume: 0.16 })),
  sting: () => [440, 415, 392, 370].forEach((f, i) => tone(f, 0.16, { at: i * 0.12, type: "sawtooth", volume: 0.22 })),
  repaired: () => { tone(220, 0.08, { volume: 0.3 }); noise(0.06, { volume: 0.2, low: 3000 }); notes([523, 784, 1047], { step: 0.07, volume: 0.22 }); },
  descent: () => noise(1.6, { volume: 0.35, low: 2000, sweep: 200 }),
  clank: () => { tone(220, 0.1, { volume: 0.3 }); noise(0.08, { volume: 0.25, low: 3000 }); },
  thud: () => { tone(90, 0.3, { slide: 0.5, type: "triangle", volume: 0.7 }); noise(0.3, { volume: 0.4, low: 300 }); },
  powerup: () => { tone(220, 0.45, { slide: 4, type: "triangle", volume: 0.3 }); tone(880, 0.2, { at: 0.42, volume: 0.15 }); },
  coin: () => notes([1319, 1760], { step: 0.05, length: 0.07, volume: 0.15 }),
  points: () => notes([784, 988, 1175, 1568], { step: 0.07, volume: 0.25 }),
  good: () => notes([523, 659, 784], { volume: 0.25 }),
  bad: () => tone(196, 0.4, { slide: 0.6, type: "sawtooth", volume: 0.3 }),
  stamp: () => { tone(80, 0.2, { type: "triangle", volume: 0.8 }); noise(0.12, { volume: 0.4, low: 1500 }); },
  drumroll: () => { for (let i = 0; i < 24; i++) noise(0.05, { at: i * 0.06, volume: 0.12 + i * 0.01, low: 900 }); },
  fanfare: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i === 7 ? 0.6 : 0.13, { at: [0, 0.12, 0.24, 0.4, 0.6, 0.8, 0.95, 1.1][i], volume: 0.25 })),
  podium: () => {
    for (let i = 0; i < 10; i++) noise(0.05, { at: i * 0.07, volume: 0.1 + i * 0.015, low: 900 });
    [523, 659, 784, 1047].forEach((f) => tone(f, 1.2, { at: 0.75, type: "triangle", volume: 0.12 }));
  },
  // Phones (quieter page volume, see play.js)
  tap: () => tone(1200, 0.03, { volume: 0.25 }),
  confirm: () => notes([660, 990], { step: 0.06, length: 0.08, volume: 0.3 }),
  done: () => notes([784, 1047, 1568], { step: 0.07, volume: 0.3 }),
  secret: () => notes([294, 277], { step: 0.18, length: 0.22, type: "triangle", volume: 0.4 }), // the same for crew and moles
};

/** Play one effect, unless the same one played within `gap` seconds or the page is already busy. */
export function play(name, gap = 0.08) {
  if (!soundOn() || !EFFECTS[name]) return;
  const now = ac.currentTime;
  if (now - (last.get(name) ?? -1) < gap) return;
  while (recent.length && now - recent[0] > BUDGET.window) recent.shift();
  if (recent.length >= BUDGET.count) return;
  recent.push(now);
  last.set(name, now);
  EFFECTS[name]();
}

// ---------- ambient bed: one quiet loop per stage, faded in and out ----------
// notes: a soft drone; noise: wind or rumble; ticks: a sparse figure on top (seconds between, pitches).
const BEDS = {
  lobby: { notes: [220, 277.2, 329.6], type: "sine", filter: 900 },
  launch: { notes: [55, 82.4], type: "sawtooth", filter: 160, noise: 140 },
  voyage: { notes: [110, 164.8], type: "triangle", filter: 600, ticks: { every: 2.6, pitch: [880, 1175, 1319, 988], volume: 0.05 } },
  landing: { notes: [73.4], type: "sine", filter: 400, noise: 600 },
  base: { notes: [146.8, 220], type: "triangle", filter: 500, ticks: { every: 0.55, pitch: [294, 440, 370, 587, 440, 370], volume: 0.035 } },
};
BEDS.draw = BEDS.lobby;
let bed = null; // { stage, gain, nodes, next, step }

function startBed(stage) {
  const spec = BEDS[stage];
  const t = ac.currentTime;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.setTargetAtTime(0.22, t, 1.2);
  gain.connect(master);
  const filter = ac.createBiquadFilter();
  filter.frequency.value = spec.filter;
  filter.connect(gain);
  const lfo = ac.createOscillator(); // slow breathing on the filter
  const depth = ac.createGain();
  lfo.frequency.value = 0.07;
  depth.gain.value = spec.filter * 0.4;
  lfo.connect(depth).connect(filter.frequency);
  const nodes = [lfo];
  for (const f of spec.notes) {
    for (const detune of [-5, 5]) {
      const osc = ac.createOscillator();
      osc.type = spec.type;
      osc.frequency.value = f;
      osc.detune.value = detune;
      const g = ac.createGain();
      g.gain.value = 0.18 / spec.notes.length;
      osc.connect(g).connect(filter);
      nodes.push(osc);
    }
  }
  if (spec.noise) {
    const src = noiseSource(true);
    const nf = ac.createBiquadFilter();
    nf.frequency.value = spec.noise;
    const g = ac.createGain();
    g.gain.value = 0.25;
    src.connect(nf).connect(g).connect(gain);
    nodes.push(src);
  }
  nodes.forEach((n) => n.start(t));
  return { stage, spec, gain, nodes, next: t + 1, step: 0 };
}

/** Call every frame with the stage the room is in (null for silence). Changes fade over a second or two. */
export function ambient(stage) {
  if (!ac || ac.state !== "running") return;
  const want = BEDS[stage] ? stage : null;
  if ((bed?.stage ?? null) !== want && !(bed && BEDS[bed.stage] === BEDS[want])) {
    if (bed) {
      const old = bed;
      old.gain.gain.setTargetAtTime(0, ac.currentTime, 0.5);
      old.nodes.forEach((n) => n.stop(ac.currentTime + 3));
    }
    bed = want ? startBed(want) : null;
  }
  const ticks = bed?.spec.ticks;
  if (ticks && !muted && ac.currentTime >= bed.next) {
    tone(ticks.pitch[bed.step++ % ticks.pitch.length], 0.25, { type: "triangle", volume: ticks.volume, to: bed.gain });
    bed.next = ac.currentTime + ticks.every;
  }
}
