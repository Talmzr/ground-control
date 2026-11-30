# AI acknowledgement log

GenAI is allowed in this project with acknowledgement (handout, Rules). Every AI-assisted commit carries a trailer; this log lists what AI was used for.

| Date | Who | Tool | Used for |
|--|--|--|--|
| 2026-11-27 | Yasen | Claude Code (Claude Opus 5.5) | Repo skeleton, docs/PLAN.md |
| 2026-11-27 | Tal | Claude Code (Claude Sonnet 5.5) | Ship map data from the team's blueprint, walking logic, canvas renderer and demo page in src/game-server/public/ship/; web search for design references and art style boards (docs/design/) |
| 2026-11-27 | Yasen | Claude Code (Claude Opus 5.5, Claude Fable 5.2) | Plan v2, game design, original ship layout (generated + checked) |
| 2026-11-27 | Tal | Claude Code (Claude Sonnet 5.5) | Ship design V1: code that draws the FTL-inspired look, and its pictures (src/game-server/public/ship-design-v1/, docs/design/ship-design-v1/) |
| 2026-11-27 | Yasen | Claude Code (Claude Fable 5.2) | Game rules engine, bots, tests, WebSocket server, protocol doc |
| 2026-11-27 | Yasen | Claude Code (Claude Opus 5.5 agent) | Tal's Ship design V1 moved onto our floor plan (public/ship/art), 3D heads (public/common/head.js) |
| 2026-11-27 | Yasen | Claude Code (Claude Opus 5.5 agent) | Phone page (public/play): join, face scan, stage controls, roster, results |
| 2026-11-27 | Yasen | Claude Code (Claude Opus 5.5) | Cloud side: Terraform (infra/), the three functions (src/functions/), game-server Azure wiring (cloud.js), docs/COST.md from the Azure Retail Prices API and the Nov 2026 SLA document |
| 2026-11-27 | Tal | Claude Code (Claude Sonnet 5.5) | Closer phone camera and solid furniture in the game's ship (public/ship, public/play/view.js, tools/) |
| 2026-11-27 | Yasen | Claude Code (Claude Opus 5.5 agent; Claude Fable 5.2) | Big screen (public/screen), host page (public/host); real-browser checks (tools/phone-check.mjs) |
| 2026-11-27 | Tal | Claude Code (Claude Sonnet 5.5) | Art drafts for the Launch, Flight, Landing and Base stages: drawing code (public/stage-drafts) and pictures (docs/design/stage-drafts) |
| 2026-11-28 | Tal | Claude Code (Claude Sonnet 5.5) | Review of the Azure architecture (code, Terraform, docs, web research, message-size measurements) and the brief docs/AZURE-OPTIMIZATION.md |
| 2026-11-28 | Tal | Claude Code (Claude Opus 5.5) | Azure changes on branch azure/optimise: Cosmos DB removed, director queue-triggered, results to Blob, photo privacy and screen cap in the game server, local linux/amd64 image build in up.sh, Terraform roles, docs updated (PLAN, COST, PROTOCOL, CONTEXT, infra/README); checked claims against Microsoft docs |
| 2026-11-28 | Tal | Claude Code (Claude Opus 5.5) | Stage designs wired into the big screen (screen/lanes.js, screen/stage-art.js; backdrops and pieces exported from stage-drafts/art); faster teardown (infra/down.sh deletes the resource group in one call); deploy fixes found on the first Azure deploy (provider registration, apply retry, Event Grid role scope) |
| 2026-11-28 | Tal | Claude Code (Claude Sonnet 5.5) | The 13 ship task screens: drawing and input code (public/tasks) and pictures (docs/design/ship-tasks) |
| 2026-11-28 | Tal | Claude Code (Claude Sonnet 5.5) | Game ship back to Ship design V1 and its floor plan (public/ship, walking bounds in game.js, ship map on the task sheet) |
| 2026-11-28 | Tal | Claude Code (Claude Sonnet 5.5) | Implementation brief for the ship voyage (docs/VOYAGE-IMPLEMENTATION.md): rules, protocol proposal, balance simulation, map check |
| 2026-11-28 | Tal | Claude Code (Claude Opus 5.5) | Ship voyage, steps 0–4 on branch voyage: Commons fix and reach test, stages/voyage.js (tasks, points, cooldowns, gun console), private messages, bots, tests, phone task overlay and walking, big-screen voyage lane, switch from Flight with the new timings |
| 2026-11-28 | Tal | Claude Code (Claude Sonnet 5.5) | Mars activities art: drawing code (public/mars-drafts), pictures (docs/design/mars-drafts) and notes (docs/design/mars-ui-plan.md) |
| 2026-11-28 | Tal | Claude Code (Claude Opus 5.5) | Mars base: stages/mars.js (build, tasks, supply chain, sabotage, base-built bonus), playable Mars task screens on Tal's art (public/mars), phone and big-screen Mars views, plots moved next to the lander |
| 2026-11-28 | Tal | Claude Code (Claude Opus 5.5) | Mars polish on branch mars-polish, checked against the Mars pictures in a real browser: "+" and ":" on the phone, phone top bar and sabotage screen, two-line context button, big-screen Mars score panel with time left, MARS BASE header and red sabotage box, garage plug snap 14, GAME.md brought up to date |
| 2026-11-28 | Yasen | Claude Code (Claude Opus 5.5 agent) | Voyage step 5: rooms broken by a mole or the director and 2 s repairs, Sick Bay / Watch Room clue / Lookout effects, director decide() rewritten for breaks, hull removed; protocol, tests, phone and big-screen views; checked in headless Chrome |
| 2026-11-29 | Tal | Claude Code (Claude Opus 5.5) | Launch taps: shake budget per phone (burst 4, 12 a second) so taps that arrive in the same 0.1 s tick are no longer dropped; protocol, settings and tests |
| 2026-11-29 | Tal | Claude Code (Claude Opus 5.5) | Team draw shows only the teams in play; voyage points sent to the phone in welcome (no copy on the phone); docs name Tal's subscription; README report outline |
| 2026-11-29 | Tal | Claude Code (Claude Opus 5.5) | Voyage always runs the full 180 s (no early landing after all 13 tasks); launch screen shows a motion-sensor status line (https, listening, peak shake) to find why shaking does not count on Android |
| 2026-11-29 | Tal | Claude Code (Claude Sonnet 5.5) | Astronaut suit: design note, porthole art as drawing code (public/suit) and pictures (docs/design/astronaut), twelve suit colours, team antennas, implementation brief (docs/SUIT-IMPLEMENTATION.md); not wired into the game |
| 2026-11-29 | Tal | Claude Code (Claude Opus 5.5) | Scoring back to plain points with no caps (score out of 500 removed): launch 50/40/30 by full tank, landing 10/5/0 per player brake, winner by total points; phone, big screen, host page, tests, phone-check, GAME.md, PROTOCOL.md |
| 2026-11-29 | Tal | Claude Code (Claude Opus 5.5) | Region moved to France Central (closest to Spain): infra default, infra README, COST/PLAN/CONTEXT/AZURE-OPTIMIZATION notes, deck proof slide |
| 2026-11-29 | Tal | Claude Code (Claude Sonnet 5.5) | Landing animation art (fix plan C1): descent from the landing.png design, soft landing and crash, three sites (public/landing-art, docs/design/landing), description and implementation brief (docs/LANDING-IMPLEMENTATION.md); not wired into the game |
| 2026-11-29 | Yasen | Claude Code (Claude Opus 5.5 agent) | Landing animation wired in (fix plan C1): phone descent under the brake bar and soft/crash ending from Tal's landing-art, also over Mars when the stage ends at touchdown; old touchdown picture and landing flashes removed; dotted way down on the big screen; thud at contact |
| 2026-11-30 | Tal | Claude Code (Claude Opus 5.5) | Lobbies: many games at once on one server, the big screen opens a lobby and is its host (no host key), phones join by code; ship hitboxes back except the Commons chairs |
| 2026-11-30 | Yasen | Claude Code (Claude Opus 5.5) | Deploy without the host key, default region germanywestcentral (infra, up.sh); the report README (11 sections) built from the docs and main.tf; stale host-key and region text fixed in infra/README and COST |
