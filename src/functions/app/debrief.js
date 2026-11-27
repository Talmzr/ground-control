// debrief: the game server posts the result on queue mission-ended; this writes the mission and every
// player's stats to Cosmos (hall of fame). Upserts with ids from missionId, so a replay changes nothing.
// A thrown error = retry; after 5 tries the message waits in mission-ended-poison (README: re-run by hand).
import { app, output } from "@azure/functions";
import { buildRecords } from "../lib/debrief.js";
import { parseMessage } from "../lib/message.js";

const missions = output.cosmosDB({ databaseName: "groundcontrol", containerName: "missions", connection: "Debrief" });
const players = output.cosmosDB({ databaseName: "groundcontrol", containerName: "players", connection: "Debrief" });

app.storageQueue("debrief", {
  queueName: "mission-ended",
  connection: "Debrief",
  extraOutputs: [missions, players],
  handler: async (item, context) => {
    const records = buildRecords(parseMessage(item));
    context.extraOutputs.set(missions, records.mission);
    context.extraOutputs.set(players, records.players);
    context.log(`mission ${records.mission.id}: ${records.players.length} players saved`);
  },
});
