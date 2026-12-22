/** The oldest API that can connect the extension: app tokens and the server identity came with 1.1.0. */
export const MIN_API_VERSION = '1.1.0';

/** Compares two semantic versions by major, minor and patch; a pre-release suffix is ignored. */
export function compareVersions(a: string, b: string): number {
  const left = parts(a);
  const right = parts(b);
  for (let i = 0; i < 3; i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference !== 0) return Math.sign(difference);
  }
  return 0;
}

export function isApiSupported(apiVersion: string): boolean {
  return compareVersions(apiVersion, MIN_API_VERSION) >= 0;
}

function parts(version: string): number[] {
  return (version.split(/[-+]/)[0] ?? '').split('.').map((part) => Number.parseInt(part, 10) || 0);
}
