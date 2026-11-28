# Stages

One file per stage. `index.js` lists them in race order; `game.js` runs them and knows no stage by name.

**To remove a stage:** take it out of the list in `index.js`.
**To add one:** copy `launch.js` (the shortest), fill it in, add it to the list. Then give it a time cap in `CONFIG.caps` (`game.js`), a move for the bots (`bots.js`), and its pictures on the phone (`public/play`) and the big screen (`public/screen`).

## What a stage file exports

| Part | Needed | What it is |
|--|--|--|
| `id` | yes | The stage's name on the wire (`team.stage`) |
| `tick(g, team, dt, late)` | yes | Runs 10 times a second. Return `true` when the team is done; `late` is true once the cap has passed |
| `progress(team)` | yes | 0..1, how far through the stage (drives the race strip) |
| `fields()` | no | The stage's own values on a team, with their starting values |
| `view(team, g)` | no | What of those every screen receives (the `state` message) |
| `enter(g, team, crew)` | no | Once, when the team arrives |
| `place(g, p, team, index)` | no | Where each player starts |
| `input(g, p, team, msg)` | no | One message from a phone (`msg.type`: see docs/PROTOCOL.md) |
| `sabotage(g, p, team)` | no | The mole's move here; return `true` if it did something |
| `director(g, team, ev)` | no | An event from the cloud director for a team in this stage (the voyage: rooms to break) |
| `freezeSeconds(g)` | no | How long a wrong verdict freezes in this stage (default `CONFIG.freezeSeconds`) |
| `leave(g, p, team)` | no | A player dropped out |

`g` is the toolbox: `cfg`, `ship`, `players`, `clock`, `random`, `emit(type, data)`, `pick(list)`, `shuffled(list)`, `members(team)`, `boost(team)`, `frozen(p)`, `walk(p, msg, speed, onShip)`, `place(p, team, i)`, `id(prefix)`. Use `g.random`, never `Math.random`, or the tests stop being repeatable.

Shared by all stages and owned by `game.js`: teams, the clock and caps, moles and verdicts, the team's points, private messages to one phone (`g.tell`), the result. A new message type or state field goes into `docs/PROTOCOL.md` in the same commit.

Check: `npm test` in `src/game-server` (full bot games with 6, 30 and 120 players must finish inside `CONFIG.total`).
