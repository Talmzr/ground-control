# Big screen (`/screen/`) and host (`/host/`)

The projector page and the laptop controls. Plain HTML, ES modules and canvas; no build, no libraries, all art and sound made by code.

| File | What it holds |
|--|--|
| `index.html` | The canvas |
| `main.js` | WebSocket (`hello` role `screen`), events, interpolation, lobby with QR, team draw, race strip, lanes, podium, mole reveal, awards |
| `lanes.js` | One team's lane per stage: launch, voyage (the ship from inside: stations, broken rooms, points), landing, Mars base; banners |
| `stage-art.js` | Tal's stage designs (`/stage-drafts/art`) as cached canvases |
| `art.js` | Pixel text, characters (Tal's astronaut, `/suit/art/sprites.js`), the race-strip rocket, stars. Uses the ship's pixel kit (`/ship/art/pixels.js`: palette, `Pix`, font) |
| `qr.js` | A small QR encoder (byte mode, level M, versions 1 to 9) |
| `sound.js` | Chiptune sound made by code (Web Audio, no files): a short sound per event, a quiet ambient bed per stage, rate limits, mute with `M` |
| `../host/index.html` | Start, Add bots, Reset (asks twice), team table, links. Host key typed in a password box, kept in that tab only (sessionStorage), never in the address |

The screen is drawn in a 1920 x 1080 design space and letterboxed. Lanes are 640 x 970 under a 110-high race strip.

## Plug-in points (work before the other parts exist)
- **Ship art:** tries `import("/ship/art/renderer.js")` and calls `createShipArt(map).draw(ctx, { scale, time, players, alarm, names: false })`; `alarm` is the team's broken rooms. When it is missing, the blueprint from `/ship/ship-render.js` is drawn.
- **Heads (flat 2D faces):** tries `import("/common/head.js")` and calls `createHeads().draw(ctx, { image, x, y, radius, yaw })`. Otherwise the selfie is clipped to a circle, or a pixel face (varied by player id) is drawn. The ship-art renderer paints its own still space backdrop; `lanes.js` skips that one draw call so the lane's backdrop shows. A `space: false` option in the renderer would be cleaner.

## Test
```bash
cd src/game-server && PORT=8802 node server.js
```
Open <http://localhost:8802/screen/> and <http://localhost:8802/host/>, add 30 bots, press Start. The bots play a whole game in under 5 minutes.

## Not verified
- Seen working: the pixel-art ship, heads, a real selfie, a Cyrillic name (falls back to a system font), a broken room in red with "REPAIR" on the voyage lane (28 Nov). Not seen: the blueprint fallback ship.
- Verdict banners: bots never mark suspects, so "MOLE CAUGHT" / "WRONG SUSPECT" were not seen in a run.
- Sound was not heard on the projector (headless tests); the code path runs without errors.
- A projector at the back of a real classroom.
- The game result arrives once, in the `over` event. A screen opened or reloaded after the end shows only a podium rebuilt from the last state, without moles or awards.
