# This needs to be changed: Azure optimisation brief

**Written:** 28 Nov 2026, by Tal with Claude Code. **Based on:** `main` at commit `e3d2ef4`.
**Status:** proposals for the team to review. Nothing in this brief has been implemented or approved yet.

**Top priority of the project right now: optimise the Azure architecture.** The game itself (art, extra features) comes second.

## Status, 28 Nov (branch `azure/optimise`, not deployed yet)

Tal approved removing Cosmos DB and "fix and optimise everything"; deployment is tested later. **Yasen has not
reviewed this yet** (cloud and back end are his lane): merge only after he agrees.

| Item | Status |
|--|--|
| C1 image build | **Done in code.** `up.sh` builds with `docker buildx --platform linux/amd64` and pushes; Terraform gives the deployer AcrPush. Functions are packaged in a `node:24-alpine` container, so the deployer needs only az, Terraform and Docker. Unique image tag per build. Sticky-sessions step removed (does nothing with one replica). |
| C3 remove Cosmos DB | **Done.** Account, database, containers, 5 role assignments, provider, SDK and setting removed. `debrief` writes `results/<missionId>.json` (new Blob container `results`); `avatar` writes no record. |
| C4 queue-triggered director | **Done.** The server sends a summary on queue `game-tick` every 10 s while a game runs (60 s TTL); `director` is queue-triggered (+ `game-tick-poison`). No idle runs. Whole-room events (flare, silence) are still announced but not shown: **open** (front end). |
| C6 polling | **Done:** `maxPollingInterval` 2 s. Correction: it does not block the demo in the old design, and the bigger delay on Flex is a function scaling from zero, which polling does not fix. Measure in Azure. |
| C9 (a) docs | **Done** (PLAN §3, CONTEXT 6 → 15). (b) checkpoints: not started, decide after the demo. |
| C10 privacy, security | **Done:** unguessable photo addresses (`/avatar/<uuid>`, new per picture); max 10 screens + hosts; sockets without `hello` closed after 10 s; host key compared in constant time; photos deleted from Blob once the face is in memory, the rest at the next game (lifecycle rule = backstop). **Not done:** host-key attempt limit (accepted: a lock-out would also lock out the real host, whose page reconnects every second; use a long key), expiry of results (they hold names; say so in the report). |
| C11 lost results | **Done:** the result send is retried 3 times. Redundancy reasoning in COST.md. |
| C14 documents | **Done** for PLAN, COST, PROTOCOL, CONTEXT, infra/README (App Runner → ECS Fargate, Cosmos, timer, persistence, "no Docker", avatar trigger and crop). The 11-section README: after the demo. |
| C2 deploy, C5 compression, C7 Content Safety, C8 hall of fame, C12 evidence, C13 write-up | **Not started.** C5 waits for a load test in Azure (classroom size ≈ 2.3 MB/s total is not a problem). |

**Corrections to this brief found on 28 Nov:**
- Microsoft lists **Azure for Students as not supported by Cost Management** ("Understand Cost Management data", updated 2 Jun 2026). The budget may be refused on the first apply (now optional: `budget_enabled`), and "actual spend" may have to come from the remaining-credit figure instead.
- C6 is not P0 (see table). C5 before the demo is riskier than stated: it changes every page's hot path.
- New cost estimate after C3 + C4: ≈ €17.2 a month without free grants, ≈ €4.6 with them (was €21.7 / €5.8). Composite SLA: director 99.70 %, debrief 99.70 %, avatar 99.44 %, all from published figures now.
- Verified: ACR Tasks pause notice (page updated 23 Nov 2026), App Runner closed to new customers (the AWS page gives no date), Content Safety image checks in Switzerland North but not Germany West Central, 5,000 free images a month with a hard stop, queue polling default 1 minute, Flex scales each queue function on its own instances.

---

## 0. How to use this brief

This is written for a new working session (person or AI) that will optimise the Azure services.

