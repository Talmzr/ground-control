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
  missionId: "m1", phase: "running", clock: 60, updatedAt: 1_000_000, lastRoomAt: null,
  teams: [
    { id: "red", stage: "flight", progress: 2.6, hull: 90 },
    { id: "blue", stage: "flight", progress: 2.3, hull: 50 },
    { id: "green", stage: "launch", progress: 1.5, hull: 100 },
  ],
  ...over,
});

test("director: the clear leader gets the biggest wave; only teams in flight get asteroids", () => {
  const e = decide(summary(), 1_000_500, () => 0.9);
  assert.deepEqual(e, { missionId: "m1", at: 1_000_500, waves: { red: 4, blue: 1 }, room: null });
});

test("director: nothing when no game runs or the summary is stale; room events only late and spaced", () => {
  assert.equal(decide(null), null);
  assert.equal(decide(summary({ phase: "over" }), 1_000_500), null);
  assert.equal(decide(summary(), 1_000_000 + 31_000), null); // waited in the queue too long
  assert.equal(decide(parseMessage(JSON.stringify(summary())), 1_000_500, () => 0.9).waves.red, 4); // as the queue delivers it
  assert.equal(decide(summary({ clock: 100 }), 1_000_500, () => 0).room, null); // too early
  assert.equal(decide(summary({ clock: 150 }), 1_000_500, () => 0).room, "flare");
  assert.equal(decide(summary({ clock: 150, lastRoomAt: 120 }), 1_000_500, () => 0).room, null); // too soon after the last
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
