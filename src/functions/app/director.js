// director: while a game runs, the game server puts a summary on queue game-tick about every 10 s. This reads it
// and puts the next event on queue director-events. No game = no messages = no runs (nothing bills while idle).
// A failed or late tick is simply no event that tick: decide() ignores summaries older than 30 s.
import { app, output } from "@azure/functions";
import { decide } from "../lib/director.js";
import { parseMessage } from "../lib/message.js";

const events = output.storageQueue({ queueName: "director-events", connection: "Director" });

app.storageQueue("director", {
  queueName: "game-tick",
  connection: "Director",
  extraOutputs: [events],
  handler: async (item, context) => {
    const event = decide(parseMessage(item));
    if (event) context.extraOutputs.set(events, JSON.stringify(event));
  },
});
