// avatar: a selfie lands in selfies/raw/ -> Event Grid puts "blob created" on queue selfie-uploaded -> this
// makes the 256 px head texture in selfies/face/, records it in Cosmos and tells the game server (avatar-ready).
// A thrown error = retry; after 5 tries the message moves to selfie-uploaded-poison and the player keeps the raw photo.
import { app, output } from "@azure/functions";
import { BlobServiceClient } from "@azure/storage-blob";
import { ManagedIdentityCredential } from "@azure/identity";
import { makeFace, parseUpload } from "../lib/face.js";
import { parseMessage } from "../lib/message.js";

const ready = output.storageQueue({ queueName: "avatar-ready", connection: "Avatar" });
const record = output.cosmosDB({ databaseName: "groundcontrol", containerName: "players", connection: "Avatar" });
let selfies;
const container = () =>
  (selfies ??= new BlobServiceClient(
    process.env.Avatar__blobServiceUri,
    new ManagedIdentityCredential({ clientId: process.env.Avatar__clientId }),
  ).getContainerClient("selfies"));

app.storageQueue("avatar", {
  queueName: "selfie-uploaded",
  connection: "Avatar",
  extraOutputs: [ready, record],
  handler: async (item, context) => {
    const upload = parseUpload(parseMessage(item));
    if (!upload) return context.warn("not a selfie event, skipped");
    const raw = await container().getBlockBlobClient(upload.raw).downloadToBuffer();
    let face;
    try {
      face = makeFace(raw);
    } catch (e) {
      return context.warn(`${upload.raw}: ${e.message}, skipped`); // retrying cannot fix a bad file
    }
    await container().getBlockBlobClient(upload.face).uploadData(face, { blobHTTPHeaders: { blobContentType: "image/jpeg" } });
    context.extraOutputs.set(record, {
      id: `${upload.missionId}.${upload.playerId}`, missionId: upload.missionId, playerId: upload.playerId,
      face: upload.face, faceAt: new Date().toISOString(),
    });
    context.extraOutputs.set(ready, JSON.stringify({ missionId: upload.missionId, playerId: upload.playerId, face: upload.face }));
  },
});
