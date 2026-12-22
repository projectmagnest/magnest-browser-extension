import { isSavableFormat, sniffImageFormat } from './image-format';

const bytes = (...values: (number | string)[]) =>
  Uint8Array.from(values.flatMap((v) => (typeof v === 'string' ? Array.from(v, (c) => c.charCodeAt(0)) : [v])));

describe('EXT-IMG-5: which images can be saved as they are', () => {
  it.each([
    ['jpeg', bytes(0xff, 0xd8, 0xff, 0xe0)],
    ['png', bytes(0x89, 'PNG', 0x0d, 0x0a, 0x1a, 0x0a)],
    ['gif', bytes('GIF89a')],
    ['webp', bytes('RIFF', 0, 0, 0, 0, 'WEBP')],
    ['avif', bytes(0, 0, 0, 0x1c, 'ftypavif')],
  ] as const)('recognizes %s and saves it', (format, data) => {
    expect(sniffImageFormat(data)).toBe(format);
    expect(isSavableFormat(format)).toBe(true);
  });

  it('recognizes SVG and other files, which become screenshots', () => {
    expect(sniffImageFormat(bytes('  <?xml version="1.0"?><svg xmlns="x"></svg>'))).toBe('svg');
    expect(sniffImageFormat(bytes('BM'))).toBe('other');
    expect(sniffImageFormat(bytes('<html><body>no image</body></html>'))).toBe('other');
    expect(isSavableFormat('svg')).toBe(false);
    expect(isSavableFormat('other')).toBe(false);
  });
});
