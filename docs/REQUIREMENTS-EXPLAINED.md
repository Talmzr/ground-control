# Cloud project: the requirements read as opportunities (27 Nov 2026)

Source: `Cloud project - brief (course repo, 23 Nov).md`. Service availability on Azure for Students not checked one by one.

| # | Requirement | What it really means | What it lets you do |
|--|--|--|--|
| 1 | 3+ Azure services doing real work | Several cloud parts working together | Mix anything: compute, databases, AI vision/speech, maps, real-time push, IoT. 3 is the minimum, there is no maximum |
| 2 | Container from your own Dockerfile, in your own ACR | Package any program as an image, store it in your registry | Run ANY language/program: a 3D globe site, a game server, a live websocket server, your own AI model (e.g. an object-detection model) instead of only calling Microsoft's AI |
| 3 | Event-driven Azure Function (not a person waiting on HTTP) | Code that wakes up by itself when something happens | The system reacts to the world: a timer (poll space data every minute), a file upload, a queue message, a device sending data, a database change. Functions can chain into a pipeline |
| 4 | State in a managed store | Data lives in a cloud database or storage, not in the app | Cosmos DB (JSON, change feed that can trigger more functions), SQL, Blob (images/video/telemetry files), tables, time series |
| 5 | Infrastructure from code, deployable by someone else | One script builds the whole system | Build and destroy everything with one command. Live in the demo: delete it, rebuild it in minutes. Costs nothing while it's down |
| 6 | No secrets in the repo | Managed identity / Key Vault | Services trust each other with no passwords anywhere: a strong Q&A point |
| 7 | One student subscription, in the credit | About $100 credit per account | Pick scale-to-zero services (Functions, Container Apps) so it costs ~nothing when idle |

## Opportunities in the grading itself
- Graded on reasoning, not on size: why each service, the AWS equivalent, cost estimate vs. what you actually spent, SLA, failure handling, what breaks first under load, with a number. A load test gives that number from real data.
- You may keep improving after the 30 Nov demo; the repo is graded as of 14 Dec. So Monday = core path working, then two more weeks to grow it.
- "Cloud-native" is rewarded: things one laptop can't do (scale out, react to events, many users at once, global data).

## Room to expand (yes, the brief puts no upper limit)
Layers you could add on top of the core:
1. Real-time push to browsers (SignalR / Web PubSub): screens update live without refresh.
2. IoT Hub with devices: simulated satellites/drones, or real phones sending sensor data.
3. Your own AI model in a container (vision, anomaly detection) next to or instead of Azure AI.
4. Multi-step event pipeline: ingest → queue → process → AI → store → alert.
5. Maps / 3D globe front end (Azure Maps or CesiumJS in the container).
6. Scaling story: load test until something saturates, then autoscale it.
7. Monitoring dashboard (Application Insights), CI/CD with GitHub Actions, Key Vault.

## Limits on the expansion
- The brief says ~20 h of group work and "a small system that works beats a large one that half-works".
- Only 2 of you, AI banned during the questions, and both must answer about any part: every extra part is one more thing to explain.
- The demo is in 3 days: only the core path has to work Monday.
