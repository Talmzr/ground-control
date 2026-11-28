// avatar: a selfie lands in selfies/raw/ -> Event Grid puts "blob created" on queue selfie-uploaded -> this
// makes the 256 px head texture in selfies/face/ and tells the game server (queue avatar-ready).
// A thrown error = retry; after 5 tries the message moves to selfie-uploaded-poison and the player keeps the raw photo.
import { app, output } from "@azure/functions";
import { container } from "../lib/blob.js";
import { makeFace, parseUpload } from "../lib/face.js";
import { parseMessage } from "../lib/message.js";

const ready = output.storageQueue({ queueName: "avatar-ready", connection: "Avatar" });

app.storageQueue("avatar", {
  queueName: "selfie-uploaded",
  connection: "Avatar",
  extraOutputs: [ready],
  handler: async (item, context) => {
    const upload = parseUpload(parseMessage(item));
    if (!upload) return context.warn("not a selfie event, skipped");
    const selfies = container("Avatar", "selfies");
    const raw = await selfies.getBlockBlobClient(upload.raw).downloadToBuffer();
    let face;
    try {
      face = makeFace(raw);
    } catch (e) {
      return context.warn(`${upload.raw}: ${e.message}, skipped`); // retrying cannot fix a bad file
    }
    await selfies.getBlockBlobClient(upload.face).uploadData(face, { blobHTTPHeaders: { blobContentType: "image/jpeg" } });
    context.extraOutputs.set(ready, JSON.stringify({ missionId: upload.missionId, playerId: upload.playerId, face: upload.face }));
  },
});
