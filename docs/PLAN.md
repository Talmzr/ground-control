# Ground Control: plan

Cloud Computing group project, IE Segovia. Tal Mizrahi + Yasen Dzhenkov.
Handout: github.com/fjsuarez/cloud-computing-labs `project/README.md`.
**Demo: Mon 30 Nov (40 %). Repo + report: Mon 14 Dec 23:59 (60 %).**
**Decision (Yasen, 27 Nov): the WHOLE game (all stages 0–5) is playable by Monday. 30 Nov → 14 Dec = back-end refinement + report only.**

## 1. The idea in one paragraph (no tech)
Audiences at lectures and events sit passive. Ground Control turns a room into one live space mission played on the phones people already carry. Everyone takes a selfie and becomes a character with their own face. Two teams launch from Earth, fly through an asteroid field, land on a foreign planet and build a base, competing on the big screen.

## 2. The mission (stages)
| # | Stage | What players do on the phone | Big screen |
|--|--|--|--|
| 0 | **Join + face scan** | Scan QR, type name, selfie inside a face oval (like a banking app) | Lobby: everyone's 3D character appears with their face; when the host presses Start, the server splits players into two teams **at random** (balanced sizes) |
| 1 | **Launch** | Shake the phone to fuel the rocket | Two rockets, fuel bars, first to orbit wins |
| 2 | **Flight / ship** | Walk your character around the ship map, fix the faults the mission director throws in ("fuel leak in engine room") | Ship map, characters, fault alarms |
| 3 | **Asteroid field** | Tilt to aim, tap to fire | Shared asteroid field, real near-Earth asteroids of the day (NASA NeoWs) as names/sizes |
| 4 | **Landing** | Vote the landing site | Planet map, votes live |
| 5 | **Base** | Walk on the planet map, build modules together | Base grows, final score, debrief |

Live game state is kept in the game server's memory (fast, Tal's "keep it at the edge"); it is written to the database at the end of each stage and mission, so a restart loses nothing important.

## 3. Architecture
```
 phones + big screen (browser)
        │  WebSocket (live)            selfie upload
        ▼                                   │
 [game-server]  Azure Container Apps  ◄── image from Azure Container Registry
        │  ▲                                ▼
        │  │ director events          Blob Storage (selfies/)
        │  └──── Storage Queue ◄──┐         │ blob created
        │ mission-ended msg        │         ▼
        ▼                          │   [fn avatar]  → face texture → Cosmos + game-server
   Storage Queue ──► [fn debrief]  │
                       │           └── [fn director] (timer, every 10 s during a mission)
                       ▼
                 Cosmos DB (serverless): players, missions, scores, hall of fame
   [fn cleanup] (timer, nightly): delete selfies older than 24 h
```
All infra from Terraform (`infra/`). Services log in to each other with managed identity; no keys in the repo.

| Component | Azure | AWS twin | Always-on / event-driven |
|--|--|--|--|
| game-server (Node.js, WebSocket, serves screen + phone pages) | Container Apps (+ ACR) | ECS Fargate / App Runner (+ ECR) | always-on (min 1 replica during class) |
| avatar | Functions, Blob trigger | Lambda, S3 event | event-driven |
| director | Functions, Timer trigger | Lambda + EventBridge schedule | event-driven |
| debrief | Functions, Queue trigger | Lambda + SQS | event-driven |
| cleanup | Functions, Timer trigger | Lambda + EventBridge schedule | event-driven |
| selfies | Blob Storage | S3 | managed store |
| game data | Cosmos DB serverless | DynamoDB on-demand | managed store |
| queues | Storage Queues | SQS | managed |

## 4. Event-driven parts (what the handout asks for: source, trigger, failed event)
| Function | Event source | Trigger | What it does | Failed event |
|--|--|--|--|--|
| **avatar** | Player uploads selfie to Blob `selfies/{playerId}.jpg` | Blob created | Crop to the face oval, resize, make the face texture, save URL in Cosmos, tell game-server | Retried 5x, then the blob is logged as poison; player falls back to a default face |
| **director** | Clock | Timer (every 10 s) | If a mission is live, picks the next fault/asteroid wave (harder if the room is winning) and puts it on queue `director-events` | Missed tick = no event that tick; game continues |
| **debrief** | game-server posts `{missionId}` to queue `mission-ended` | Queue message | Computes scores + MVPs, writes mission + hall of fame to Cosmos, writes the debrief text | Retried 5x, then `mission-ended-poison` queue; mission can be re-scored by hand |
| **asteroid-feed** | Clock | Timer (daily 06:00) | Fetches this week's near-Earth asteroids from NASA NeoWs, saves names + sizes to Cosmos for stage 3 | Keeps yesterday's list; game falls back to a built-in list |
| **cleanup** | Clock | Timer (nightly 03:00) | Deletes selfies older than 24 h (privacy) | Next night catches what was missed |

