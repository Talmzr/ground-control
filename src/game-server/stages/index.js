// The stages of the race, in order. To add, remove or reorder a stage, change this list:
// nothing else in the server names a stage. How a stage file is built: stages/README.md.
import launch from "./launch.js";
import voyage from "./voyage.js"; // replaces flight.js (still in the folder until the voyage is proven)
import landing from "./landing.js";
import base from "./mars.js"; // the Mars base with tasks and supply chain (base.js: the old one, kept until proven)

export const STAGES = [launch, voyage, landing, base];
