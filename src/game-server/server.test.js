// The real server over WebSocket: lobbies (a big screen opens one and is its host; many games at once; phones join
// by code), Add bots and Reset in a lobby (fix plan A4), and a lobby phone that drops and comes back keeps its token
// and face (A10).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import WebSocket from "ws";
import { inflateRawSync } from "node:zlib";

const PORT = 8900 + Math.floor(Math.random() * 90);
const server = spawn(process.execPath, ["server.js"], {
  cwd: new URL(".", import.meta.url).pathname,
  env: { PATH: process.env.PATH, PORT: String(PORT) }, // no Azure settings: no cloud
  stdio: "ignore",
});
after(() => server.kill());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open() {
  for (let i = 0; i < 50; i++) {
    const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
    const ok = await new Promise((r) => { ws.on("open", () => r(true)); ws.on("error", () => r(false)); });
    if (ok) {
      ws.inbox = [];
      ws.binaryFrames = 0;
      // A page that said compress: true gets the state as deflated binary frames (pack.js).
      ws.on("message", (raw, binary) => {
        if (binary) ws.binaryFrames++;
        ws.inbox.push(JSON.parse(binary ? inflateRawSync(raw) : raw));
      });
      return ws;
    }
    await sleep(100);
  }
  throw new Error("server did not start");
}
const say = (ws, msg) => ws.send(JSON.stringify(msg));
async function next(ws, fn, ms = 3000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(20)) {
    const i = ws.inbox.findIndex(fn);
    if (i >= 0) return ws.inbox.splice(0, i + 1).at(-1);
  }
  throw new Error("no such message");
}
const fresh = async (ws) => { ws.inbox.length = 0; return next(ws, (m) => m.type === "state"); };
/** A big screen that opens a new lobby: its socket and the welcome (room code, host token). */
async function newScreen() {
  const ws = await open();
  say(ws, { type: "hello", role: "screen" });
  return [ws, await next(ws, (m) => m.type === "welcome")];
}

test("a big screen opens a lobby and is its host: Add bots, Reset, Start; a screen without the token only watches", async () => {
  const [host, hello] = await newScreen();
  assert.match(hello.room, /^[A-Z2-9]{4}$/);
  assert.equal(hello.host, true);
  assert.ok(hello.hostToken);
  const watcher = await open();
  say(watcher, { type: "hello", role: "screen", room: hello.room, hostToken: "not-the-token" });
  assert.equal((await next(watcher, (m) => m.type === "welcome")).host, false);
  say(watcher, { type: "host", action: "addBots", n: 5 }); // ignored: not the host
  await sleep(250);
  assert.equal((await fresh(host)).players.length, 0);
  say(host, { type: "host", action: "addBots", n: 5 });
  await sleep(250);
  assert.equal((await fresh(watcher)).players.filter((p) => p.bot).length, 5, "the watcher sees the same lobby");
  say(host, { type: "host", action: "reset" });
  await sleep(250);
  assert.equal((await fresh(host)).players.length, 0, "reset removes the bots");
  say(host, { type: "host", action: "addBots", n: 6 });
  await sleep(250);
  say(host, { type: "host", action: "start" });
  await sleep(250);
  assert.equal((await fresh(host)).phase, "running");
  // The same screen reloaded (same room, same token) is the host again.
  host.close();
  const back = await open();
  say(back, { type: "hello", role: "screen", room: hello.room, hostToken: hello.hostToken });
  const again = await next(back, (m) => m.type === "welcome");
  assert.deepEqual([again.room, again.host], [hello.room, true]);
  back.close();
  watcher.close();
});

test("two lobbies run two separate games at the same time", async () => {
  const [a, helloA] = await newScreen();
  const [b, helloB] = await newScreen();
  assert.notEqual(helloA.room, helloB.room);
  say(a, { type: "host", action: "addBots", n: 4 });
  say(b, { type: "host", action: "addBots", n: 7 });
  await sleep(250);
  say(a, { type: "host", action: "start" });
  await sleep(250);
  const [sa, sb] = [await fresh(a), await fresh(b)];
  assert.deepEqual([sa.room, sa.players.length, sa.phase], [helloA.room, 4, "running"]);
  assert.deepEqual([sb.room, sb.players.length, sb.phase], [helloB.room, 7, "lobby"]);
  a.close();
  b.close();
});

test("phones join by lobby code; a wrong code is refused; a phone that drops comes back with its token and face", async () => {
  const [screen, hello] = await newScreen();
  const lost = await open();
  say(lost, { type: "hello", role: "player", name: "Bo", room: "ZZZZ" });
  assert.equal((await next(lost, (m) => m.type === "error")).message, "No such lobby");
  lost.close();
  const phone = await open();
  say(phone, { type: "hello", role: "player", name: "Ana", room: hello.room.toLowerCase() }); // typed in lower case
  const { token, room } = await next(phone, (m) => m.type === "welcome");
  assert.equal(room, hello.room);
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
  const res = await fetch(`http://localhost:${PORT}/selfie`, { method: "POST", headers: { "content-type": "image/jpeg", "x-token": token }, body: jpeg });
  assert.equal(res.status, 204);
  phone.close();
  await sleep(300); // the lobby forgets a closed phone
  const again = await open();
  say(again, { type: "hello", role: "player", name: "Ana", token, room: hello.room });
  const welcome = await next(again, (m) => m.type === "welcome");
  assert.equal(welcome.token, token, "same token: the phone does not ask for a new selfie");
  const me = (await fresh(again)).players.find((p) => p.id === welcome.playerId);
  assert.ok(me.avatar, "the face came back");
  assert.deepEqual(Buffer.from(await (await fetch(`http://localhost:${PORT}${me.avatar}`)).arrayBuffer()), jpeg);
  assert.equal((await fresh(screen)).players.length, 1, "the screen's lobby has the phone");
  again.close();
  screen.close();
});

test("the old host page now opens a lobby on the big screen", async () => {
  const res = await fetch(`http://localhost:${PORT}/host/`, { redirect: "manual" });
  assert.deepEqual([res.status, res.headers.get("location")], [302, "/screen/"]);
});

test("a page that asks for compression gets the same state as deflated binary frames; others still get text", async () => {
  const [host, hello] = await newScreen();
  const packed = await open();
  say(packed, { type: "hello", role: "screen", room: hello.room, compress: true });
  await next(packed, (m) => m.type === "welcome");
  say(host, { type: "host", action: "addBots", n: 9 });
  await sleep(250);
  say(host, { type: "host", action: "start" });
  await sleep(1500); // bots moving: positions with decimals
  const [plain, small] = [await fresh(host), await fresh(packed)];
  assert.equal(host.binaryFrames, 0, "no compress flag: text only");
  assert.ok(packed.binaryFrames > 0, "compress: true gets binary frames");
  assert.deepEqual([small.room, small.players.length, small.phase], [plain.room, 9, "running"]);
  const decimals = JSON.stringify(small).match(/\d+\.\d+/g) ?? [];
  assert.ok(decimals.length, "the state has decimal numbers");
  assert.ok(decimals.every((n) => n.split(".")[1].length <= 3), "numbers are rounded to 3 decimals");
  host.close();
  packed.close();
});
