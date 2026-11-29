// The real server over WebSocket: the host key (fix plan A1), Add bots with the key and after Reset (A4),
// and a lobby phone that drops and comes back keeps its token and face (A10).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import WebSocket from "ws";

const PORT = 8900 + Math.floor(Math.random() * 90);
const KEY = "test-host-key-not-real";
const server = spawn(process.execPath, ["server.js"], {
  cwd: new URL(".", import.meta.url).pathname,
  env: { PATH: process.env.PATH, PORT: String(PORT), HOST_KEY: KEY }, // no Azure settings: no cloud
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
      ws.on("message", (raw) => ws.inbox.push(JSON.parse(raw)));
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

test("host key, Add bots and Reset", async () => {
  const host = await open();
  say(host, { type: "hello", role: "host" });
  assert.equal((await next(host, (m) => m.type === "error")).message, "Wrong host key");
  say(host, { type: "host", action: "addBots", n: 5 }); // ignored without the key
  say(host, { type: "hello", role: "host", key: KEY }); // the same socket tries again, as the host page's box does
  await next(host, (m) => m.type === "welcome");
  assert.equal((await fresh(host)).players.length, 0);
  say(host, { type: "host", action: "addBots", n: 5 });
  await sleep(250);
  assert.equal((await fresh(host)).players.filter((p) => p.bot).length, 5);
  say(host, { type: "host", action: "reset" });
  await sleep(250);
  assert.equal((await fresh(host)).players.length, 0, "reset removes the bots");
  say(host, { type: "host", action: "addBots", n: 6 });
  await sleep(250);
  assert.equal((await fresh(host)).players.filter((p) => p.bot).length, 6, "bots can be added again after a reset");
  say(host, { type: "host", action: "start" });
  await sleep(250);
  assert.equal((await fresh(host)).phase, "running");
  say(host, { type: "host", action: "reset" });
  host.close();
});

test("a phone that drops in the lobby comes back with the same token and its face", async () => {
  const phone = await open();
  say(phone, { type: "hello", role: "player", name: "Ana" });
  const { token } = await next(phone, (m) => m.type === "welcome");
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
  const res = await fetch(`http://localhost:${PORT}/selfie`, { method: "POST", headers: { "content-type": "image/jpeg", "x-token": token }, body: jpeg });
  assert.equal(res.status, 204);
  phone.close();
  await sleep(300); // the lobby forgets a closed phone
  const again = await open();
  say(again, { type: "hello", role: "player", name: "Ana", token });
  const welcome = await next(again, (m) => m.type === "welcome");
  assert.equal(welcome.token, token, "same token: the phone does not ask for a new selfie");
  const me = (await fresh(again)).players.find((p) => p.id === welcome.playerId);
  assert.ok(me.avatar, "the face came back");
  assert.deepEqual(Buffer.from(await (await fetch(`http://localhost:${PORT}${me.avatar}`)).arrayBuffer()), jpeg);
  again.close();
});