1. **Start at the architecture level.** Agree the target design (section 6) and the decisions (section 8) before changing code. File names are given so you can find things, not as an invitation to patch lines one by one.
2. **Judge every change against the grade** (section 1): does it make the system work in Azure, easier to defend, cheaper, safer or more reliable?
3. **Nothing here is approved.** Confirm decisions with Tal and Yasen. The cloud and back end are Yasen's lane (`docs/PLAN.md` §7), so agree changes there with Yasen. Yasen is actively committing to `main`: pull first.
4. **Keep the game working.** Tests exist in `src/game-server` and `src/functions` (`npm test`). They were not re-run while writing this brief.
5. **Project rules:** no secrets in the repo; record AI use in `docs/AI-LOG.md` and commit trailers; tag Azure resources `project=ground-control`.
6. **Check anything marked "unverified"** (section 9) before relying on it.

---

## 1. What is being graded

Source: `docs/HANDOUT.md` (the handout wins if anything here differs).

| Deliverable | Due | Weight | Points |
|--|--|--|--|
| Presentation and live demo | **Mon 30 Nov** | 40% | Demo works **in Azure** along its main path 15 · architecture story 10 · questions 10 · timing 5 |
| Repository and report | **Mon 14 Dec, 23:59 CET** | 60% | Works and is reproducible 20 · architecture justified, with AWS alternatives 15 · cost and reliability with numbers 15 · security and craft 10 |

- The project is 25% of the course grade.
- **35 of 100 project points depend directly on the system running in Azure** (demo 15 + reproducible deployment 20).
- The talk is 8 minutes plus 3 of questions. It must cover the problem, the architecture, **one decision you would defend, one you would change**, and the monthly cost. Have a recording ready: using it because the network fails is not penalised, needing it because nothing was deployed is. Cosmos DB (C3) is a ready-made "decision we would change".
- The handout asks for services chosen because a requirement calls for them, and says a small system that works beats a large one that half-works. **Optimising does not mean adding services.**
- Both team members must be able to explain every part, without AI, in the questions. Every extra part is one more thing to explain.

### The seven requirements

| # | Requirement | Today | Gap |
|--|--|--|--|
| 1 | At least 3 Azure services doing real work | About 8 in code | Some do weak work (see C3, C7, C8) |
| 2 | Own container, from own Dockerfile, in own registry | `src/game-server/Dockerfile` | Cannot be built the way the script does it (C1) |
| 3 | Event-driven Azure Function | `avatar`, `director`, `debrief` | Never run in Azure |
| 4 | State in a managed data store | Blob Storage, Cosmos DB | Live game state is in server memory; documents overstate what is saved (C9) |
| 5 | Reproducible from the repo | Terraform, `infra/up.sh`, `infra/down.sh` | Never applied (C2) |
| 6 | No secrets in the repo | Managed identities, storage and database keys off | Met in code |
| 7 | One student subscription, allowed region, within credit | France Central (Germany West Central until 29 Nov), €80 budget | Not deployed |

### Constraints

- One Azure for Students subscription (Yasen's at the time of this review; now Tal's, CONTEXT.md 18). Allowed regions on 27 Nov: `austriaeast`, `switzerlandnorth`, `denmarkeast`, `belgiumcentral`, `germanywestcentral`.
- Spending cap the team set: €80 for the whole project.
- The handout expects groups of 4–6; the team is two. **Confirm that the instructor accepts this.**

---

## 2. Current state

- **Nothing is deployed to Azure** according to the repo: Terraform was only validated offline (`infra/README.md`, "Not verified").
- Written: game rules and bots, WebSocket server, phone page, big screen, host page, three functions, Terraform, cost and SLA document.
- Not done: deployment, test on real phones, Azure load test, actual spend, talk and backup recording.

| What | Where |
|--|--|
| All Azure resources and roles | `infra/main.tf`, `infra/variables.tf`, `infra/versions.tf` |
| Deploy and tear down | `infra/up.sh`, `infra/down.sh`, `infra/README.md` |
| Game server (pages + WebSocket) | `src/game-server/server.js`, `game.js`, `bots.js`, `Dockerfile` |
| Server's Azure wiring | `src/game-server/cloud.js` |
| Functions | `src/functions/app/*.js`, logic in `src/functions/lib/`, `src/functions/host.json` |
| Messages between parts | `docs/PROTOCOL.md` ("Cloud messages") |
| Plan, cost, requirements | `docs/PLAN.md`, `docs/COST.md`, `docs/HANDOUT.md` |

