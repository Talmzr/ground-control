# Phone page (`/play/`)

What each player opens on their phone. It follows the WebSocket contract in [docs/PROTOCOL.md](../../../../docs/PROTOCOL.md); the rules are in `game.js`.

| File | What it holds |
|--|--|
| `index.html` | All screens: join, face scan, arm sensors, lobby, team draw, game, result, plus the roster, flash and frozen overlays |
| `play.js` | Connection and reconnect (token in localStorage), screen routing, stage controls, sensors, roster and suspects, the mole gesture, result and hero card |
| `scan.js` | Front camera with the oval guide, crop to the oval, JPEG under 300 KB, file-picker fallback |
| `view.js` | Canvas drawing: pixel text, sprites, faces, and one view per stage |
| `style.css` | Pixel look in the ship art's palette |

It reads these, read-only: `/ship-design-v1/art/pixels.js` (palette, pixel font), `/ship/ship-map.js` + `ship-map.json` (engineer walking, same collision code as the server), `/ship/ship-render.js` (blueprint fallback). Two pieces load only if present: `/ship/art/renderer.js` (pixel-art ship, via `loadShipArt` in `view.js`) and `/common/head.js` (3D heads, via `drawHead`); without them it falls back to the blueprint and flat round faces.

## Test it

```bash
cd src/game-server && PORT=8801 node server.js
```

Open <http://localhost:8801/play/> at phone size. From a second socket as host send `addBots` and `start` (PROTOCOL.md, "Try it"). On a laptop, arrow keys or WASD walk; click the buttons; drag on the lane view to aim.

Checked on 27 Nov 2026 in headless Chrome at 390 × 844 with 11 bots, a fake camera and a full game: join, scan (snap, review, use), arm (touch only), lobby, reload in lobby and mid-game (same player kept), team colour, CLASSIFIED card held, launch tap and fuel gauge, roster suspect, gunner lane with drag aim (server aim updated), engineer view with the pixel-art ship and walking, site vote, brake bar and BRAKE, touchdown, base walking, LIFT, DROP, PLACE (module placed), done, result with podium, moles and hero card. No page errors.

## Not verified

- **Real phones.** The shake thresholds (`onMotion`), tilt mapping (`onTilt`: ±35° sideways, ±30° forward from how the phone was held) and the iOS permission prompts have never run on a device. Vibration was never felt.
- **Real camera.** Only Chrome's fake camera was tested: the crop maths and the mirroring need one look on a real front camera.
- **HOLD TO FIX** was never reached in the test (the bot driver did not walk to a faulted station). The code path: button shows at a station of a faulted room, sends `hold "<room>-station"`, ring fills over 2 s, `release` on let go.
- **Mole gesture**: our test player was crew; the badge hold sends `sabotage` on every phone (the server ignores crew), so it was not seen to land.
- A tap on the launch button counts as a shake of power 0.7: balance against real shaking.
