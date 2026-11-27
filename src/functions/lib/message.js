// Queue messages arrive as plain JSON (host.json messageEncoding "none"), but Event Grid and older senders
// may Base64-encode them, and the Node worker may have parsed them already. Accept all three.
export function parseMessage(item) {
  if (item && typeof item === "object") return item;
  const text = String(item ?? "").trim();
  try {
    return JSON.parse(text);
  } catch {
    return JSON.parse(Buffer.from(text, "base64").toString("utf8")); // throws if it is neither
  }
}