---

## 3. Current architecture

### Services

| Azure service | Role today | When it works | AWS equivalent |
|--|--|--|--|
| Container Apps (Consumption) | Game server and web pages. 1 vCPU, 2 GiB, 0–1 replica | While anyone is connected | ECS Fargate |
| Container Registry (Basic) | Server image | Deploy, start-up | ECR |
| Functions (Flex Consumption), 512 MB, max 10 | `avatar`, `director`, `debrief` | Selfie, every 10 s, game end | Lambda |
| Blob Storage (LRS) | Raw selfies and 256 px faces; deleted after 1 day | Joining | S3 |
| Storage Queues (6, incl. 2 poison) | Messages between parts | All flows | SQS |
| Event Grid | "Blob created" → queue | Each selfie | EventBridge / S3 events |
| Cosmos DB (serverless) | Live summary, face records, results | During and after games | DynamoDB on-demand |
| Second storage account | The Functions host's own files and locks | Always | — |
| Log Analytics + Application Insights | Logs, capped at 0.1 GB/day | Always | CloudWatch |
| Managed identities (4 user-assigned + 2 system) | Passwordless access, least privilege | Always | IAM roles |
| Budget | Emails at 25/50/75%; does not stop spending | Monthly | AWS Budgets |

### The three event flows

1. **Selfie:** phone → server (`POST /selfie`, ≤300 KB) → Blob `selfies/raw/` → Event Grid → queue `selfie-uploaded` → `avatar` → Blob `selfies/face/` + Cosmos record + queue `avatar-ready` → server downloads the face. The server shows the **raw photo at once**.
2. **Director:** server upserts Cosmos `missions/live` every 5 s → `director` (timer, every 10 s) reads it → queue `director-events` → server adds asteroid waves.
3. **Game over:** server → queue `mission-ended` → `debrief` → Cosmos `missions` and `players`.

**The game plays without the director.** The server spawns an asteroid for each flying team every 1.2 s by itself. The director only adds extra waves. Its whole-room events (solar flare, silence) are announced by the server, but neither the phone page nor the big screen shows them, and they are not in the rules.

Failures: queue-triggered functions retry 5 times, then poison queue. Event Grid retries delivery up to 10 times in 60 minutes. The server treats every cloud call as best-effort and never waits.

### Access (from `infra/main.tf`)

| Identity | Can do |
|--|--|
| game | Pull image; read/write selfies container; process `director-events`, `avatar-ready`; send `mission-ended`; write Cosmos `missions` |
| avatar | Read/write selfies; consume `selfie-uploaded` (+poison); send `avatar-ready`; write Cosmos `players` |
| director | Send `director-events`; read Cosmos `missions` |
| debrief | Consume `mission-ended` (+poison); write Cosmos `missions`, `players` |
| Function host (system) | Its own storage account; publish telemetry |
| Event Grid (system) | Send to `selfie-uploaded` |

The only password is the host-page key, passed in at deploy time and stored as a container secret (it also ends up in the local Terraform state, which is git-ignored).

### Cost (the team's estimate, `docs/COST.md`)

Per month with the resource group left up and 40 server hours: **≈ €21.7 without free grants, ≈ €5.8 with them.**

| Item | Without grants | With grants |
|--|--|--|
| Log Analytics | ≤ €8.05 | €0 |
| Container Registry Basic (bills even when idle) | €4.49 | €4.49 |
| Functions, mostly the director's 10 s timer | €4.40 | €0.99 |
| Container Apps (≈ €0.097 per running hour) | €3.88 | €0 |
| Egress, storage, Cosmos (€0.10), Event Grid | ≈ €0.87 | ≈ €0.32 |

### Uptime on paper (composite SLA, team's method)

| Path | Composite |
|--|--|
| Main: phone → Container Apps, warm | 99.95% |
| Main, waking from zero | 99.85% |
| Selfie upload | 99.85% |
| `avatar` | 99.43% |
| `director` | 99.68% (assumes 99.99% for Cosmos, unconfirmed for serverless) |
| `debrief` | 99.79% (same assumption) |

