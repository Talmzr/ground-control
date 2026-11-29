# Astronaut suits: how they work in the game

**Status:** the art is finished and approved. **Wired into the game (29 Nov)**: server, protocol, ship, Mars, big screen, phone lobby and result card. The big-screen voyage lane keeps heads, each in a ring of its suit colour: at 0.41 px per ship unit the astronaut would be about 14 px tall and its face would not read. Mars figures other than your own stand (the state has no walking direction for them). Still to do: check on a real phone with a real selfie.

**Task:** replace the current character with the astronaut ("porthole with legs") and let players change their suit colour in the lobby.

Look: [design note](design/astronaut-suit.md) · [poses](design/astronaut/poses.png) · [suit colours](design/astronaut/suit-colours.png) · [team antennas](design/astronaut/team-antennas.png). Live sheets: `/suit/` on the game server.

## How it works

1. Every player is the same astronaut, with their **selfie behind the glass**. No selfie: dark glass, dot eyes and a mouth (grin, flat or surprised, picked from the player id). Bots: a green line for a mouth.
2. **The suit colour is personal.** Twelve colours: pink, purple, lilac, orange, yellow, teal, peach, sand, brown, white, grey, black. No red, blue or green suits.
3. On joining, a player gets a **random** colour, from those used least in the lobby.
4. **In the lobby the player can change it.** The phone shows their astronaut and all twelve colours; a tap changes it, and the phones and big screen show it at once. Every colour is always available, so two players may pick the same one.
5. The colour **locks when the host starts** and stays for the whole game. Late joiners skip the lobby and keep their random colour.
6. **The antenna shows the team:** bulb and stem in red, blue or green, on any suit. Before teams are dealt it is plain grey. At the team draw the antennas take their colour.

## Server and protocol

| Change | Detail |
|--|--|
| Player field `suit` | Set in `game.js` `join()`: a valid name from `SUIT_NAMES`, else a least-used one chosen with the game's own `random` (tests stay repeatable). Bots too |
| `hello` gains `suit` (optional) | The phone stores its choice and sends it. Needed because a phone that drops in the lobby is deleted and joins again as a new player |
| New message `{"type":"suit","suit":"teal"}` | Accepted in the lobby only; unknown names ignored. `game.input()` returns early unless the game is running and the player has a team, so handle this before that check |
| `snapshot().players[]` gains `suit` | `team` is already there |

`public/suit/art/suits.js` has no DOM code, so the server can import `SUIT_NAMES` from it. Update `docs/PROTOCOL.md`, `docs/GAME.md` and the tests.

## Drawing it

```js
import { SUIT_NAMES, SUITS, antennaTones } from "/suit/art/suits.js";
import { walkSprite, POSES, FEET } from "/suit/art/walk.js";
import { portrait } from "/suit/art/portrait.js";

const who = image ? { image } : { kind: "grin" };   // or "flat", "wow", "bot"
walkSprite(suit, who, pose, { team, shadow });      // new canvas, 26 x 33; put FEET (13, 31) on the ground
portrait(suit, who, { team });                      // new canvas, 60 x 76; for large views
```

- **Cache the canvases.** Each call builds a new one and reads the selfie's pixels. Key them by suit, team, picture address (or face kind) and pose.
- Pass `image` only once it has loaded.
- **Walking:** `POSES.walk`, four frames at about 8 a second, drawn walking right. Walking left: `{ ...frame, tank: 1 }`. **Standing:** `POSES.stand[0]`, with `[1]` now and then.
- `team` is `null` until teams are dealt.

## Where the character is drawn today

| Place | Code | Change |
|--|--|--|
| Phone, walking on the ship | `ship/art/crew.js` `drawCrew`; players built in `play/play.js` `crew()` | Pass `suit` and `team`. `(x, y)` is the collision centre: ground is `y + 6`, so draw the sprite at `(x - 13, y - 25)`. Move the name tag above the antenna. You: `shadow: false`, a yellow oval on the ground, yellow name |
| Big screen: lobby, team draw, podium, awards | `screen/art.js` `drawCharacter`, called from `screen/main.js` | Keep about the same height (today about 18 x `size` px, feet at `(x, y)`). Use `portrait` for large figures, `walkSprite` for small ones. Keep the frozen ice and names |
| Big screen: voyage lane | `screen/lanes.js` `drawHead` (radius 7) | The astronaut is much taller than that head: check it fits, or keep heads here with a suit-colour ring |
| Mars, phone and big screen | `mars-drafts/art/map.js` `drawCharacter` at size 1.5 (`mars/scene.js` already passes the player's fields on) | `walkSprite` at about scale 1; raise carried things above the antenna |
| Phone lobby | `play/view.js` `drawLobby` | Your `portrait`, the twelve colour buttons (fit a 375 px phone), others as small astronauts |
| Phone result card and crew list | `play/view.js` `faceElement` | `portrait` on the result card; small faces may stay |

The tiny figures in task and stage art stay as they are. Collisions do not change.

## Done when

- A new player has a random colour, can change it in the lobby, and everyone sees the change.
- The choice survives a phone refresh in the lobby and a new game on the same phone.
- After the start, antennas show the team colour and the suit cannot change.
- The old character is gone from the ship, Mars and the big screen.
- Tests pass, and it has been checked on a real phone **with a real selfie**: the face crop was tuned only on drawn test faces.

## Known limits and open points

- Near phone size the antenna is small, especially on Mars, and red and green may look alike to colour-blind players. **Not decided:** name labels in the team colour.
- Drawn so far: standing, walking and the large view. Task, carry, cheer, lose and frozen poses are only described in the design note.
