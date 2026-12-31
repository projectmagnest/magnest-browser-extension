import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { MAGNEST_MARK_PATH, MAGNEST_MARK_VIEWBOX } from '@magnest-ext/ui';

// Browser icons: docs/manifest-and-permissions.md#icons. The PNGs come from assets/icon.svg through
// tooling/scripts/make-icons.sh; this test checks the source and the files that ship.
const assets = new URL('../../assets/', import.meta.url);
const icons = new URL('../../public/icon/', import.meta.url);
const SIZES = [16, 32, 48, 128] as const;
const VIOLET: Rgba = [0x52, 0x34, 0xc4, 255];

type Rgba = [number, number, number, number];

interface Png {
  width: number;
  height: number;
  pixel(x: number, y: number): Rgba;
}

/** Decodes the 8-bit RGBA, non-interlaced PNGs rsvg-convert writes (enough for this test, no library). */
function readPng(bytes: Buffer): Png {
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  const [bitDepth, colorType, , , interlace] = bytes.subarray(24, 29);
  if (bitDepth !== 8 || colorType !== 6 || interlace !== 0) throw new Error('expected an 8-bit RGBA PNG');
  const chunks: Buffer[] = [];
  for (let at = 8; at < bytes.length;) {
    const length = bytes.readUInt32BE(at);
    if (bytes.toString('ascii', at + 4, at + 8) === 'IDAT') chunks.push(bytes.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(chunks));
  const stride = width * 4;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const value = raw[y * (stride + 1) + 1 + i] ?? 0;
      const left = i >= 4 ? (out[y * stride + i - 4] ?? 0) : 0;
      const up = y > 0 ? (out[(y - 1) * stride + i] ?? 0) : 0;
      const upLeft = y > 0 && i >= 4 ? (out[(y - 1) * stride + i - 4] ?? 0) : 0;
      const paeth = () => {
        const p = left + up - upLeft;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - upLeft)];
        return a <= b && a <= c ? left : b <= c ? up : upLeft;
      };
      const predictor = [0, left, up, (left + up) >> 1, paeth()][filter ?? 0] ?? 0;
      out[y * stride + i] = (value + predictor) & 0xff;
    }
  }
  return {
    width,
    height,
    pixel: (x, y) => [...out.subarray(y * stride + x * 4, y * stride + x * 4 + 4)] as Rgba,
  };
}

describe('EXT-QUEUE-1, EXT-IMG-1: the browser icon is the Magnest mark', () => {
  const source = readFileSync(new URL('icon.svg', assets), 'utf8');

  it('takes the mark from the PRD unchanged, the same path as the page logo, in violet', () => {
    expect(source).toContain(`viewBox="${MAGNEST_MARK_VIEWBOX}"`);
    expect(source).toContain(`<path fill="#5234C4" d="${MAGNEST_MARK_PATH}"/>`);
  });

  it('fills the bird white only inside the mark: the white layer is clipped to the outline from the same path', () => {
    const outline = MAGNEST_MARK_PATH.slice(0, MAGNEST_MARK_PATH.indexOf('Z') + 1);

    expect(source).toContain(`<clipPath id="outline">\n      <path d="${outline}"/>`);
    expect(source).toContain('<g clip-path="url(#outline)">');
    expect(source).not.toMatch(/<rect(?![^>]*fill="#FFFFFF")/);
  });

  it('no longer holds the temporary "M" mark', () => {
    expect(source).not.toContain('M8 19V9l6 6 6-6v10');
    expect(source).not.toContain('#2BC4D4');
  });

  it.each(SIZES)('ships a %i px PNG: transparent corners, violet hexagon, white bird', (size) => {
    const png = readPng(readFileSync(new URL(`${size}.png`, icons)));
    const at = (x: number, y: number) => png.pixel(Math.floor(x * size), Math.floor(y * size));

    expect([png.width, png.height]).toEqual([size, size]);
    for (const [x, y] of [
      [0, 0],
      [size - 1, 0],
      [0, size - 1],
      [size - 1, size - 1],
    ] as const) {
      // No tile: at 16 px the tail's tip just reaches the lower left corner pixel (alpha 6 of 255).
      expect(png.pixel(x, y)[3]).toBeLessThan(16);
    }
    // Right part of the hexagon (solid violet) and the bird's body (white): measured on the PRD's 290 × 290 box.
    expect(at(0.85, 0.5)).toEqual(VIOLET);
    if (size >= 32) expect(at(0.6, 0.38)).toEqual([255, 255, 255, 255]);
  });
});
