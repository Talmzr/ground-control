// The state message, made small once per tick and sent the same to every page that asked for it (docs/PROTOCOL.md,
// "Compressed state"). Two steps: numbers rounded to 3 decimals (positions came out like 1030.6957159892277; nothing
// on a page needs more than a thousandth of a pixel, a second or a 0..1 bar), then deflate-raw, which browsers unpack
// with DecompressionStream("deflate-raw").
import { deflateRawSync } from "node:zlib";

const round = (_, v) => (typeof v === "number" && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v);

/** The state as JSON text, numbers rounded. Pages that did not ask for compression get this. */
export const stateText = (msg) => JSON.stringify(msg, round);

/** The same text, deflated: one binary WebSocket frame for every page that asked for compression. */
export const pack = (text) => deflateRawSync(text, { level: 6 });
