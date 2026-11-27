# Ground Control: plan v3 (27 Nov, night)

Cloud Computing group project, IE Segovia. Tal Mizrahi + Yasen Dzhenkov.
**Demo: Mon 30 Nov (40 %). Repo + report: Mon 14 Dec 23:59 (60 %).**
How each stage plays: [GAME.md](GAME.md). Why we chose this: [CONTEXT.md](CONTEXT.md). Handout: [HANDOUT.md](HANDOUT.md).

**What changed in v3:** 3 teams racing in 3 lanes · first base wins · one secret mole per team · pixel art · the selfie as a flat 2D face on a round head. Design: [GAME.md](GAME.md).
**Kept from v2:** 4 stages instead of 6 · gameplay is 5 minutes · Azure spend capped at €80 · choices made by Yasen + Tal in §9.

## 1. The idea (no tech)
Audiences at lectures and events sit passive. Ground Control turns a room into one live space mission played on the phones people already carry. Everyone takes a selfie and becomes a character with their own face. Three random teams race from Earth through an asteroid field to a foreign planet; the first to build its base wins, and each team hides one mole working for a rival.

## 2. The 5 minutes
Joining happens before the clock starts (QR on screen while we introduce the project).

| Part | Phone | Big screen (3 lanes, one per team) | Cap |
|--|--|--|--|
| **Join + face scan** (before the clock) | QR → name → selfie → your face on your character | Lobby fills with characters | — |
| **Team draw + secret role** | Team colour; hold to reveal CREW or MOLE | Everyone dealt into **3 random teams**, equal sizes | 15 s |
| **1 Launch** | Shake | Three rockets fuelling; each lifts off when full | 45 s |
| **2 Flight** | Gunners tilt + tap; engineers walk + hold FIX; swap at half time | Three ships flying through asteroids | 90 s |
| **3 Landing** | Vote a site, tap BRAKE on time | Three landers coming down | 45 s |
| **4 Base** | Walk, hold to carry modules | Three bases; the first finished wins | 90 s |
| **Finish** | Hero card | Podium, mole reveal | 15 s |

Teams move through the stages at their own speed; the caps keep the whole game at 5 minutes.

All times sit in one config file.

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
                       │           └── [fn director] (timer, every 10 s)
                       ▼
                 Cosmos DB (serverless): players, missions, scores
