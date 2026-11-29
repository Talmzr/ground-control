import { test } from "node:test";
import assert from "node:assert/strict";
import jpeg from "jpeg-js";
import { makeFace, parseUpload, SIZE } from "./face.js";
import { decide } from "./director.js";
import { buildResult } from "./debrief.js";
import { parseMessage } from "./message.js";

function photo(width, height) {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set([(i % width) % 256, 120, 200, 255], i * 4); // a left->right red ramp
  return jpeg.encode({ data, width, height }, 90).data;
}

test("avatar: a landscape selfie becomes a 256 px square JPEG, cropped from the centre", () => {
  const face = jpeg.decode(makeFace(photo(640, 480)));
  assert.equal(face.width, SIZE);
  assert.equal(face.height, SIZE);
  // Centre crop of a 640-wide ramp spans x 80..560, so the left edge is red ~80, not ~0.
  assert.ok(Math.abs(face.data[0] - 80) < 20, `left red ${face.data[0]}`);
});

test("avatar: anything that is not a JPEG is refused, and only our raw/ blobs are taken", () => {
  assert.throws(() => makeFace(Buffer.from("GIF89a....")), /not a JPEG/);
  assert.throws(() => makeFace(Buffer.from([0xff, 0xd8, 0xff, 0, 1, 2, 3])), /not a JPEG/);
  const url = "https://gcdata.blob.core.windows.net/selfies/raw/0f8e2c1a-1111-2222-3333-444455556666.p7.jpg";
  assert.deepEqual(parseUpload({ data: { url } }), {
    missionId: "0f8e2c1a-1111-2222-3333-444455556666", playerId: "p7",
    raw: "raw/0f8e2c1a-1111-2222-3333-444455556666.p7.jpg", face: "face/0f8e2c1a-1111-2222-3333-444455556666.p7.jpg",
  });
  assert.equal(parseUpload({ data: { url: url.replace("/raw/", "/face/") } }), null);
  assert.equal(parseUpload({ data: { url: url.replace("p7", "../p7") } }), null);
});

test("queue messages are read as an object, JSON text or Base64 JSON", () => {
  const msg = { a: 1 };
  assert.deepEqual(parseMessage(msg), msg);
  assert.deepEqual(parseMessage(JSON.stringify(msg)), msg);
  assert.deepEqual(parseMessage(Buffer.from(JSON.stringify(msg)).toString("base64")), msg);
});

const summary = (over = {}) => ({
  missionId: "m1", phase: "running", clock: 60, updatedAt: 1_000_000,
  teams: [
    { id: "red", stage: "voyage", stageTime: 30, progress: 2.2, points: 90, perPlayer: 30, broken: [], open: ["bridge", "lookout"] },
    { id: "blue", stage: "voyage", stageTime: 30, progress: 2.2, points: 120, perPlayer: 15, broken: ["bridge"], open: ["lookout"] },
    { id: "green", stage: "launch", stageTime: 10, progress: 1.5, points: 0, broken: [], open: [] },
  ],
  ...over,
});
const odds = (...list) => () => list.shift() ?? 0;

test("director: a clear leader (points per player) breaks at 60 %, the others at 25 %; only teams 15 s into the voyage", () => {
  // red leads by 15 points per player (blue has more points, but more players too): 0.5 < 0.6 breaks it; blue is not the leader: 0.5 >= 0.25 does not.
  assert.deepEqual(decide(summary(), 1_000_500, odds(0.5, 0.9, 0.5)), { missionId: "m1", at: 1_000_500, breaks: { red: ["lookout"], blue: [] } });
  assert.deepEqual(decide(summary(), 1_000_500, odds(0.7, 0.2, 0)).breaks, { red: [], blue: ["lookout"] });
  const close = summary({ teams: summary().teams.map((t) => ({ ...t, perPlayer: t.id === "red" ? 24 : t.perPlayer })) });
  assert.equal(decide(close, 1_000_500, odds(0.5, 0.5)), null, "9 points per player ahead is no clear lead: 25 % for all");
  const early = summary({ teams: summary().teams.map((t) => ({ ...t, stageTime: 14 })) });
  assert.equal(decide(early, 1_000_500, () => 0), null);
  assert.equal(decide(parseMessage(JSON.stringify(summary())), 1_000_500, () => 0).breaks.red.length, 1); // as the queue delivers it
});

test("director: never above 2 broken rooms, never the gun console; nothing when no game runs or the summary is stale", () => {
  const full = summary({ teams: [{ id: "red", stage: "voyage", stageTime: 30, points: 0, broken: ["bridge", "lookout"], open: ["power-bay"] }] });
  assert.equal(decide(full, 1_000_500, () => 0), null);
  const gun = summary({ teams: [{ id: "red", stage: "voyage", stageTime: 30, points: 0, broken: [], open: ["commons"] }] });
  assert.equal(decide(gun, 1_000_500, () => 0), null);
  const junk = summary({ teams: [{ id: "red", stage: "voyage", stageTime: 30, open: "bridge", broken: null }] });
  assert.equal(decide(junk, 1_000_500, () => 0), null);
  assert.equal(decide(null), null);
  assert.equal(decide(summary({ phase: "over" }), 1_000_500), null);
  assert.equal(decide(summary(), 1_000_000 + 31_000), null); // waited in the queue too long
});

test("debrief: one results file per mission, named by missionId (a replay overwrites, never duplicates)", () => {
  const msg = {
    missionId: "m1", endedAt: "2026-11-30T10:00:00Z",
    result: {
      podium: [{ team: "blue", place: 1 }, { team: "red", place: 2 }],
      moles: [{ playerId: "p2", team: "red", forTeam: "blue", caught: false, won: true }],
      awards: { shaker: "p1", gunner: "p1", mechanic: null, builder: "p2" },
    },
    players: [{ id: "p1", name: "Ana", team: "blue", stats: { shakes: 9 }, face: true }, { id: "p2", name: "Bo", team: "red", stats: {} }],
  };
  const a = buildResult(msg);
  assert.deepEqual(buildResult(structuredClone(msg)), a);
  assert.equal(a.id, "m1");
  assert.equal(a.playerCount, 2);
  assert.deepEqual(a.players.map((p) => [p.playerId, p.place, p.awards, !!p.mole]), [
    ["p1", 1, ["shaker", "gunner"], false],
    ["p2", 2, ["builder"], true],
  ]);
  assert.doesNotMatch(JSON.stringify(a), /face/, "no photo references are kept with the results");
  assert.throws(() => buildResult({ missionId: "m1" }), /bad mission-ended/);
  assert.throws(() => buildResult({ ...msg, missionId: "../m1" }), /bad mission-ended/, "missionId becomes a file name");
});
