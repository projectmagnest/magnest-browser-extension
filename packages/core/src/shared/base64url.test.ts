import { asciiBytes, fromBase64Url, toBase64Url } from './base64url';

describe('EXT-CONN-4: base64url', () => {
  it.each([
    ['', ''],
    ['f', 'Zg'],
    ['fo', 'Zm8'],
    ['foo', 'Zm9v'],
    ['foob', 'Zm9vYg'],
    ['fooba', 'Zm9vYmE'],
    ['foobar', 'Zm9vYmFy'],
  ])('encodes %j as %s (RFC 4648 vectors, no padding)', (text, encoded) => {
    expect(toBase64Url(asciiBytes(text))).toBe(encoded);
    expect(fromBase64Url(encoded)).toEqual(asciiBytes(text));
  });

  it('uses the URL alphabet and accepts padding', () => {
    expect(toBase64Url(Uint8Array.from([0xfb, 0xff]))).toBe('-_8');
    expect(fromBase64Url('-_8=')).toEqual(Uint8Array.from([0xfb, 0xff]));
  });

  it('refuses text that is not base64url', () => {
    expect(fromBase64Url('a+b/')).toBeUndefined();
    expect(fromBase64Url('abcde')).toBeUndefined();
  });

  it('refuses non-ASCII text', () => {
    expect(() => asciiBytes('é')).toThrow('Not ASCII');
  });
});
