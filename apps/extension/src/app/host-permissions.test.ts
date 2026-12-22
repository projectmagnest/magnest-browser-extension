import { hostPermissionOrigins, parseServerAddress } from '@magnest-ext/core';
import { OPTIONAL_HOST_PERMISSIONS } from './host-permissions';

/**
 * Chrome's rule for `permissions.request`: every requested origin must be contained by one optional pattern of the
 * manifest, or the request fails at once ("Only permissions specified in the manifest may be requested") without a
 * prompt. E2E builds are granted localhost up front, so only this test guards it.
 */
function containedByOnePattern(origin: string): boolean {
  const requested = /^(\*|https?):\/\/([^/]+)\/(.*)$/.exec(origin);
  if (!requested) return false;
  const [, scheme, host, path] = requested;
  return OPTIONAL_HOST_PERMISSIONS.some((pattern) => {
    const [, patternScheme, patternHost, patternPath] = /^(\*|https?):\/\/([^/]+)\/(.*)$/.exec(pattern) ?? [];
    const schemeOk = patternScheme === '*' ? scheme !== undefined : scheme === patternScheme;
    const hostOk = patternHost === '*' || patternHost === host;
    const pathOk = patternPath === '*' || patternPath === path;
    return schemeOk && hostOk && pathOk;
  });
}

describe('EXT-CONN-1, 2: the host permission asked for an address', () => {
  it.each(['192.168.1.20:8080', 'nas.local', 'https://photos.example.org', 'http://nas:8080', '[::1]:8080'])(
    'is allowed by the manifest for %s',
    (input) => {
      const address = parseServerAddress(input);
      if (!address.ok) throw new Error(`not an address: ${input}`);

      for (const origin of hostPermissionOrigins(address.value)) expect(containedByOnePattern(origin)).toBe(true);
    },
  );

  it('would catch a pattern that the manifest does not contain', () => {
    expect(containedByOnePattern('*://localhost/*')).toBe(false);
  });
});
