# Big screen (`/screen/`) and host (`/host/`)

The projector page and the laptop controls. Plain HTML, ES modules and canvas; no build, no libraries, all art and sound made by code.

| File | What it holds |
|--|--|
| `index.html` | The canvas |
| `main.js` | WebSocket (`hello` role `screen`), events, interpolation, lobby with QR, team draw, race strip, lanes, podium, mole reveal, awards |
| `lanes.js` | One team's lane per stage: launch, flight, landing, base, done; banners and explosions |
| `art.js` | Pixel text, characters with faces, sprites (rocket, asteroids, lander, modules, flag, ground, stars). Uses Tal's kit in `/ship-design-v1/art/` (palette, `Pix`, font, crew bodies) |
| `qr.js` | A small QR encoder (byte mode, level M, versions 1 to 9) |
| `sound.js` | WebAudio chiptune effects; sound starts on the first click or key press |
| `../host/index.html` | Start, Add bots, Reset (asks twice), team table, links. Host key from `?key=` |

The screen is drawn in a 1920 x 1080 design space and letterboxed. Lanes are 640 x 970 under a 110-high race strip.

## Plug-in points (work before the other parts exist)
- **Ship art:** tries `import("/ship/art/renderer.js")` and calls `createShipArt(map).draw(ctx, { scale, time, players, alarm, names: false })`, as in `ship-design-v1/art/renderer.js`. When it is missing, the blueprint from `/ship/ship-render.js` is drawn with team-coloured hull, red stripes on faulted rooms and our own crew figures.
- **Heads (flat 2D faces):** tries `import("/common/head.js")` and calls `createHeads().draw(ctx, { image, x, y, radius, yaw })`. Otherwise the selfie is clipped to a circle, or a pixel face (varied by player id) is drawn. Players without a selfie also pass the pixel face to the 3D heads.
Both show one 404 in the console until the files exist; that is expected. The ship-art renderer paints its own still space backdrop; `lanes.js` skips that one draw call (matched by `SPACE` from `/ship/art/space.js`) so our scrolling stars show. A `space: false` option in the renderer would be cleaner.

## Test
```bash
cd src/game-server && PORT=8802 node server.js
```
Open <http://localhost:8802/screen/> and <http://localhost:8802/host/>, add 30 bots, press Start. The bots play a whole game in under 5 minutes.

## Not verified
- Seen working on 27 Nov: the pixel-art ship, heads, a real selfie, a Cyrillic name (falls back to a system font). Not seen: faulted-room alarms in the pixel-art ship (the bots shoot almost every asteroid), and the blueprint fallback ship (the pixel-art renderer appeared before the first flight screenshot).
- Verdict banners: bots never mark suspects, so "MOLE CAUGHT" / "WRONG SUSPECT" were not seen in a run.
- Sound was not heard (headless tests); the code path runs without errors.
- A projector at the back of a real classroom.
- The game result arrives once, in the `over` event. A screen opened or reloaded after the end shows only a podium rebuilt from the last state, without moles or awards.