```
Live game state stays in the game server's memory (fast); it is saved to Cosmos DB at the end of every stage. Infra from Terraform (`infra/`). Managed identity between services; no keys in the repo.

| Component | Azure | AWS twin | Always-on / event-driven |
|--|--|--|--|
| game-server (Node.js, WebSocket, serves all pages) | Container Apps, consumption (+ ACR Basic) | ECS Fargate / App Runner (+ ECR) | always-on while a session runs, **zero replicas otherwise** |
| avatar | Functions, Blob trigger | Lambda, S3 event | event-driven |
| director | Functions, Timer trigger | Lambda + EventBridge schedule | event-driven |
| debrief | Functions, Queue trigger | Lambda + SQS | event-driven |
| selfies | Blob Storage | S3 | managed store |
| game data | Cosmos DB serverless | DynamoDB on-demand | managed store |
| queues | Storage Queues | SQS | managed |

## 4. Event-driven parts (source, trigger, failed event)
| Function | Event source | Trigger | What it does | Failed event |
|--|--|--|--|--|
| **avatar** | Selfie lands in Blob `selfies/raw/<missionId>.<playerId>.jpg` | Blob created → Event Grid → queue `selfie-uploaded` (no function key needed) | Crops to the oval and makes the square face picture for the character's head, saves it, records it in Cosmos, tells game-server | Retried 5x, then poison; player gets the default face |
| **director** | Clock | Timer, every 10 s | During a mission: picks the next asteroid wave, dust devil or whole-room event (harder for the leading team), puts it on queue `director-events` | A missed tick = no event that tick |
| **debrief** | game-server posts `{missionId}` on queue `mission-ended` | Queue message | Podium, finish times, mole results and awards; writes the mission to Cosmos | Retried 5x, then `mission-ended-poison`; can be re-run by hand |

After Monday: `cleanup` (nightly timer, deletes selfies older than 24 h; until then we delete them by script after each session) and `asteroid-feed` (daily timer, real asteroid names from NASA).

## 5. Budget: hard limit €80 for the whole project
Full table, sources, SLA and scale numbers: [COST.md](COST.md) (Azure Retail Prices API, region **Germany West Central**, read 27 Nov 2026). The student subscription only allows austriaeast, switzerlandnorth, denmarkeast, belgiumcentral and germanywestcentral.

| | Per month, resource group left up, game server running 40 h |
|--|--|
| Without free monthly grants | ≈ €21.7 |
| With free grants (not confirmed for the student subscription) | ≈ €5.8 |

The game server costs ≈ €0.097 per running hour and nothing at zero replicas. The registry (≈ €0.15 a day) and the director's timer are the two things that bill while nobody plays.

How we stay under €80:
1. **Zero when idle.** game-server has min replicas 0 (1 only for rehearsals and the demo) and max replicas 1: the live game is in that one process's memory, which is also our "what saturates first" answer.
2. **Consumption only.** No Dedicated plan, no Premium, no GPU, no paid AI service. One meter to watch after the first deploy: the Container Apps "Environment Management Hour" (should not apply to us; it would be about €65 a month if it did).
3. **Budget on the resource group** at 80 (in the subscription's billing currency) with mails at 25, 50, 75 %. A budget warns, it does not stop anything; the stop is rule 1 plus `infra/down.sh` after work sessions.
4. **Cost check** in Cost Management after every session (the report needs "what we actually spent").
5. The same student credit also pays for an unrelated VM in Yasen's subscription; if the credit runs short, the whole system moves to Tal's subscription with `infra/up.sh` there.

## 6. Live messages (contract between front end and back end)
Phone → server: `join {name}`, `shake {power}`, `aim {x, y}`, `fire {}`, `move {x, y}`, `hold {targetId}`, `release {}`, `vote {siteId}`, `brake {t}`, `sabotage {}`, `suspect {playerId}`, `facedown {on}`
Host → server: `host {start | skip | pause | addBots n}`
Server → all: `state {clock, players[], teams{}}` (each team carries its own stage and progress) 10x per second, `team {playerId, team}`, `role {playerId, gunner|engineer}`, `secret {crew|mole, forTeam}` (to that one phone only), `sabotaged {team, stage}`, `verdict {team, playerId, right}`, `event {flare|silent}`, `wave [...]`, `fault {faultId, room}`, `stage {n}`, `avatar {playerId, url}`, `result {...}`
Changes: edit this list first, in the same PR.

## 7. Lanes
**Tal: front end.** Phone + big-screen pages, pixel art for ship, planet and bodies; round heads with the players' selfies drawn flat (2D), the 4 stages' visuals.
**Yasen: cloud + back end.** game-server (WebSocket, teams, stage clock, scoring), 3 functions, Cosmos + Blob + queues, Terraform, registry, deploy, budget, load test, report.
Both: talk, backup recording, Q&A drill (no AI allowed in the questions).

## 8. Tasks for Monday (build order: if time runs out, the top of the list still demos)
- [x] Y1 game-server: join, 3 random balanced teams, per-team stage machine with caps, race order, test bots, WebSocket server ([PROTOCOL.md](PROTOCOL.md)) · host page still to do
- [x] Y1b moles: secret roles, sabotage with cooldown, suspect marks, verdicts, reveal data (rules + tests)
- [ ] T0 ship art: move Tal's Ship design V1 onto our floor plan (`public/ship`), then use its tools and palette for every scene
- [ ] T1 phone join + face-oval selfie + CLASSIFIED card · T2 big screen: lobby, 3-team draw, 3 lanes, race strip (pixel art)
- [x] Y2 Dockerfile, registry, Container Apps, Terraform, budget + alerts: written and validated offline (`infra/`), **not deployed yet**
- [x] Y3 avatar function (selfie → head texture) + Blob Storage: written + unit-tested, not deployed
- [ ] T3 + Y4 Stage 1 Launch (visuals / shake scoring)
- [ ] T4 + Y5 Stage 2 Flight (asteroid field, ship (our own layout, done), gunner/engineer swap) + director function
- [ ] T5 + Y6 Stage 3 Landing (vote, brake)
- [ ] T6 + Y7 Stage 4 Base (carry modules)
- [ ] Y8 debrief function + Cosmos DB · T7 debrief screen
- [ ] Y9 load test with simulated phones (the number for "what saturates first")
- [ ] B1 talk + backup recording · B2 Q&A drill
### 30 Nov → 14 Dec
Back-end refinement (cleanup + asteroid-feed functions, kill-a-replica test, X-ray view of the architecture), cost estimate vs actual, README report (11 sections).

## 9. Decided (Yasen + Tal, 27 Nov)
1. **Flight stage:** gunners shoot, engineers fix, roles swap at half time.
2. **5-minute game in the 8-minute slot:** stays 5 minutes; we have some leeway on time.
3. **Faces (changed 27 Nov, late):** 2D. The selfie is drawn flat on a round head, in every stage, on a pixel-art body. (3D heads were built and then dropped.)
4. **Ship layout:** replaced with our own design (a tail-sitter rocket, `src/game-server/public/ship`); drawing style kept for now.
5. **Azure account:** Yasen's. The handout requires ONE member's subscription, so if the credit runs short we move everything to Tal's with `terraform apply` there; we do not split across two.
6. **Group:** the two of us.

7. **v3 (Yasen, 27 Nov night):** three teams, three lanes, a race to the base, one secret mole per team, pixel art, extra fun ideas (★ in GAME.md).

8. **Art (27 Nov night):** the game's pixel-art style is Tal's Ship design V1; the plan and stages stay as they are.

## 10. Rules we follow
- Maps and art are our own; anything not ours is cited.
- Selfies: a face texture only, no face recognition, deleted after each session, anyone can skip.
- No secrets in the repo; AI use in `docs/AI-LOG.md` + commit trailers.
- Everything tagged `project=ground-control`.
