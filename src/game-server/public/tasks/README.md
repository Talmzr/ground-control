# Ship tasks: phone designs

The 13 tasks of [docs/design/ship-tasks.md](../../../../docs/design/ship-tasks.md), drawn in the ship's pixel art and playable on their own. **Front end only:** nothing here talks to the game server, and the game rules are unchanged.

Run the game server (`npm start` in `src/game-server`), or any static server on `public/`, then open `/tasks/`.

| Address | Shows |
|--|--|
| `/tasks/` | All thirteen; tap one to try it |
| `/tasks/?task=<room id>` | One task, full screen (for example `commons`, the gun console) |
| `/tasks/?sheet=1`, `?sheet=2` | The pictures saved in `docs/design/ship-tasks/` |

Touch, mouse and keyboard all work: arrows steer and aim, space presses the main button. The helm and the gun console also follow the phone's tilt.

## Files

| File | Holds |
|--|--|
| `art/screen.js` | The shared screen (header, repair sign, points chip, instruction, buttons, DONE and TRY AGAIN) and `createRunner` |
| `art/critical.js`, `important.js`, `gunnery.js`, `support.js` | One object per task: how it is drawn, its input and its win rule |
| `art/sheet.js` | The contact sheets and the ship map with points |

A task reports `result` as `done` or `fail`; `progress` is 0 to 1; the gun console also sets `award`.

## To put them in the game (not done)

The server needs to decide which room has a task, accept the result and add the points, and the phone page needs to open the task at its station. The random layouts (breaker rows, star order, recipe) are made on the phone today.
