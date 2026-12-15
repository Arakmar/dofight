/** What a generated picture holds, read from its WebP file: its size and its chunks. A picture of the presentation
 * carries the image and nothing else: no colour profile (a profile once named the monitor a screenshot was taken
 * on), no EXIF, no XMP. Used by shots.spec.ts on every file it writes, and tested (tests/shotsFiles.test.ts). */

export interface WebpInfo {
  width: number;
  height: number;
  /** The RIFF chunks, in order (« VP8 », « VP8L », « VP8X », « ALPH », « ICCP », « EXIF », « XMP »…). */
  chunks: string[];
}

/** Reads a WebP file's chunks and size; throws if it is not one. */
export function webpInfo(bytes: Uint8Array): WebpInfo {
  const text = (at: number, n: number) => String.fromCharCode(...bytes.subarray(at, at + n));
  const u32 = (at: number) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24);
  const u24 = (at: number) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
  if (bytes.length < 20 || text(0, 4) !== "RIFF" || text(8, 4) !== "WEBP") throw new Error("not a WebP file");
  if (u32(4) + 8 !== bytes.length) throw new Error("WebP: RIFF size does not match the file");
  const chunks: string[] = [];
  let width = 0;
  let height = 0;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const name = text(at, 4).trimEnd();
    const size = u32(at + 4) >>> 0;
    const body = at + 8;
    chunks.push(name);
    if (name === "VP8X") {
      width = u24(body + 4) + 1;
      height = u24(body + 7) + 1;
    } else if (name === "VP8" && !width) {
      width = (bytes[body + 6] | (bytes[body + 7] << 8)) & 0x3fff;
      height = (bytes[body + 8] | (bytes[body + 9] << 8)) & 0x3fff;
    } else if (name === "VP8L" && !width) {
      const b = u32(body + 1) >>> 0;
      width = (b & 0x3fff) + 1;
      height = ((b >>> 14) & 0x3fff) + 1;
    }
    at = body + size + (size & 1);
  }
  return { width, height, chunks };
}

/** The chunks a generated picture may hold: the image itself (lossy, lossless, its alpha, the extended header). */
const IMAGE_CHUNKS = new Set(["VP8", "VP8L", "VP8X", "ALPH"]);

/** What in a picture is not the image (a profile, EXIF, XMP, anything else): empty when it holds only the image. */
export function extraChunks(info: WebpInfo): string[] {
  return info.chunks.filter((c) => !IMAGE_CHUNKS.has(c));
}

/** The VP8X header's flags for a profile, EXIF and XMP (the WebP container's spec). */
const META_FLAGS = 0x20 | 0x08 | 0x04;

/** The picture with only its image: every chunk that is not (a browser's screenshot carries the screen's colour
 * profile) taken out, and the header's flags for them cleared. */
export function stripMetadata(bytes: Uint8Array): Uint8Array {
  const info = webpInfo(bytes);
  const parts: Uint8Array[] = [];
  let at = 12;
  for (const name of info.chunks) {
    const size = (bytes[at + 4] | (bytes[at + 5] << 8) | (bytes[at + 6] << 16) | (bytes[at + 7] << 24)) >>> 0;
    const end = at + 8 + size + (size & 1);
    if (IMAGE_CHUNKS.has(name)) {
      const chunk = bytes.slice(at, end);
      if (name === "VP8X") chunk[8] &= ~META_FLAGS;
      parts.push(chunk);
    }
    at = end;
  }
  const length = 12 + parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(length);
  out.set(bytes.subarray(0, 12));
  new DataView(out.buffer).setUint32(4, length - 8, true);
  let to = 12;
  for (const p of parts) {
    out.set(p, to);
    to += p.length;
  }
  return out;
}
