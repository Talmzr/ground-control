// The game server: serves the pages and runs many games at once, one per lobby. A big screen that opens /screen/
// creates a lobby with a short code and is its host (a secret token, kept by that screen); phones join a lobby by
// its code (/play/?room=CODE, from the screen's QR). Wire format: docs/PROTOCOL.md. Rules: game.js.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { createHash, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { createGame } from "./game.js";
import { createBots } from "./bots.js";
import { createShip } from "./public/ship/ship-map.js";
import { createCloud, missionEnded } from "./cloud.js";
import { pack, stateText } from "./pack.js";

const PORT = Number(process.env.PORT ?? 8080);
const TICK = 0.1;
const MAX_PLAYERS = 120; // per lobby
const MAX_LOBBIES = Number(process.env.MAX_LOBBIES ?? 20); // games running at once on this server
const MAX_SCREENS = 10; // screens per lobby; each one receives the full state 10 times a second
const IDLE_MS = 10 * 60_000; // a lobby nobody is connected to is deleted after this
const HELLO_MS = 10_000; // a socket that has not said who it is by then is closed
const MAX_SELFIE = 300 * 1024;
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I: easy to read off a projector
const PUBLIC = fileURLToPath(new URL("./public/", import.meta.url));
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".md": "text/plain",
};

const ship = createShip(JSON.parse(readFileSync(join(PUBLIC, "ship/ship-map.json"))));
const cloud = await createCloud(); // null unless the Azure settings are present (local runs, tests)
const lobbies = new Map(); // code -> lobby
// Selfies are served from memory: the raw photo at once, replaced by the face texture when the avatar function is
// done (cloud only). Each picture gets a fresh unguessable address (/avatar/<uuid>), so nobody can walk through them.
const photoKeys = new Map(); // address key -> [lobby code, playerId]
const sockets = new Set();

const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));
const digest = (s) => createHash("sha256").update(String(s ?? "")).digest();
// Compared as hashes in constant time, so the answer time does not leak how much of the token was right.
const sameSecret = (a, b) => timingSafeEqual(digest(a), digest(b));

