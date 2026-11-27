// The game server's Azure wiring. Off unless STORAGE_ACCOUNT_NAME / COSMOS_ENDPOINT are set (Terraform sets
// them in the container), so a local `npm start` and the tests run exactly as without it.
// Identity: DefaultAzureCredential = the container's managed identity (AZURE_CLIENT_ID); `az login` locally.
// Messages: docs/PROTOCOL.md "Cloud messages". Every call here is best-effort: the game never waits on Azure.

const POLL_MS = 2000;
const SUMMARY_MS = 5000;

/** What the director reads: no names, no moles, just where each team is. */
export function summary(game, missionId, lastRoomAt) {
  return {
    id: "live", missionId, phase: game.phase, clock: game.clock, updatedAt: Date.now(), lastRoomAt,
    teams: game.snapshot().teams.map((t) => ({ id: t.id, stage: t.stage, progress: t.progress, hull: t.hull })),
  };
}

/** What debrief stores: the result plus each player's stats. */
export function missionEnded(game, missionId, result, faces) {
  return {
    missionId, endedAt: new Date().toISOString(), result,
    players: [...game.players.values()].map((p) => ({
      id: p.id, name: p.name, team: p.team, bot: p.bot, stats: p.stats, face: faces.has(p.id),
    })),
  };
}

export async function createCloud({ env = process.env, log = console } = {}) {
  const account = env.STORAGE_ACCOUNT_NAME;
  if (!account && !env.COSMOS_ENDPOINT) return null;
  const { DefaultAzureCredential } = await import("@azure/identity");
  const credential = new DefaultAzureCredential();
  const warn = (what) => (e) => log.warn(`cloud: ${what} failed: ${e.message}`);

  let selfies, queue;
  if (account) {
    const { BlobServiceClient } = await import("@azure/storage-blob");
    const { QueueServiceClient } = await import("@azure/storage-queue");
    selfies = new BlobServiceClient(`https://${account}.blob.core.windows.net`, credential).getContainerClient("selfies");
    const queues = new QueueServiceClient(`https://${account}.queue.core.windows.net`, credential);
    queue = (name) => queues.getQueueClient(name);
  }
  let missions;
  if (env.COSMOS_ENDPOINT) {
    const { CosmosClient } = await import("@azure/cosmos");
    missions = new CosmosClient({ endpoint: env.COSMOS_ENDPOINT, aadCredentials: credential })
      .database("groundcontrol").container("missions");
  }
  log.log(`cloud: on (${[account && "storage", missions && "cosmos"].filter(Boolean).join(", ")})`);

  /** Read a queue forever; a message is deleted once handled, dropped after 5 failed tries. */
  function consume(name, handle) {
    if (!queue) return;
    const q = queue(name);
    const loop = async () => {
      try {
        const { receivedMessageItems } = await q.receiveMessages({ numberOfMessages: 32, visibilityTimeout: 30 });
        for (const m of receivedMessageItems) {
          try {
            await handle(JSON.parse(m.messageText));
          } catch (e) {
            if (m.dequeueCount < 5) continue; // becomes visible again in 30 s and is retried
            log.warn(`cloud: dropped a ${name} message after 5 tries: ${e.message}`);
          }
          await q.deleteMessage(m.messageId, m.popReceipt).catch(warn(`delete from ${name}`));
        }
      } catch (e) {
        warn(`read ${name}`)(e);
      }
      setTimeout(loop, POLL_MS);
    };
    loop();
  }

  let lastSummary = 0;
  return {
    /** selfies/raw/<missionId>.<playerId>.jpg; Event Grid then wakes the avatar function. */
    saveSelfie: (missionId, playerId, jpeg) =>
      selfies?.getBlockBlobClient(`raw/${missionId}.${playerId}.jpg`)
        .uploadData(jpeg, { blobHTTPHeaders: { blobContentType: "image/jpeg" } }).catch(warn("selfie upload")),
    /** The face texture the avatar function wrote. */
    loadFace: (blob) => selfies.getBlockBlobClient(blob).downloadToBuffer(),
    /** Called every tick; writes the live summary at most every 5 s while a game runs, and once when it ends. */
    saveSummary(game, missionId, lastRoomAt, force = false) {
      if (!missions || (!force && (game.phase !== "running" || Date.now() - lastSummary < SUMMARY_MS))) return;
      lastSummary = Date.now();
      missions.items.upsert(summary(game, missionId, lastRoomAt)).catch(warn("summary"));
    },
    missionEnded: (payload) =>
      queue?.("mission-ended").sendMessage(JSON.stringify(payload)).catch(warn("mission-ended")),
    onDirector: (handle) => consume("director-events", handle),
    onAvatar: (handle) => consume("avatar-ready", handle),
  };
}
