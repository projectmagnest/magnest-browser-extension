import { checkLimits } from './image-limits';

const limits = { maxFileSize: 35_000_000, maxPixels: 100_000_000 };

describe('EXT-IMG-7: limits', () => {
  it('accepts an image within the limits, also exactly at them', () => {
    expect(checkLimits({ bytes: 35_000_000, width: 10_000, height: 10_000 }, limits)).toBeUndefined();
  });

  it('names a file that is too large', () => {
    expect(checkLimits({ bytes: 74_000_000, width: 10, height: 10 }, limits)).toEqual({
      kind: 'file-too-large',
      size: 74_000_000,
      max: 35_000_000,
    });
  });

  it('names an image with too many pixels', () => {
    expect(checkLimits({ bytes: 1000, width: 12_000, height: 10_000 }, limits)).toEqual({
      kind: 'too-many-pixels',
      pixels: 120_000_000,
      max: 100_000_000,
    });
  });
});
