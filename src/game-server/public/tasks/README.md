# Ship tasks: phone designs

The 13 tasks of [docs/design/ship-tasks.md](../../../../docs/design/ship-tasks.md), drawn in the ship's pixel art. They run in the game (the phone opens one over its view when the server says `task ok`), and on their own here.

Run the game server (`npm start` in `src/game-server`), or any static server on `public/`, then open `/tasks/`.

| Address | Shows |
|--|--|
| `/tasks/` | All thirteen; tap one to try it |
| `/tasks/?task=<room id>` | One task, full screen (for example `commons`, the gun console) |
| `/tasks/?sheet=1`, `?sheet=2` | The pictures saved in `docs/design/ship-tasks/` |

Touch, mouse and keyboard all work: arrows steer and aim, space presses the main button. The helm steers by tilt only on the phone (no drag; arrow keys on a laptop, for testing); the gun console also follows the tilt.

## Files

| File | Holds |
|--|--|
| `art/screen.js` | The shared screen (header, repair sign, points chip, instruction, buttons, DONE and TRY AGAIN) and `createRunner` |
| `art/critical.js`, `important.js`, `gunnery.js`, `support.js` | One object per task: how it is drawn, its input and its win rule |
| `art/sheet.js` | The contact sheets and the ship map with points |

A task reports `result` as `done` or `fail`; `progress` is 0 to 1; the gun console also sets `award`.

## In the game

The server (`stages/voyage.js`) decides who may take a task, sends the `seed` for its random layout, checks the minimum time and pays the points; the phone (`play/play.js`, `openTask`) runs the screen and sends `taskDone`. Two screens take game data through `createRunner(task, seed, data)`: the gun console plays against the server's rocks and sends `aim` / `fire`, and the Watch Room shows the server's `clue`. Without data both still work on their own here.
