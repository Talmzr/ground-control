// The stages of the race, in order. To add, remove or reorder a stage, change this list:
// nothing else in the server names a stage. How a stage file is built: stages/README.md.
import launch from "./launch.js";
import flight from "./flight.js";
import landing from "./landing.js";
import base from "./base.js";

export const STAGES = [launch, flight, landing, base];
