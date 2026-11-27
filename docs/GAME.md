# Ground Control: game design

How the game plays, stage by stage. Cloud side: [PLAN.md](PLAN.md). Decisions: [CONTEXT.md](CONTEXT.md).

## The whole thing in one look
30 people, 2 teams picked at random, one mission. Each team has its own rocket, its own ship and its own landing site; they race and compete on one big screen. Every stage is played on the phone and seen on the projector.

| # | Stage | Phone control | Time (class / full) | Teamwork twist |
|--|--|--|--|--|
| 0 | Join + face scan | QR → name → selfie in an oval | while we talk | — |
| 1 | Launch | **Shake** | 15 s / 25 s | Fuel is the team's average, so everyone counts |
| 2 | Ship | **Joystick** to walk, **hold FIX** | 45 s / 90 s | Big faults need 2 people at once |
| 3 | Asteroid field | **Tilt** to aim, **tap** to fire | 30 s / 60 s | Giant asteroids need the whole team |
| 4 | Landing | **Vote** a site, then **tap BRAKE** on time | 20 s / 30 s | The team's average timing = landing quality |
| 5 | Base | Joystick, **hold** to carry | 30 s / 60 s | Modules need 2–3 carriers |
| 6 | Debrief | — | 15 s | MVPs + winner |

Class mode ≈ 2.5 min of play, so it fits the 8-minute talk. Full mode ≈ 5 min for practice and parties. All times live in one config file.

## MVP for Monday 30 Nov: every stage, in its simplest playable form
The whole mission is playable end to end; each stage ships its core and the extras come after.

| Stage | In the MVP (Monday) | After Monday |
|--|--|--|
| 0 Join | Name, selfie in the oval (or skip), lobby, host Start, **random balanced teams**, arm-sensors tap | Commander link for the professor, background removal on selfies |
| 1 Launch | Shake → team average fuel → rockets rise → first to orbit or timer | Voice countdown, lift-off vibration |
| 2 Ship | Joystick walk, director starts faults, **hold FIX 2 s**, hull drains while unfixed | 2-person big faults, director favouring the losing team |
| 3 Asteroids | Tilt to aim, tap to fire, small asteroids, shield | Giant asteroid, real NASA names (asteroid-feed function) |
| 4 Landing | Vote 1 of 3 sites, majority wins | Brake timing bar, site perks |
| 5 Base | Walk to a module, hold to place it on the grid (one carrier) | 2–3 carriers per module, dust storm |
| 6 Debrief | Scores per stage + winning team, saved to the database by the debrief function | MVP awards, mission report line, hall of fame page |
| All | Class-mode timings, test bots, late join to the smaller team, reconnect | Full-mode timings, sounds polish |

Cloud parts in the MVP: game server in Container Apps from our registry, avatar function (selfie upload), director function (timer), debrief function (queue), Cosmos DB, Blob Storage, Terraform. Asteroid-feed and cleanup functions come after Monday.

## Stage 0: Join and face scan
- **Big screen:** a QR code and the link, then a lobby where every new character drops in with their face and name.
- **Phone:**
  1. Type a name (max 12 characters, filtered).
  2. **Face scan:** front camera with an oval frame and "fit your face in the oval" (the banking-app look). Snap, then see the result on your character. "Retake" or "Skip" (skip = helmet with a visor, no face).
  3. **"Arm sensors"** button: one tap, which iPhones need before they share shake/tilt. Phones without sensors get tap/drag fallbacks.
- **Host** (our laptop page `/host`) presses **Start**: the server deals players into 2 teams at random, sizes differing by at most 1. Each phone turns its team colour with a big "YOU ARE TEAM ___".
- **Commander:** the professor gets a special link; on the launch stage he holds the GO button. (Optional; skipped if he says no.)

