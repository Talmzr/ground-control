// Face scan: front camera behind an oval guide; snap, crop to the oval, JPEG under 300 KB.
// Without a camera it falls back to the phone's own selfie picker (<input type=file capture=user>).
const MAX = 300 * 1024; // server limit for POST /selfie
const $ = (id) => document.getElementById(id);

export function startScan(onDone) {
  const video = $("video");
  const still = $("still");
  let stream = null;
  let blob = null;

  const mode = (m) => {
    $("snap").hidden = m !== "live";
    $("retake").hidden = $("use").hidden = m !== "review";
    $("file-label").hidden = m !== "file";
    video.hidden = m !== "live";
    still.hidden = m !== "review";
  };
  const stop = () => stream?.getTracks().forEach((t) => t.stop());
  const review = (b) => {
    if (!b) return;
    blob = b;
    still.src = URL.createObjectURL(b);
    mode("review");
  };

  $("snap").onclick = async () => review(await crop(video, video.videoWidth, video.videoHeight, true));
  $("file").onchange = () => {
    const file = $("file").files[0];
    if (!file) return;
    const img = new Image();
    img.onload = async () => review(await crop(img, img.naturalWidth, img.naturalHeight, false));
    img.src = URL.createObjectURL(file);
  };
  $("retake").onclick = () => mode(stream ? "live" : "file");
  $("use").onclick = () => (stop(), onDone(blob));
  $("skip").onclick = () => (stop(), onDone(null));

  (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 720 } }, audio: false });
      video.srcObject = stream;
      await video.play();
      mode("live");
    } catch {
      stream = null;
      mode("file");
    }
  })();
}

/** Cut the part of the picture that sits under the oval (as shown, object-fit: cover) into a small JPEG. */
async function crop(src, sw, sh, mirrored) {
  if (!sw || !sh) return null;
  const box = $("cam").getBoundingClientRect();
  const oval = $("oval").getBoundingClientRect();
  const s = Math.max(box.width / sw, box.height / sh);
  const w = oval.width / s;
  const h = oval.height / s;
  let x = (oval.left - box.left - (box.width - sw * s) / 2) / s;
  const y = (oval.top - box.top - (box.height - sh * s) / 2) / s;
  if (mirrored) x = sw - x - w; // the live preview is mirrored, the camera frame is not
  const out = document.createElement("canvas");
  out.width = 240;
  out.height = Math.round((240 * h) / w);
  const g = out.getContext("2d");
  if (mirrored) g.setTransform(-1, 0, 0, 1, out.width, 0); // keep the picture as the player saw it
  g.drawImage(src, x, y, w, h, 0, 0, out.width, out.height);
  for (let q = 0.85; q > 0.2; q -= 0.15) {
    const b = await new Promise((r) => out.toBlob(r, "image/jpeg", q));
    if (b && b.size <= MAX) return b;
  }
  return null;
}
