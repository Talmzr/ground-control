// The game server: serves the pages, keeps one live game, talks to phones and screens over WebSocket.
// Wire format: docs/PROTOCOL.md. Rules: game.js.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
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
const MAX_SCREENS = 10; // big screens + host pages; each one receives the full state 10 times a second
const HELLO_MS = 10_000; // a socket that has not said who it is by then is closed
const MAX_SELFIE = 300 * 1024;
const PUBLIC = fileURLToPath(new URL("./public/", import.meta.url));
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".md": "text/plain",
};

const ship = createShip(JSON.parse(readFileSync(join(PUBLIC, "ship/ship-map.json"))));
let game, bots, missionId;
const cloud = await createCloud(); // null unless the Azure settings are present (local runs, tests)
const tokens = new Map(); // token -> playerId, so a phone that reconnects is the same player
// Selfies are served from memory: the raw photo at once, replaced by the face texture when the avatar
// function is done (cloud only). Blob Storage holds the copies only while the avatar function works on them.
// Each picture gets a fresh unguessable address (/avatar/<uuid>), so nobody can walk through p1, p2, ...
const selfies = new Map(); // playerId -> JPEG
const photoKeys = new Map(); // address key -> playerId
const sockets = new Set();

let teamCount = 3; // chosen on the host page; kept across resets
function newGame() {
  if (game) cloud?.deletePhotos(missionId, [...selfies.keys()]);
  game = createGame({ ship });
  game.setTeams(teamCount);
  bots = createBots(game, ship);
  missionId = randomUUID();
  tokens.clear();
  selfies.clear();
  photoKeys.clear();
  // Every phone must join the new game. Player ids start again at p1, so a phone that kept its old id could
  // mistake someone else (often a bot) for itself and never rejoin: its taps then went nowhere (28 Nov).
  for (const ws of sockets) {
    if (ws.role === "player") send(ws, { type: "rejoin" });
    ws.playerId = null;
  }
}
newGame();

const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));

/** Stores a player's picture and gives it a new address (the old one stops working). */
function setPhoto(playerId, jpeg) {
  for (const [key, id] of photoKeys) if (id === playerId) photoKeys.delete(key);
  const key = randomUUID();
  photoKeys.set(key, playerId);
  selfies.set(playerId, jpeg);
  game.players.get(playerId).avatar = `/avatar/${key}`;
}

const digest = (s) => createHash("sha256").update(String(s ?? "")).digest();
// Compared as hashes in constant time, so the answer time does not leak how much of the key was right.
const hostKeyOk = (key) => !HOST_KEY || timingSafeEqual(digest(key), digest(HOST_KEY));

