// Reads the server's messages in the order they came: text frames are JSON; binary frames are the deflated state
// (server pack.js, docs/PROTOCOL.md "Compressed state"). Unpacking is asynchronous, so every message waits for the
// one before it: an older state can never land after a newer one.

/** True when this browser can unpack: then the page says `compress: true` in its hello. */
export const canUnpack = typeof DecompressionStream === "function";

async function inflate(data) {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Response(stream).text();
}

/** Calls handle(msg) for every message on this socket, in order. */
export function readMessages(ws, handle) {
  ws.binaryType = "arraybuffer";
  let queue = Promise.resolve();
  ws.onmessage = (e) => {
    queue = queue
      .then(async () => handle(JSON.parse(typeof e.data === "string" ? e.data : await inflate(e.data))))
      .catch((err) => console.error(err));
  };
}
