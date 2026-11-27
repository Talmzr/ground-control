// Selfie -> head texture: a centred square, scaled to SIZE px, as JPEG. Pure JS (jpeg-js), no native code,
// so the deployment zip built on any laptop runs on the Linux Functions host.
import jpeg from "jpeg-js";

export const SIZE = 256;
export const MAX_BYTES = 300 * 1024; // the game server already refuses bigger uploads

export const isJpeg = (buf) => buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;

/** Returns the face JPEG, or throws Error("not a JPEG") for input that can never become one. */
export function makeFace(buf, size = SIZE) {
  if (!isJpeg(buf) || buf.length > MAX_BYTES) throw new Error("not a JPEG");
  let img;
  try {
    // Limits stop a small file that claims a huge resolution from eating the 512 MB instance.
    img = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 24, maxMemoryUsageInMB: 200 });
  } catch {
    throw new Error("not a JPEG");
  }
  const side = Math.min(img.width, img.height);
  const x0 = (img.width - side) / 2;
  const y0 = (img.height - side) / 2;
  const out = Buffer.alloc(size * size * 4);
  // Box filter: average the source pixels under each output pixel (good for downscaling; also works for upscaling).
  const step = side / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sx0 = Math.floor(x0 + x * step), sx1 = Math.max(sx0 + 1, Math.floor(x0 + (x + 1) * step));
      const sy0 = Math.floor(y0 + y * step), sy1 = Math.max(sy0 + 1, Math.floor(y0 + (y + 1) * step));
      let r = 0, g = 0, b = 0, n = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          const i = (sy * img.width + sx) * 4;
          r += img.data[i];
          g += img.data[i + 1];
          b += img.data[i + 2];
          n++;
        }
      }
      const o = (y * size + x) * 4;
      out[o] = r / n;
      out[o + 1] = g / n;
      out[o + 2] = b / n;
      out[o + 3] = 255;
    }
  }
  return jpeg.encode({ data: out, width: size, height: size }, 85).data;
}

/** "Blob created" event (Event Grid schema) -> which player's selfie it is, or null if it is not ours. */
export function parseUpload(event) {
  const url = event?.data?.url ?? "";
  const m = url.match(/\/selfies\/raw\/([0-9a-f-]{8,40})\.(p\d{1,4})\.jpg$/);
  return m ? { missionId: m[1], playerId: m[2], raw: `raw/${m[1]}.${m[2]}.jpg`, face: `face/${m[1]}.${m[2]}.jpg` } : null;
}