async function onRequest(req, res) {
  const url = new URL(req.url, "http://x");
  const avatar = url.pathname.match(/^\/avatar\/([0-9a-f-]{36})$/);
  if (req.method === "GET" && avatar && photoKeys.has(avatar[1])) {
    res.writeHead(200, { "content-type": "image/jpeg", "cache-control": "private, max-age=3600" });
    return res.end(selfies.get(photoKeys.get(avatar[1])));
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
    setPhoto(playerId, body);
    cloud?.saveSelfie(missionId, playerId, body);
    return res.writeHead(204).end();
  }
  if (req.method !== "GET") return res.writeHead(405).end();
  if (url.pathname === "/healthz") return res.writeHead(200).end("ok");
  if (url.pathname === "/") return res.writeHead(302, { location: "/play/" }).end(); // the bare address is the phone page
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
    ws.greeted = true;
    const role = ["player", "screen", "host"].includes(msg.role) ? msg.role : "screen";
    // A phone says hello again on the same socket after a reset; a socket never changes what it is.
    if (ws.role && ws.role !== role) return;
    if (role === "host" && !hostKeyOk(msg.key)) return send(ws, { type: "error", message: "Wrong host key" }); // gets nothing
    if (role !== "player") {
      if (ws.role) return send(ws, { type: "welcome", role });
      const watching = [...sockets].filter((s) => s.role === "screen" || s.role === "host").length;
      if (watching >= MAX_SCREENS) {
        send(ws, { type: "error", message: "Too many screens connected" });
        return ws.close();
      }
      ws.role = role;
      return send(ws, { type: "welcome", role });
    }
    ws.role = role;
    let playerId = tokens.get(msg.token);
    let token = msg.token;
    if (!game.players.has(playerId)) {
      if (game.players.size >= MAX_PLAYERS) return send(ws, { type: "error", message: "The game is full" });
      const old = playerId; // a phone that dropped in the lobby (the lobby forgets it) comes back with this game's token
      playerId = game.join(msg.name, { suit: msg.suit }).id;
      // Same game, same phone: keep its token and its face, so it is not asked for a new selfie (fix plan A10).
      if (!old) token = randomUUID();
      else if (selfies.has(old)) {
        setPhoto(playerId, selfies.get(old));
        selfies.delete(old);
        for (const [key, id] of photoKeys) if (id === old) photoKeys.delete(key);
        cloud?.deletePhotos(missionId, [old]); // no Blob copy left under the old id (it uses the raw photo from now on)
      }
      tokens.set(token, playerId);
    }
    game.players.get(playerId).connected = true;
    ws.playerId = playerId;
    // The voyage points per station, once: the phone labels its START +N button with the server's numbers.
    const taskPoints = Object.fromEntries(Object.entries(game.cfg.voyage.tasks).map(([room, t]) => [room, t.points]));
    send(ws, { type: "welcome", role: "player", playerId, token, taskPoints });
    const secret = game.secret(playerId);
    if (secret) send(ws, { type: "secret", ...secret });
  } else if (msg.type === "host" && ws.role === "host") {
    if (msg.action === "start") game.start();
    else if (msg.action === "reset") newGame();
    else if (msg.action === "teams" && game.setTeams(msg.n)) teamCount = game.teams.length;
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
  setTimeout(() => !ws.greeted && ws.close(), HELLO_MS);
  ws.on("message", (raw) => onMessage(ws, raw));
  ws.on("close", () => {
    sockets.delete(ws);
    if (ws.playerId) game.leave(ws.playerId);
  });
  ws.on("error", () => {});
});

cloud?.onDirector((ev) => {
  if (ev.missionId !== missionId || !(Date.now() - ev.at < 20_000)) return; // another game's, or too old
  game.directorEvent(ev);
});
cloud?.onAvatar(async ({ missionId: mission, playerId }) => {
  if (mission !== missionId || !game.players.has(playerId)) return;
  const face = await cloud.loadFace(`face/${mission}.${playerId}.jpg`);
  if (mission !== missionId || !game.players.has(playerId)) return; // a new game started while we downloaded
  setPhoto(playerId, face);
  cloud.deletePhotos(mission, [playerId]); // the face is in memory now; Blob Storage keeps no copy
});

setInterval(() => {
  bots.step(TICK);
  game.tick(TICK);
  const events = game.drain();
  const over = events.find((e) => e.type === "over");
  cloud?.tick(game, missionId);
  if (over) cloud?.missionEnded(missionEnded(game, missionId, over.result));
  const state = JSON.stringify({ type: "state", ...game.snapshot(), events });
  const privates = game.drainPrivate(); // replies for one phone (voyage tasks)
  // Secrets change when the game starts, when someone joins late, and after a verdict.
  const tellSecrets = events.some((e) => ["started", "team", "verdict"].includes(e.type));
  for (const ws of sockets) {
    if (ws.readyState !== 1 || !ws.role) continue;
    ws.send(state);
    if (ws.playerId) for (const [id, msg] of privates) if (id === ws.playerId) send(ws, msg);
    if (tellSecrets && ws.playerId) {
      const secret = game.secret(ws.playerId);
      if (secret) send(ws, { type: "secret", ...secret });
    }
  }
}, TICK * 1000);

server.listen(PORT, () => console.log(`Ground Control on http://localhost:${PORT}`));
