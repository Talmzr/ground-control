// debrief: the game server posts the result on queue mission-ended; this writes one results file per mission,
// results/<missionId>.json in Blob Storage. The name comes from missionId, so a replay overwrites, never duplicates.
// A thrown error = retry; after 5 tries the message waits in mission-ended-poison (infra/README: re-run by hand).
import { app } from "@azure/functions";
import { container } from "../lib/blob.js";
import { buildResult } from "../lib/debrief.js";
import { parseMessage } from "../lib/message.js";

app.storageQueue("debrief", {
  queueName: "mission-ended",
  connection: "Debrief",
  handler: async (item, context) => {
    const result = buildResult(parseMessage(item));
    const body = Buffer.from(JSON.stringify(result));
    await container("Debrief", "results").getBlockBlobClient(`${result.id}.json`)
      .uploadData(body, { blobHTTPHeaders: { blobContentType: "application/json" } });
    context.log(`mission ${result.id}: ${result.players.length} players saved`);
  },
});