---

## 4. What needs to change

**Priority:** **P0** blocks the demo · **P1** core optimisation · **P2** strengthens the grade after the demo.

### C1 (P0) The planned cloud image build is not available on free credit

- **Problem:** the deploy script has Azure build the container image (ACR Tasks). Microsoft states that these task runs are temporarily paused for subscriptions funded by free credits ([ACR Tasks overview](https://learn.microsoft.com/en-us/azure/container-registry/container-registry-tasks-overview), page updated 23 Nov 2026). The page does not name Azure for Students; community reports say student accounts are affected. Not yet tried on the team's subscription.
- **Why it matters:** if it fails, nothing after it deploys, and requirements 2 and 5 are not met.
- **Direction:** decide where the image gets built and pushed to our registry: a laptop with Docker, or a hosted CI runner. The image must be x86-64 Linux (at least one team laptop is ARM, so state the target platform explicitly). Update the deploy script and `infra/README.md`, which currently says no Docker is needed.
- **Done when:** a fresh clone on a teammate's machine produces a running public URL by following the README.
- **Touches:** `infra/up.sh`, `infra/README.md`.

### C2 (P0) Deploy now and prove the main path in Azure

- **Problem:** nothing has run in Azure two days before the demo.
- **Risks listed by the team as untested:** resource names and quotas, provider registration, role propagation delays, key-less storage creation, Flex identity settings, Event Grid → queue with identity, Cosmos input binding, zip deployment on Flex, image pull on first revision, WebSockets through ingress, scale from zero, lifecycle rule, budget mails, deploy duration.
- **Also:** the deploy script is bash and needs Azure CLI, Terraform ≥ 1.9, Node 22+, `zip` (and Docker after C1). Terraform state lives only on the deploying laptop. A teammate with Contributor access cannot run a full apply, and that access must be re-added after each redeploy.
- **Direction:** do one clean deploy, play a full game on real phones, fix what breaks, then tear down and deploy again to prove it repeats. For the demo keep one replica running (`min_replicas = 1`) and record a backup video. The day after, check Cost Management, including that no "Environment Management" charge appears (about €65 a month if it did).
- **Done when:** a full game with real phones has completed against the Azure URL, twice.

### C3 (P1) Remove Cosmos DB

- **Problem:** only **one** read exists in the whole system: `director` reading the live summary. The face records written by `avatar` and the results written by `debrief` are **never read** by anything. The summary cannot restore a game.
- **Why it matters:** an extra service to deploy, explain and defend, with an uptime figure the team could not confirm, for almost no real work. Cost is not the argument (about €0.10 a month).
- **Direction:** director input travels in a queue message (C4); `debrief` writes one results file per mission to Blob Storage; drop the face record (the face file name already identifies mission and player). Remove the Cosmos account, database, containers, five role assignments, provider registration and SDK dependency.
- **Requirement 4 stays met:** Blob Storage is a managed data store. Server memory or players' phones would **not** satisfy it.
- **Trade-offs:** past results can no longer be queried; the "managed database" story gets thinner; `debrief` uptime on paper 99.79% → 99.70%.
- **Alternative if the team wants to keep it:** give the data a real reader (a cross-game leaderboard) and justify Cosmos with that query. Table Storage is a middle option.
- **Done when:** no Cosmos resource or dependency remains, all three flows work, cost, SLA and plan documents are updated.
- **Touches:** `infra/main.tf`, `infra/versions.tf`, `cloud.js`, all three functions and their tests, `docs/PLAN.md`, `docs/COST.md`, `docs/PROTOCOL.md`.

### C4 (P1) Stop the director running around the clock

- **Problem:** `director` fires every 10 s all month (about 259,200 runs) whether or not anyone plays, and needs a database only to receive its input.
- **Direction:** while a game runs, the server sends the summary **inside a queue message** about every 10 s; `director` is triggered by it and answers on `director-events`. Keep the "ignore stale or other-mission messages" rule.
- **Gains:** no idle executions (up to €4.40 a month without grants), no stored summary, one dependency fewer, uptime on paper 99.68% → 99.70%.
- **Trade-offs:** no timer trigger remains (the handout does not require one). The director's logic is small, so be ready to defend why it is a separate function (decoupled, tunable without redeploying the game) or fold it into the server and rely on the other functions. The planned post-demo `asteroid-feed` job (daily, real NASA names) would be a timer trigger with a real purpose.
- **Also decide:** either show the whole-room events on the pages or remove them. Today they have no visible effect, so do not present them as a feature.
- **Done together with:** C3 and C6 (a message delayed more than 30 s is ignored as stale).
- **Touches:** `infra/main.tf` (a new queue, its poison queue and roles), `cloud.js`, `src/functions/app/director.js`, `docs/PROTOCOL.md`.

### C5 (P1) Cut the broadcast, the first thing that saturates

- **Problem:** the server sends the full game state, uncompressed, to every connected page 10 times a second. Traffic grows with players squared. At 120 players that is about 29 MB/s from one single-core process, and about 72 MB per phone per 5-minute game. Classroom Wi-Fi may give out before Azure does (inference, not measured).
- **Measured on 28 Nov** (bots playing full games, state sampled every 2 s, compressed in a headless browser; **sizes only**, no CPU or network measurement; raw sizes match the team's 7.1 and 23.9 KB):

| One state message | 30 players | 120 players |
|--|--|--|
| Today (raw) | 7.16 KB | 24.09 KB |
| Compressed on its own | 1.06 KB | 2.15 KB |
| Rounded numbers, compressed | 0.76 KB | 1.61 KB |
| Own team only, rounded, compressed | 0.49 KB | 0.79 KB |
| Compressed as a continuous stream (per-connection dictionary) | 0.16 KB | 0.37 KB |

- **Direction:** round numbers and compress **once per tick**, send the same bytes to everyone, unpack in the browser. At 120 players that is about 1.9 MB/s instead of 29 (≈ 15 times less) and ≈ 4.8 MB per phone. Browser decompression needs a current browser (iOS 16.4 or later; check older phones get a fallback). The WebSocket library's built-in per-connection compression shrinks messages further but compresses separately for every client, so measure CPU and memory before choosing it. Per-team slices are a later step.
- **Also:** any number of clients can connect as a "screen" and each receives the full state. Cap it.
- **Done when:** bytes per second at 30, 60 and 120 clients are measured **in Azure**, before and after, and quoted in the report. This is the answer to "what saturates first, and what did you do".
- **Touches:** `server.js`, phone and big-screen pages, `docs/PROTOCOL.md`, `docs/COST.md` "Scale".

### C6 (P1) Queue triggers can be a minute late

- **Problem:** the Functions queue trigger backs off between polls up to a default maximum of **1 minute** ([queue trigger docs](https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-storage-queue-trigger)). `host.json` does not change it. After a quiet spell, `avatar`, `debrief` and (after C4) `director` may react late. Behaviour on Flex Consumption specifically is unverified.
- **Direction:** set a short maximum polling interval (a couple of seconds), then confirm in Azure that every trigger fires and measure the delay.
- **Touches:** `src/functions/host.json`.

### C7 (P1) Give `avatar` real work: check photos before they reach the projector

- **Problem:** the phone already crops the selfie to the box around the face oval, at 240 px wide, and compresses it. The function then cuts a centred square (trimming the top and bottom of that box) and enlarges it to 256 px, so it adds little and may cut off part of the face (from reading the code; not checked with a real photo). The unchecked raw photo appears on the big screen immediately.
- **Why it matters:** projecting photos from a room of phones is a real safety requirement, and it turns a thin function into a defensible one.
- **Direction:** `avatar` sends each photo to **Azure AI Content Safety**; show the default face until a photo is approved; keep the default if it is rejected or the check is unavailable. Access through managed identity.
- **Team rule:** `docs/PLAN.md` §5 says no paid AI service, so use the free tier only and update that line.
- **Facts:** free tier 5,000 images a month, hard stop at the limit ([pricing](https://azure.microsoft.com/en-us/pricing/details/content-safety/)). Germany West Central is not listed for image checks; **Switzerland North** is, and it is on the allowed list ([regions](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/region-availability)). Photos would then leave Germany: say so in the report.
- **Trade-offs:** one more service and dependency in the selfie path, a short delay before faces appear (see C6), recompute that path's SLA.
- **Done when:** a test image that should be rejected is rejected, and the lobby only ever shows approved faces.

### C8 (P2) Give `debrief` a reader

- **Problem:** the game server already computes the podium, moles and awards; `debrief` only reshapes them and saves results that nothing shows.
- **Direction:** show a hall of fame (the server reads the results files), or produce the planned "mission poster". If neither gets built, state that results are kept for the record only.

### C9 (P1) Be accurate about state and saving

- **Problem:** `docs/PLAN.md` §3 says state is saved to Cosmos DB at the end of every stage, and `docs/CONTEXT.md` says a restart loses nothing. **Neither is true:** the code writes a small summary every 5 s (which cannot restore a game) and the final result. A restart, redeploy or scale-to-zero wipes the live game.
- **Options:** (a) correct the documents and state the limitation; (b) also save a checkpoint to Blob at each stage change and restore from it after a restart, which strengthens requirement 4 and reliability but is real work.
- **Suggested:** (a) before the demo; decide on (b) afterwards.

### C10 (P1) Close the privacy and security gaps

| Gap | Direction |
|--|--|
| Face photos are served at guessable addresses (`/avatar/p1`, `/avatar/p2`, …) to anyone | Unguessable per-photo addresses |
| Unlimited "screen" connections (also a denial-of-service risk) | Cap them |
| `docs/PLAN.md` promises selfies are deleted after each session (by script until a `cleanup` function exists); no such script is in the repo, and the daily lifecycle rule can take about 2 days | Delete at game end; keep the lifecycle rule as a backstop |
| Names and stats stay stored until teardown | Say so in the report, or expire them |
| Host key has no attempt limit (minor) | Accept and document, or limit attempts |

### C11 (P2) Don't lose results; justify redundancy

- The result message is sent once (apart from the SDK's own retries); if it fails it is only logged. Retry it, or write the result to storage before announcing it.
- One region and locally redundant storage are reasonable for this project. Say why, and what would change for production.

### C12 (P1) Collect evidence

- Use Container Apps' built-in metrics (CPU, memory, network) and Application Insights for the functions. The 0.1 GB/day log cap may cut off logs during a load test.
- Load-test the deployed system with the bots, watching for the first limit reached.
- Record screenshots in `docs/`, and actual spend from Cost Management next to the estimate, with the reason for the difference. The report requires this.

### C13 (P2) Have a credible next step for scale

- **Limit:** exactly one replica, because the game lives in its memory (and a 120-player cap). A bigger replica helps little: the game process mainly uses one core.
- **Next step to present:** **Azure Web PubSub** holds the client connections and does the fan-out. Free tier: 20 connections, too small. Standard: about $1.61 per unit per day ([third-party figure](https://www.epcgroup.net/azure-web-pubsub-pricing-and-features-real-time-messaging), unverified), with 1 million 2 KB messages per unit per day included ([billing model](https://learn.microsoft.com/azure/azure-web-pubsub/concept-billing-model)). A 120-player game with C5's compression is about 360,000 messages, inside that allowance.
- **Cost of doing it:** connection handling must be reworked. **Do not build it before the demo.** Redis is the other route and adds cost and complexity.

### C14 (P2) Fix the documents before they are graded

- AWS equivalent: AWS App Runner is [closed to new customers](https://docs.aws.amazon.com/ja_jp/apprunner/latest/dg/apprunner-availability-change.html) since 30 April 2026. Name ECS Fargate (`docs/PLAN.md` §3).
- Persistence claims (C9), "no Docker" (C1), and every Cosmos mention if C3 is accepted.
- `docs/PLAN.md` §3–4 differ from the code: `avatar` is listed as a Blob trigger (it is Event Grid → queue), "crops to the oval" (it centre-crops), a failed selfie "gets the default face" (the player keeps the raw photo), and the director sends "dust devils" (it does not).
- `docs/COST.md` "Scale": update the next steps and numbers after C5.
- Group size approval (section 1).
- The final `README.md` must contain the 11 report sections in the handout, and the instructor needs read access if the repository stays private.

---

## 5. Services: add or skip

| Service | Verdict | Reason |
|--|--|--|
| Azure AI Content Safety | **Add** (after the demo) | Real requirement: moderating photos shown publicly (C7) |
| Azure Web PubSub | **Present, don't build yet** | The scale answer (C13) |
| Cosmos DB | **Remove** | C3 |
| Key Vault | Skip | Managed identity covers access; there is one low-value secret already stored as a container secret |
| Azure Cache for Redis | Skip | Cost and complexity with no current requirement |
| Static Web Apps, Front Door | Skip | The container already serves the pages; one region, one classroom |
| Azure SQL | Skip | Nothing relational to store |
| Azure Load Testing | Optional | The bots can generate load for free |

---

## 6. Proposed target architecture (after C3, C4, C7)

| Service | Role |
|--|--|
| Container Apps | Game server; compressed broadcast; shows results (and saves checkpoints if C9 b is chosen) |
| Container Registry | Image, built outside ACR Tasks |
| Functions (Flex) | `avatar` (crop + safety check), `director` (queue-triggered), `debrief` (results) |
| Blob Storage | Selfies (deleted at game end), faces, one results file per mission |
| Storage Queues | Game tick, director events, face ready, mission ended, poison queues |
| Event Grid | Selfie uploaded → queue |
| AI Content Safety | Image moderation (Switzerland North) |
| Log Analytics + App Insights, managed identities, budget | As today |

Flows:

1. Selfie → Blob → Event Grid → queue → `avatar` → Content Safety → Blob (face) → queue → server shows approved face.
2. Server → queue (summary) → `director` → queue (events) → server.
3. Server → queue (result) → `debrief` → Blob (results) → hall of fame.

Requirements still met: well over 3 services; 3 event-driven functions; managed store is Blob Storage; one container.

| Path (uptime on paper) | Today | Target |
|--|--|--|
| Main, warm | 99.95% | 99.95% |
| `director` | 99.68% | 99.70% |
| `debrief` | 99.79% | 99.70% |
| `avatar` | 99.43% | 99.44% without the safety check; recompute with Content Safety's published SLA |

Cost direction (estimates to redo): director idle executions disappear; Cosmos's ≈ €0.10 disappears; Content Safety is free within its tier; the registry remains the main idle cost, removed by tearing down.

---

## 7. Order of work

| When | Items | Note |
|--|--|--|
| Sat 28 Nov | C1, C2, C6 | Nothing else matters until it runs in Azure |
| Sat 28 Nov, if the deploy works | C5, the photo-address and screen-cap fixes in C10, C9(a) | Small, high value |
| Sun 29 Nov | C12, backup recording, rehearsal and question practice | Freeze risky changes |
| 1–14 Dec | C3 with C4, C7, C8, C9(b) decision, C11, C13 write-up, rest of C10, C14, report | Do not swap databases right before the demo |

---

## 8. Decisions the team needs to make

| # | Decision | Suggested |
|--|--|--|
| 1 | Remove Cosmos DB (C3)? | Yes, after the demo |
| 2 | Queue-triggered director (C4)? | Yes, in the same change |
| 3 | Where is the image built (C1)? | A laptop with Docker for now; CI later if wanted |
| 4 | Compress the broadcast before the demo (C5)? | Yes, only after a working deploy |
| 5 | Add Content Safety (C7)? | Yes, after the demo; accept photos leaving Germany |
| 6 | Hall of fame or poster (C8)? | Hall of fame (smaller) |
| 7 | Stage checkpoints (C9 b)? | Decide after the demo |
| 8 | Web PubSub (C13)? | Describe it; do not build it |

---

## 9. Unverified, check before relying on it

- Whether the cloud build is actually refused on this subscription.
- Which free monthly grants Azure for Students receives.
- The Cosmos DB serverless SLA figure used today.
- Web PubSub's current price; Content Safety's SLA, role setup and live region list.
- Queue trigger polling behaviour on Flex Consumption.
- Compression's CPU cost on the server and behaviour on older phones.
- Everything in the team's "Not verified" list in `infra/README.md`.
- The budget's currency (80 in the billing currency, probably USD).
