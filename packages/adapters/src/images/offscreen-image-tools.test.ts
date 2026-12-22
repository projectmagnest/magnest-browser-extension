import { toBase64 } from './offscreen-image-tools';

describe('EXT-IMG-1: preview data URL', () => {
  it('encodes bytes as standard base64, also beyond one chunk', () => {
    expect(toBase64(Uint8Array.from([0xfb, 0xff, 0x00]))).toBe('+/8A');
    const large = new Uint8Array(0x8000 * 2 + 3).fill(65);
    expect(atob(toBase64(large))).toHaveLength(large.length);
  });
});