function newCode() {
  for (;;) {
    const code = Array.from({ length: 4 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
    if (!lobbies.has(code)) return code;
  }
}

/** A new lobby, or null when this server already runs as many as it may. */
function createLobby() {
  if (lobbies.size >= MAX_LOBBIES) return null;
  const lobby = {
    code: newCode(), hostToken: randomUUID(), teamCount: 3, sockets: new Set(), tokens: new Map(), selfies: new Map(),
    lastActive: Date.now(), game: null, bots: null, missionId: null,
  };
  newGame(lobby);
  lobbies.set(lobby.code, lobby);
  return lobby;
}

/** A fresh game in the same lobby (Reset): same code and QR, new players. */
function newGame(lobby) {
  if (lobby.game) cloud?.deletePhotos(lobby.missionId, [...lobby.selfies.keys()]);
  lobby.game = createGame({ ship });
  lobby.game.setTeams(lobby.teamCount);
  lobby.bots = createBots(lobby.game, ship);
  lobby.missionId = randomUUID();
  lobby.tokens.clear();
  dropPhotos(lobby);
  // Every phone must join the new game. Player ids start again at p1, so a phone that kept its old id could
  // mistake someone else (often a bot) for itself and never rejoin: its taps then went nowhere (28 Nov).
  for (const ws of lobby.sockets) {
    if (ws.role === "player") send(ws, { type: "rejoin" });
    ws.playerId = null;
  }
}

function dropPhotos(lobby) {
  lobby.selfies.clear();
  for (const [key, [code]] of photoKeys) if (code === lobby.code) photoKeys.delete(key);
}

function closeLobby(lobby) {
  cloud?.deletePhotos(lobby.missionId, [...lobby.selfies.keys()]);
  dropPhotos(lobby);
  lobbies.delete(lobby.code);
}

/** Stores a player's picture and gives it a new address (the old one stops working). */
function setPhoto(lobby, playerId, jpeg) {
  for (const [key, [code, id]] of photoKeys) if (code === lobby.code && id === playerId) photoKeys.delete(key);
  const key = randomUUID();
  photoKeys.set(key, [lobby.code, playerId]);
  lobby.selfies.set(playerId, jpeg);
  lobby.game.players.get(playerId).avatar = `/avatar/${key}`;
}

const lobbyOfToken = (token) => [...lobbies.values()].find((l) => l.tokens.has(token)) ?? null;
const lobbyOfMission = (missionId) => [...lobbies.values()].find((l) => l.missionId === missionId) ?? null;

async function onRequest(req, res) {
  const url = new URL(req.url, "http://x");
  const avatar = url.pathname.match(/^\/avatar\/([0-9a-f-]{36})$/);
  if (req.method === "GET" && avatar && photoKeys.has(avatar[1])) {
    const [code, playerId] = photoKeys.get(avatar[1]);
    const jpeg = lobbies.get(code)?.selfies.get(playerId);
    if (jpeg) {
      res.writeHead(200, { "content-type": "image/jpeg", "cache-control": "private, max-age=3600" });
      return res.end(jpeg);
    }
  }
  if (req.method === "POST" && url.pathname === "/selfie") {
    const lobby = lobbyOfToken(req.headers["x-token"]);
    const playerId = lobby?.tokens.get(req.headers["x-token"]);
    const player = lobby?.game.players.get(playerId);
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
    setPhoto(lobby, playerId, body);
    cloud?.saveSelfie(lobby.missionId, playerId, body);
    return res.writeHead(204).end();
  }
  if (req.method !== "GET") return res.writeHead(405).end();
  if (url.pathname === "/healthz") return res.writeHead(200).end("ok");
  if (url.pathname === "/") return res.writeHead(302, { location: "/play/" }).end(); // the bare address is the phone page
  // The big screen is the host now: the old host page opens a new lobby on the big screen.
  if (url.pathname === "/host" || url.pathname === "/host/") return res.writeHead(302, { location: "/screen/" }).end();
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

/** A big screen: opens a new lobby (and is its host), comes back to its own lobby with its token, or watches one. */
function helloScreen(ws, msg) {
  if (ws.lobby) return send(ws, { type: "welcome", role: "screen", room: ws.lobby.code, host: ws.host }); // said hello again
  const code = String(msg.room ?? "").toUpperCase();
  let lobby = lobbies.get(code);
  let host = !!lobby && !!msg.hostToken && sameSecret(msg.hostToken, lobby.hostToken);
  if (!lobby && code && !msg.hostToken) return send(ws, { type: "error", message: "No such lobby" }); // a watch link to a lobby that is gone
  if (!lobby) {
    lobby = createLobby();
    if (!lobby) {
      send(ws, { type: "error", message: "Too many games running: try again later" });
      return ws.close();
    }
    host = true;
  }
  if ([...lobby.sockets].filter((s) => s.role === "screen").length >= MAX_SCREENS) {
    send(ws, { type: "error", message: "Too many screens connected" });
    return ws.close();
  }
  Object.assign(ws, { role: "screen", lobby, host });
  lobby.sockets.add(ws);
  send(ws, { type: "welcome", role: "screen", room: lobby.code, host, hostToken: host ? lobby.hostToken : undefined });
}

function helloPlayer(ws, msg) {
  const code = String(msg.room ?? "").toUpperCase();
  const lobby = ws.lobby ?? lobbies.get(code);
  if (!lobby) return send(ws, { type: "error", message: "No such lobby", lobby: false });
  if (!ws.lobby) {
    ws.lobby = lobby;
    lobby.sockets.add(ws);
  }
  ws.role = "player";
  const { game, tokens, selfies } = lobby;
  let playerId = tokens.get(msg.token);
  let token = msg.token;
  if (!game.players.has(playerId)) {
    if (game.players.size >= MAX_PLAYERS) return send(ws, { type: "error", message: "The game is full" });
    const old = playerId; // a phone that dropped in the lobby (the lobby forgets it) comes back with this game's token
    playerId = game.join(msg.name, { suit: msg.suit }).id;
    // Same game, same phone: keep its token and its face, so it is not asked for a new selfie (fix plan A10).
    if (!old) token = randomUUID();
    else if (selfies.has(old)) {
      setPhoto(lobby, playerId, selfies.get(old));
      selfies.delete(old);
      for (const [key, [c, id]] of photoKeys) if (c === lobby.code && id === old) photoKeys.delete(key);
      cloud?.deletePhotos(lobby.missionId, [old]); // no Blob copy left under the old id (it uses the raw photo from now on)
    }
    tokens.set(token, playerId);
  }
  game.players.get(playerId).connected = true;
  ws.playerId = playerId;
  // The voyage points per station, once: the phone labels its START +N button with the server's numbers.
  const taskPoints = Object.fromEntries(Object.entries(game.cfg.voyage.tasks).map(([room, t]) => [room, t.points]));
  send(ws, { type: "welcome", role: "player", playerId, token, taskPoints, room: lobby.code });
  const secret = game.secret(playerId);
  if (secret) send(ws, { type: "secret", ...secret });
}

function onMessage(ws, raw) {
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }
  if (!msg || typeof msg.type !== "string") return;
  if (ws.lobby) ws.lobby.lastActive = Date.now();

  if (msg.type === "hello") {
    ws.greeted = true;
    const role = msg.role === "player" ? "player" : "screen";
    if (ws.role && ws.role !== role) return; // a socket never changes what it is
    ws.compress = msg.compress === true; // state as deflated binary frames (pack.js); older pages get text
    return role === "player" ? helloPlayer(ws, msg) : helloScreen(ws, msg);
  }
  const lobby = ws.lobby;
  if (!lobby) return;
  if (msg.type === "host" && ws.host) {
    const { game } = lobby;
    if (msg.action === "start") game.start();
    else if (msg.action === "reset") newGame(lobby);
    else if (msg.action === "teams" && game.setTeams(msg.n)) lobby.teamCount = game.teams.length;
    else if (msg.action === "addBots") {
      const n = Math.min(Number(msg.n) || 0, MAX_PLAYERS - game.players.size);
      for (let i = 0; i < n; i++) game.join(`Bot ${game.players.size + 1}`, { bot: true });
    }
  } else if (ws.playerId) lobby.game.input(ws.playerId, msg);
}

const server = createServer((req, res) => onRequest(req, res).catch(() => res.writeHead(500).end()));
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 4096 });
wss.on("connection", (ws) => {
  sockets.add(ws);
  setTimeout(() => !ws.greeted && ws.close(), HELLO_MS);
  ws.on("message", (raw) => onMessage(ws, raw));
  ws.on("close", () => {
    sockets.delete(ws);
    const lobby = ws.lobby;
    if (!lobby) return;
    lobby.sockets.delete(ws);
    lobby.lastActive = Date.now();
    if (ws.playerId) lobby.game.leave(ws.playerId);
  });
  ws.on("error", () => {});
});