## 5. Live messages (contract so front end and back end can be built in parallel)
Phone → server: `join {name}` (team is assigned by the server: `team {playerId, team}`), `shake {power}`, `move {x, y}`, `fix {faultId}`, `aim {angle}`, `fire {}`, `vote {siteId}`, `build {moduleId, x, y}`
Server → all: `state {stage, players[], teams{}}` 10x per second, `fault {faultId, room}`, `asteroids [...]`, `stage {n}`, `avatar {playerId, url}`, `result {...}`
Full controls per stage: [GAME.md](GAME.md). New messages from it: `hold {stationId}`, `release {}`, `carry {moduleId}`, `brake {t}`, `host {start|skip|pause|addBots n}`. Changes to this list: edit this file first, in the same PR.

## 6. Lanes
**Tal: front end.** Big screen + phone pages, original ship + planet maps, 3D characters with face texture, face-oval selfie screen, stages 1–5 visuals.
**Yasen: cloud + back end.** game-server (WebSocket, stages logic), the 4 functions, Cosmos + Blob + queues, Terraform, ACR, deploy, cost + SLA + load test, report.
Both: Q&A drill (both must explain every part, no AI in the questions), slides, backup recording.

## 7. Tasks
### For Monday 30 Nov (demo): the full game
- [ ] T1 Tal: phone join page + face-oval selfie screen
- [ ] T2 Tal: big screen lobby with 3D characters wearing the face
- [ ] T3 Tal: ship map (original art), characters walking
- [ ] T4 Tal: Launch stage visuals (two rockets, fuel bars)
- [ ] T5 Tal: Asteroid stage visuals (tilt aim, fire)
- [ ] T6 Tal: Landing stage (planet map, live votes)
- [ ] T7 Tal: Base stage (walk on planet map, build modules) + final score / debrief screen
- [ ] Y1 Yasen: game-server: WebSocket, join, random balanced teams, stage machine 0–5, messages in §5
- [ ] Y2 Yasen: Dockerfile + ACR + Container Apps
- [ ] Y3 Yasen: avatar function (Blob trigger) + Blob Storage
- [ ] Y4 Yasen: director function (timer) + queue → faults in stage 2
- [ ] Y5 Yasen: debrief function (queue) + Cosmos DB
- [ ] Y6 Yasen: Terraform for all of it; deploy + tear down from a fresh clone
- [ ] Y7 Yasen: simulated phones load test (real number for "what saturates first")
- [ ] B1 Both: 8-min talk (problem, diagram, one decision we defend, one we'd change, monthly cost) + backup recording
- [ ] B2 Both: Q&A drill
### 30 Nov → 14 Dec: back-end refinement + report
- [ ] X-ray mode: big screen flips to the live architecture diagram with messages flowing
- [ ] Kill a game-server replica mid-game, game survives (state in Cosmos)
- [ ] Real NASA asteroid data in stage 3
- [ ] Cost: estimate (sourced, dated) vs actual from Cost Management
- [ ] README report, all 11 sections
- [ ] Stretch: AI background removal on selfies; speaking mission director; Segovia vs Madrid board

## 8. Rules we follow
- Maps and art are our own (no copied game assets; the handout asks us to cite anything we did not make).
- Selfies: used only as a face texture, no face recognition; deleted after 24 h; anyone can skip and get a default face.
- No secrets in the repo; AI use logged in `docs/AI-LOG.md` + commit trailers.
- Everything tagged `project=ground-control`; tear down when not in use.

## 9. Open
- Which Azure for Students account hosts it (proposed: Yasen's).
- Group of 2 vs the handout's 4–6: ask the professor.
