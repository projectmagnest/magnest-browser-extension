import { compareVersions, isApiSupported, MIN_API_VERSION } from './api-version';

describe('EXT-CONN-1: API version of the server', () => {
  it('needs API 1.1.0 or newer to connect', () => {
    expect(MIN_API_VERSION).toBe('1.1.0');
    expect(isApiSupported('1.0.0')).toBe(false);
    expect(isApiSupported('1.1.0')).toBe(true);
    expect(isApiSupported('1.10.0')).toBe(true);
    expect(isApiSupported('2.0.0')).toBe(true);
  });

  it('compares by number, not by text, and ignores pre-release suffixes', () => {
    expect(compareVersions('1.9.0', '1.10.0')).toBe(-1);
    expect(compareVersions('1.1.0-beta', '1.1.0')).toBe(0);
    expect(compareVersions('1.1', '1.1.0')).toBe(0);
    expect(compareVersions('1.2.1', '1.2.0')).toBe(1);
  });
});
