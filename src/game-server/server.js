// The game server: serves the pages, keeps one live game, talks to phones and screens over WebSocket.
// Wire format: docs/PROTOCOL.md. Rules: game.js.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { createGame } from "./game.js";
import { createBots } from "./bots.js";
import { createShip } from "./public/ship/ship-map.js";
import { createCloud, missionEnded } from "./cloud.js";

const PORT = Number(process.env.PORT ?? 8080);
const HOST_KEY = process.env.HOST_KEY ?? ""; // set in the container's settings, never in the repo; empty = open (local)
const TICK = 0.1;
const MAX_PLAYERS = 120;
const MAX_SELFIE = 300 * 1024;
const PUBLIC = fileURLToPath(new URL("./public/", import.meta.url));
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".md": "text/plain",
};

const ship = createShip(JSON.parse(readFileSync(join(PUBLIC, "ship/ship-map.json"))));
let game, bots, missionId, lastRoomAt;
const cloud = await createCloud(); // null unless the Azure settings are present (local runs, tests)
const faces = new Set(); // players whose face texture came back from the avatar function
const tokens = new Map(); // token -> playerId, so a phone that reconnects is the same player
// Selfies are served from memory: the raw photo at once, replaced by the face texture when the avatar
// function is done (cloud only). Blob Storage holds the copies the functions work on.
const selfies = new Map();
const sockets = new Set();

function newGame() {
  game = createGame({ ship });
  bots = createBots(game, ship);
  missionId = randomUUID();
  lastRoomAt = null;
  tokens.clear();
  selfies.clear();
  faces.clear();
  for (const ws of sockets) ws.playerId = null;
}
newGame();

const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));

async function onRequest(req, res) {
  const url = new URL(req.url, "http://x");
  const avatar = url.pathname.match(/^\/avatar\/(p\d+)$/);
  if (req.method === "GET" && avatar && selfies.has(avatar[1])) {
    res.writeHead(200, { "content-type": "image/jpeg", "cache-control": "no-store" });
    return res.end(selfies.get(avatar[1]));
  }
  if (req.method === "POST" && url.pathname === "/selfie") {
    const playerId = tokens.get(req.headers["x-token"]);
    const player = game.players.get(playerId);
    if (!player || req.headers["content-type"] !== "image/jpeg") return res.writeHead(400).end();
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_SELFIE) return res.writeHead(413).end();
      chunks.push(chunk);
    }
    const body = Buffer.concat(chunks);
    if (body[0] !== 0xff || body[1] !== 0xd8) return res.writeHead(400).end(); // not a JPEG
    selfies.set(playerId, body);
    player.avatar = `/avatar/${playerId}?v=${Date.now()}`;
    cloud?.saveSelfie(missionId, playerId, body);
    return res.writeHead(204).end();
  }
  if (req.method !== "GET") return res.writeHead(405).end();
  if (url.pathname === "/healthz") return res.writeHead(200).end("ok");
  const path = normalize(join(PUBLIC, decodeURIComponent(url.pathname)));
  if (!path.startsWith(PUBLIC)) return res.writeHead(403).end();
  try {
    const file = await readFile(url.pathname.endsWith("/") ? join(path, "index.html") : path);
    res.writeHead(200, { "content-type": TYPES[extname(path) || ".html"] ?? "application/octet-stream" });
    res.end(file);
  } catch {
    res.writeHead(404).end("Not found");
  }
}

function onMessage(ws, raw) {
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }
  if (!msg || typeof msg.type !== "string") return;

  if (msg.type === "hello") {
    ws.role = ["player", "screen", "host"].includes(msg.role) ? msg.role : "screen";
    if (ws.role === "host" && HOST_KEY && msg.key !== HOST_KEY) {
      ws.role = "screen";
      return send(ws, { type: "error", message: "Wrong host key" });
    }
    if (ws.role !== "player") return send(ws, { type: "welcome", role: ws.role });
    let playerId = tokens.get(msg.token);
    let token = msg.token;
    if (!game.players.has(playerId)) {
      if (game.players.size >= MAX_PLAYERS) return send(ws, { type: "error", message: "The game is full" });
      playerId = game.join(msg.name).id;
      token = randomUUID();
      tokens.set(token, playerId);
    }
    game.players.get(playerId).connected = true;
    ws.playerId = playerId;
    send(ws, { type: "welcome", role: "player", playerId, token });
    const secret = game.secret(playerId);
    if (secret) send(ws, { type: "secret", ...secret });
  } else if (msg.type === "host" && ws.role === "host") {
    if (msg.action === "start") game.start();
    else if (msg.action === "reset") newGame();
    else if (msg.action === "addBots") {
      const n = Math.min(Number(msg.n) || 0, MAX_PLAYERS - game.players.size);
      for (let i = 0; i < n; i++) game.join(`Bot ${game.players.size + 1}`, { bot: true });
    }
  } else if (ws.playerId) game.input(ws.playerId, msg);
}

const server = createServer((req, res) => onRequest(req, res).catch(() => res.writeHead(500).end()));
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 4096 });
wss.on("connection", (ws) => {
  sockets.add(ws);
  ws.on("message", (raw) => onMessage(ws, raw));
  ws.on("close", () => {
    sockets.delete(ws);
    if (ws.playerId) game.leave(ws.playerId);
  });
  ws.on("error", () => {});
});

cloud?.onDirector((ev) => {
  if (ev.missionId !== missionId || !(Date.now() - ev.at < 20_000)) return; // another game's, or too old
  if (game.directorEvent(ev) && ev.room) lastRoomAt = game.clock;
});
cloud?.onAvatar(async ({ missionId: mission, playerId }) => {
  if (mission !== missionId || !game.players.has(playerId)) return;
  const face = await cloud.loadFace(`face/${mission}.${playerId}.jpg`);
  if (mission !== missionId) return; // a new game started while we downloaded
  selfies.set(playerId, face);
  faces.add(playerId);
  game.players.get(playerId).avatar = `/avatar/${playerId}?v=${Date.now()}`;
});

setInterval(() => {
  bots.step(TICK);
  game.tick(TICK);
  const events = game.drain();
  const over = events.find((e) => e.type === "over");
  cloud?.saveSummary(game, missionId, lastRoomAt, !!over);
  if (over) cloud?.missionEnded(missionEnded(game, missionId, over.result, faces));
  const state = JSON.stringify({ type: "state", ...game.snapshot(), events });
  // Secrets change when the game starts, when someone joins late, and after a verdict.
  const tellSecrets = events.some((e) => ["started", "team", "verdict"].includes(e.type));
  for (const ws of sockets) {
    if (ws.readyState !== 1 || !ws.role) continue;
    ws.send(state);
    if (tellSecrets && ws.playerId) {
      const secret = game.secret(ws.playerId);
      if (secret) send(ws, { type: "secret", ...secret });
    }
  }
}, TICK * 1000);

server.listen(PORT, () => console.log(`Ground Control on http://localhost:${PORT}`));