## Stage 1: Launch
- Countdown 10 → 0 on the big screen (Commander's GO, or automatic).
- **Shake** the phone. Each shake adds fuel; the team's fuel = **average** per player, so a team of 14 is not punished against 15.
- Both rockets rise as they fuel; **first to reach orbit** wins the stage. A timer ends it anyway.
- Phone: a fuel bar that fills as you shake, and vibration at the moment of lift-off.
- Score: winner +100, other team +60. Personal: top 3 shakers get a mention in the debrief.

## Stage 2: Ship
- Each team inside its own ship (the same original layout, its team colour). Big screen = both ships side by side, seen from above. Phone = a follow camera on your character + joystick.
- **Mission director** (the timer function) starts faults in rooms: the room flashes red, the phone of everyone in that team buzzes and shows "⚠ Fuel leak: ENGINE ROOM".
- Go to the room's station and **hold FIX for 2 s**. **Big faults** (one in three) need **2 players holding at once**.
- An unfixed fault drains the ship's hull every second. Hull 0 = the team limps on with a penalty, no knock-out (nobody sits out).
- The director sends **more faults to the leading team** (keeps it close).
- Score: +10 per fix, +25 per big fix, hull left at the end × 1.

## Stage 3: Asteroid field
- Big screen: both ships flying through **one shared asteroid field**. Each player's crosshair shows their face in their team colour.
- **Tilt** to move your crosshair, **tap** to fire.
- Asteroids carry **real names and sizes** of near-Earth asteroids passing Earth this week (NASA's NeoWs feed, fetched daily by a function; a built-in list if the feed is down).
- Small asteroid: 1 hit. **Giant one**: 20 hits from anyone; the team that lands the last hit takes it.
- Asteroids that reach a ship hit its shield.
- Score: +5 per kill, +50 per giant, shield left × 1.

## Stage 4: Landing
- **Vote (10 s):** 3 landing sites on the planet, each with a perk: **Ice crater** (water: base needs one module less), **Flat plain** (faster walking), **Mineral ridge** (×1.5 base points). The team's majority decides; ties at random.
- **Brake (10 s):** a bar slides on every phone; **tap BRAKE** when it is in the green zone. The team's average accuracy = how soft the landing is (bonus points and a crater/no-crater animation).
- Score: up to +100 for the landing.

## Stage 5: Base
- Each team on its site on the planet surface. Modules sit next to the lander: **habitat, solar panel, greenhouse, antenna, rover garage**.
- Walk to a module and **hold** to lift it: small ones need 2 carriers, big ones 3; carriers walk together to a free plot on the base grid.
- A dust storm (director) slows walking for a few seconds now and then.
- Score: +40 per module placed, +100 for the full base, site perk applied.

## Stage 6: Debrief
- Big screen: final scores per stage, **winning team**, **MVPs** (most fixes, most hits, best brake, most carried), and a short mission report line written by the debrief function.
- Phone: your own card (face, team, your best moment), and the hall of fame.
- Everything saved to the database; the hall of fame keeps the best missions.

## Rules for every stage
- **Late joiners** go to the smaller team and appear at the current stage.
- **Disconnects:** the character goes grey; reopening the link brings the same player back (a token on the phone).
- **Fairness:** all team scores use averages or caps, so team sizes do not decide the winner.
- **Phones:** portrait, big buttons only, nothing to read mid-action. Sound on the big screen; vibration on phones.
- **Test bots:** the host can add bot players (they shake, walk and fire at random). Used for testing, for the load test, and to fill a team if few people join.

## Look
Flat 2D, seen from above, in the direction of Tal's FTL board: pale tiled floors, thick dark outlines, orange door bars, red striped rooms in alarm, one accent colour per team, near-black stars. All our own drawing, made by code (no copied art). Characters: a round head with the player's face, a simple body in team colour.
**To do first:** an original ship layout (the current `ship-map.json` is traced and must be replaced).

## Build order (if Sunday goes badly, the earlier stages still demo)
1. Join, face scan, lobby, random teams, host page, bots
2. Launch
3. Ship + director faults
4. Asteroids
5. Landing
6. Base
7. Debrief + hall of fame
