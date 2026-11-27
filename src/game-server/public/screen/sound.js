// Chiptune effects made by code. Browsers only allow sound after a click, so `unlock()` runs on the first one.

let ac = null;
let master = null;
const last = new Map(); // effect -> time last played, so 30 bots firing at once stay one sound

export function unlock() {
  if (ac) return ac.resume();
  ac = new AudioContext();
  master = ac.createGain();
  master.gain.value = 0.25;
  master.connect(ac.destination);
}
export const soundOn = () => Boolean(ac) && ac.state === "running";

function tone(freq, length, { type = "square", at = 0, slide = 0, volume = 0.5 } = {}) {
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

function noise(length, { at = 0, volume = 0.4, low = 800 } = {}) {
  const t = ac.currentTime + at;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * length), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.frequency.value = low;
  const gain = ac.createGain();
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

const EFFECTS = {
  blip: () => tone(880 + Math.random() * 440, 0.08, { volume: 0.3 }),
  laser: () => tone(1400, 0.14, { slide: 0.25, volume: 0.25 }),
  boom: () => noise(0.35, { volume: 0.6, low: 600 }),
  alarm: () => [0, 0.18].forEach((at) => tone(660, 0.14, { at, type: "sawtooth", volume: 0.25 })),
  fixed: () => [0, 0.07].forEach((at, i) => tone(660 * (i + 1), 0.08, { at, volume: 0.3 })),
  rumble: () => noise(1.6, { volume: 0.5, low: 200 }),
  liftoff: () => { noise(2.4, { volume: 0.7, low: 300 }); tone(110, 2, { slide: 3, type: "sawtooth", volume: 0.2 }); },
  clank: () => { tone(220, 0.1, { volume: 0.4 }); noise(0.08, { volume: 0.3, low: 3000 }); },
  thud: () => { tone(90, 0.3, { slide: 0.5, type: "triangle", volume: 0.8 }); noise(0.3, { volume: 0.5, low: 300 }); },
  sting: () => [440, 415, 392, 370].forEach((f, i) => tone(f, 0.16, { at: i * 0.12, type: "sawtooth", volume: 0.3 })),
  good: () => [523, 659, 784].forEach((f, i) => tone(f, 0.12, { at: i * 0.08, volume: 0.3 })),
  bad: () => tone(196, 0.4, { slide: 0.6, type: "sawtooth", volume: 0.35 }),
  stamp: () => { tone(80, 0.2, { type: "triangle", volume: 0.9 }); noise(0.12, { volume: 0.5, low: 1500 }); },
  drumroll: () => { for (let i = 0; i < 24; i++) noise(0.05, { at: i * 0.06, volume: 0.15 + i * 0.01, low: 900 }); },
  fanfare: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i === 7 ? 0.6 : 0.13, { at: [0, 0.12, 0.24, 0.4, 0.6, 0.8, 0.95, 1.1][i], volume: 0.3 })),
};

export function play(name, gap = 0.08) {
  if (!soundOn() || !EFFECTS[name]) return;
  const now = ac.currentTime;
  if (now - (last.get(name) ?? -1) < gap) return;
  last.set(name, now);
  EFFECTS[name]();
}
