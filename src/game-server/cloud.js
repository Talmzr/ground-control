// The game server's Azure wiring. Off unless STORAGE_ACCOUNT_NAME is set (Terraform sets it in the container),
// so a local `npm start` and the tests run exactly as without it.
// Identity: DefaultAzureCredential = the container's managed identity (AZURE_CLIENT_ID); `az login` locally.
// Messages: docs/PROTOCOL.md "Cloud messages". Every call here is best-effort: the game never waits on Azure.

const POLL_MS = 2000;
export const TICK_MS = 10_000; // how often the director hears about a running game
const TICK_TTL_S = 60; // an unread summary is useless after a minute: let the queue drop it
const SEND_TRIES = 3;

/** What the director reads: no names, no moles, just where each team is and, in the voyage, what could break. */
export function summary(game, missionId) {
  const rooms = Object.keys(game.cfg.voyage.tasks);
  return {
    missionId, phase: game.phase, clock: game.clock, updatedAt: Date.now(),
    teams: game.snapshot().teams.map((t) => {
      const stations = t.stage === "voyage" ? t.voyage?.stations ?? {} : null;
      const broken = stations ? rooms.filter((r) => stations[r]?.broken) : [];
      const open = stations ? rooms.filter((r) => r !== "commons" && !broken.includes(r)) : []; // never the gun console
      return { id: t.id, stage: t.stage, stageTime: Math.round(t.stageTime * 10) / 10, progress: t.progress, points: t.points, perPlayer: t.perPlayer, broken, open };
    }),
  };
}

/** What debrief stores: the result plus each player's stats. */
export function missionEnded(game, missionId, result) {
  return {
    missionId, endedAt: new Date().toISOString(), result,
    players: [...game.players.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, bot: p.bot, stats: p.stats })),
  };
}

/** Retries a failing call a few times, waiting longer each time (1 s, 2 s, ...). */
export async function retry(fn, tries = SEND_TRIES, waitMs = 1000) {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((r) => setTimeout(r, waitMs * i));
    }
  }
}

export async function createCloud({ env = process.env, log = console } = {}) {
  const account = env.STORAGE_ACCOUNT_NAME;
  if (!account) return null;
  const { DefaultAzureCredential } = await import("@azure/identity");
  const { BlobServiceClient } = await import("@azure/storage-blob");
  const { QueueServiceClient } = await import("@azure/storage-queue");
  const credential = new DefaultAzureCredential();
  const warn = (what) => (e) => log.warn(`cloud: ${what} failed: ${e.message}`);
  const selfies = new BlobServiceClient(`https://${account}.blob.core.windows.net`, credential).getContainerClient("selfies");
  const queues = new QueueServiceClient(`https://${account}.queue.core.windows.net`, credential);
  const queue = (name) => queues.getQueueClient(name);
  log.log("cloud: on (blob, queues)");

  /** Read a queue forever; a message is deleted once handled, dropped after 5 failed tries. */
  function consume(name, handle) {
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

  const lastTicks = new Map(); // missionId -> when its game was last summarised (one per lobby)
  return {
    /** selfies/raw/<missionId>.<playerId>.jpg; Event Grid then wakes the avatar function. */
    saveSelfie: (missionId, playerId, jpeg) =>
      selfies.getBlockBlobClient(`raw/${missionId}.${playerId}.jpg`)
        .uploadData(jpeg, { blobHTTPHeaders: { blobContentType: "image/jpeg" } }).catch(warn("selfie upload")),
    /** The face texture the avatar function wrote. */
    loadFace: (blob) => selfies.getBlockBlobClient(blob).downloadToBuffer(),
    /** Deletes a game's photos from Blob Storage (the 1-day lifecycle rule is only the backstop). */
    deletePhotos: (missionId, playerIds) =>
      Promise.all(playerIds.flatMap((p) => ["raw", "face"].map((dir) =>
        selfies.getBlockBlobClient(`${dir}/${missionId}.${p}.jpg`).deleteIfExists().catch(warn("photo delete"))))),
    /** Called every game tick; tells the director about a running game at most every TICK_MS. */
    tick(game, missionId) {
      if (game.phase !== "running" || Date.now() - (lastTicks.get(missionId) ?? 0) < TICK_MS) return;
      lastTicks.set(missionId, Date.now());
      for (const [id, at] of lastTicks) if (Date.now() - at > 10 * TICK_MS) lastTicks.delete(id); // finished games
      queue("game-tick").sendMessage(JSON.stringify(summary(game, missionId)), { messageTimeToLive: TICK_TTL_S })
        .catch(warn("game-tick"));
    },
    /** The result is sent once per game, so a failed send is retried before it is given up (and logged). */
    missionEnded: (payload) =>
      retry(() => queue("mission-ended").sendMessage(JSON.stringify(payload))).catch(warn("mission-ended")),
    onDirector: (handle) => consume("director-events", handle),
    onAvatar: (handle) => consume("avatar-ready", handle),
  };
}
