# Phone page (`/play/`)

What each player opens on their phone. It follows the WebSocket contract in [docs/PROTOCOL.md](../../../../docs/PROTOCOL.md); the rules are in `game.js`.

| File | What it holds |
|--|--|
| `index.html` | All screens: join, face scan, arm sensors, lobby, team draw, game, result, plus the roster, flash and frozen overlays |
| `play.js` | Connection and reconnect (token in localStorage), screen routing, stage controls, sensors, roster and suspects, the mole gesture, result and hero card |
| `scan.js` | Front camera with the oval guide, crop to the oval, JPEG under 300 KB, file-picker fallback |
| `view.js` | Canvas drawing: pixel text, sprites, faces, and one view per stage |
| `style.css` | Pixel look in the ship art's palette |
| (`/screen/sound.js`) | Sound shared with the big screen: tap, confirm, task done, broken-room alarm, secret card (the same for crew and moles). Quiet (page volume 0.12), on from the first tap, off with the SND button (remembered on the phone); vibration stays |

It reads these, read-only: `/ship/art/pixels.js` (palette, pixel font), `/ship/ship-map.js` + `ship-map.json` (voyage walking, same collision code as the server), `/ship/ship-render.js` (blueprint fallback), `/ship/art/renderer.js` (pixel-art ship), `/tasks/art/` (the 13 voyage task screens), `/mars/` and `/mars-drafts/art/` (the Mars view and task screens), `/screen/stage-art.js` (Tal's stage designs).

The game is played on phones only (plus one big screen on the projector). In the voyage the phone shows the ship around you, one button (START +15, HOLD TO REPAIR, WAIT 8, BUSY) and a task screen over everything while you play; the Watch Room screen shows the private `clue`.

## Test it

```bash
cd src/game-server && PORT=8801 node server.js
```

Open <http://localhost:8801/play/> at phone size. From a second socket as host send `addBots` and `start` (PROTOCOL.md, "Try it"). On a laptop, arrow keys or WASD walk; click the buttons. `node tools/phone-check.mjs` runs the whole check below on its own server (`PORT=8820` to keep a server on 8810 running).

Checked on 28 Nov 2026 in headless Chrome at 390 × 844 (`tools/phone-check.mjs`): camera snap and upload, sensor permission inside the tap, shake fuels the rocket, walking the ship to the Helm and opening its task (Close cancels it), the mole's badge press breaking the room it stands in (a short press does nothing), HOLD TO REPAIR at that station, the Watch Room clue arriving before its screen opens, on Mars walking to the lander and lifting a module, big screen and host loading, no page errors.

## Not verified

- **Real phones.** The shake thresholds (`onMotion`), the tilt tasks (Helm, gun console) and the iOS permission prompts have never run on a device. Vibration and the phone sounds were never felt or heard.
- **Real camera.** Only Chrome's fake camera was tested: the crop maths and the mirroring need one look on a real front camera.
- Launch fuels only from real shaking (Yasen, 29 Nov); the button only asks iOS for the motion sensor.
