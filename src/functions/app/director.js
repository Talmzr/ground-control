// director: every 10 s, read the live summary (Cosmos missions/"live", written by the game server) and put
// the next event on queue director-events. A missed or failed tick is simply no event that tick.
import { app, input, output } from "@azure/functions";
import { decide } from "../lib/director.js";

const live = input.cosmosDB({ databaseName: "groundcontrol", containerName: "missions", id: "live", partitionKey: "live", connection: "Director" });
const events = output.storageQueue({ queueName: "director-events", connection: "Director" });

app.timer("director", {
  schedule: "*/10 * * * * *",
  extraInputs: [live],
  extraOutputs: [events],
  handler: async (_timer, context) => {
    const event = decide(context.extraInputs.get(live));
    if (event) context.extraOutputs.set(events, JSON.stringify(event));
  },
});
