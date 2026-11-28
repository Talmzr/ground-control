// The 13 ship tasks, in the order of docs/design/ship-tasks.md.

import { bridge, fusionCore, portThruster, starboardThruster } from "./critical.js";
import { chartRoom, hydroponics, powerBay } from "./important.js";
import { gunConsole } from "./gunnery.js";
import { cargoHold, lookout, sickBay, signalDeck, watchRoom } from "./support.js";

export { createRunner } from "./screen.js";

export const TASKS = [
  fusionCore, portThruster, starboardThruster, bridge,
  chartRoom, powerBay, hydroponics,
  gunConsole,
  sickBay, lookout, signalDeck, cargoHold, watchRoom,
];