// Azure messages carry the game's missionId, so each one goes to the lobby running that game.
cloud?.onDirector((ev) => {
  const lobby = lobbyOfMission(ev.missionId);
  if (!lobby || !(Date.now() - ev.at < 20_000)) return; // another (finished) game's, or too old
  lobby.game.directorEvent(ev);
});
cloud?.onAvatar(async ({ missionId: mission, playerId }) => {
  const lobby = lobbyOfMission(mission);
  if (!lobby || !lobby.game.players.has(playerId)) return;
  const face = await cloud.loadFace(`face/${mission}.${playerId}.jpg`);
  if (lobby.missionId !== mission || !lobby.game.players.has(playerId)) return; // a new game started while we downloaded
  setPhoto(lobby, playerId, face);
  cloud.deletePhotos(mission, [playerId]); // the face is in memory now; Blob Storage keeps no copy
});

function tickLobby(lobby) {
  const { game, missionId } = lobby;
  lobby.bots.step(TICK);
  game.tick(TICK);
  const events = game.drain();
  const over = events.find((e) => e.type === "over");
  cloud?.tick(game, missionId);
  if (over) cloud?.missionEnded(missionEnded(game, missionId, over.result));
  // Built once per tick: the text for pages that did not ask for compression, deflated once for those that did.
  const state = stateText({ type: "state", room: lobby.code, ...game.snapshot(), events });
  let packed = null;
  const privates = game.drainPrivate(); // replies for one phone (voyage tasks)
  // Secrets change when the game starts, when someone joins late, and after a verdict.
  const tellSecrets = events.some((e) => ["started", "team", "verdict"].includes(e.type));
  for (const ws of lobby.sockets) {
    if (ws.readyState !== 1 || !ws.role) continue;
    if (ws.compress) ws.send((packed ??= pack(state)));
    else ws.send(state);
    if (ws.playerId) for (const [id, msg] of privates) if (id === ws.playerId) send(ws, msg);
    if (tellSecrets && ws.playerId) {
      const secret = game.secret(ws.playerId);
      if (secret) send(ws, { type: "secret", ...secret });
    }
  }
}

setInterval(() => {
  const now = Date.now();
  for (const lobby of lobbies.values()) {
    if (!lobby.sockets.size && now - lobby.lastActive > IDLE_MS) closeLobby(lobby); // nobody left: free it
    else tickLobby(lobby);
  }
}, TICK * 1000);

server.listen(PORT, () => console.log(`Ground Control on http://localhost:${PORT} (up to ${MAX_LOBBIES} games at once)`));
