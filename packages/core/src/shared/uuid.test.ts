import { uuidFromBytes } from './uuid';

describe('uuidFromBytes', () => {
  it('formats 16 bytes as a version 4 UUID', () => {
    expect(uuidFromBytes(new Uint8Array(16).fill(0xff))).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
    expect(uuidFromBytes(new Uint8Array(16))).toBe('00000000-0000-4000-8000-000000000000');
  });

  it('refuses another length', () => {
    expect(() => uuidFromBytes(new Uint8Array(8))).toThrow('16 bytes');
  });
});
