import { deflateSync } from 'node:zlib';

/**
 * A real PNG (8-bit RGB) of `width` × `height` with a simple pattern, so browsers decode it and screenshots of it
 * are not blank. Test pages serve it as "the image".
 */
export function png(
  width: number,
  height: number,
  colour: readonly [number, number, number] = [93, 124, 153],
  /**
   * Pseudo-random noise from this seed instead of the pattern: a photo-like file that compressing makes smaller
   * (a plain pattern is so small as PNG that the server keeps it, CORE-IMG-3). Two seeds never give the same file.
   */
  noiseSeed?: number,
): Buffer {
  const row = 1 + width * 3;
  const raw = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    raw[y * row] = 0;
    for (let x = 0; x < width; x++) {
      const light = (x + y) % 32 < 16 ? 40 : 0;
      const at = y * row + 1 + x * 3;
      raw[at] = Math.min(255, colour[0] + light);
      raw[at + 1] = Math.min(255, colour[1] + light);
      raw[at + 2] = Math.min(255, colour[2] + light);
    }
  }
  if (noiseSeed !== undefined) {
    let state = (noiseSeed % 2_147_483_647) + 1;
    for (let y = 0; y < height; y++) {
      for (let x = 1; x < row; x++) {
        state = (state * 48_271) % 2_147_483_647;
        // Smooth colours with some grain, like a photo.
        raw[y * row + x] = Math.min(255, (raw[y * row + x] ?? 0) + (state % 48));
      }
    }
    Buffer.from(String(noiseSeed), 'utf8').copy(raw, 1);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

const TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (const byte of data) c = (TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
