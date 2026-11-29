// The astronaut's colours. Plain data with no DOM, so the game server can import it too.

import { C } from "../../ship/art/pixels.js";

/** Suit colours: [base, light, shade]. None is a team colour, so a suit never reads as a team. */
export const SUITS = {
  pink: { tones: ["#e56fa6", "#ffa8cd", "#a33f72"] },
  purple: { tones: ["#8a62c2", "#b794e8", "#59398a"] },
  lilac: { tones: ["#bfaee6", "#e2d7fb", "#8777b3"] },
  orange: { tones: ["#ee8a34", "#ffbb78", "#a8531a"] },
  yellow: { tones: ["#ecc63f", "#ffe78c", "#a8841a"] },
  teal: { tones: ["#3fb0a6", "#8be0d3", "#23716c"] },
  peach: { tones: ["#f2ac8e", "#ffd2bd", "#b47258"] },
  sand: { tones: ["#d3b983", "#efdcae", "#98814f"] },
  brown: { tones: ["#8f5f42", "#bb8a68", "#5b3a27"] },
  white: { tones: C.white, trim: C.door },
  grey: { tones: C.steel },
  black: { tones: ["#464853", "#6c6f7d", "#2a2b33"] },
};

export const SUIT_NAMES = Object.keys(SUITS);

/** The antenna carries the team, in the game's own team colours. No team yet: unlit metal. */
export const antennaTones = (team) => (["red", "blue", "green"].includes(team) ? C[team] : ["#9aa0aa", "#c4c9d2", "#666b75"]);
