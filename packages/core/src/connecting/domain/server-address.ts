import { err, ok, type Result } from '../../shared';

/**
 * An address of a Magnest server as the user typed it (EXT-CONN-1): a name or an IP address, with or without a
 * port, with or without `http://` / `https://`. Rules: packages/core/docs/connecting.md#server-address.
 */
export interface ServerAddress {
  /** Normalized text, as it is stored and shown again: lower-case host, scheme only if the user gave one. */
  readonly text: string;
  /** Host name or IP address; IPv6 in brackets, as in a URL. */
  readonly host: string;
  /** Explicit port, or `undefined` for the scheme's default. */
  readonly port: number | undefined;
  /** The scheme the user typed, or `undefined` when the extension should try HTTPS first, then HTTP. */
  readonly scheme: 'https' | 'http' | undefined;
}

export type AddressError = 'empty' | 'unsupported-scheme' | 'invalid';

const SCHEME = /^([a-z][a-z0-9+.-]*):\/\//i;

export function parseServerAddress(input: string): Result<ServerAddress, AddressError> {
  const trimmed = input.trim().replace(/\/+$/, '');
  if (trimmed === '') return err('empty');

  const schemeMatch = SCHEME.exec(trimmed);
  const typedScheme = schemeMatch?.[1]?.toLowerCase();
  if (typedScheme !== undefined && typedScheme !== 'http' && typedScheme !== 'https') return err('unsupported-scheme');

  let url: URL;
  try {
    url = new URL(typedScheme ? trimmed : `https://${trimmed}`);
  } catch {
    return err('invalid');
  }
  // Only an address: no path, query, fragment or credentials.
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash || url.hostname === '') {
    return err('invalid');
  }
  if (/\s/.test(trimmed)) return err('invalid');

  const scheme = typedScheme;
  // URL drops the port when it is the default for the parsed scheme; without a typed scheme we parsed with https,
  // so ":443" disappears there. Keep the port the user typed in that case.
  const typedPort = /:(\d+)$/.exec(trimmed)?.[1];
  const port = url.port !== '' ? Number(url.port) : typedPort !== undefined ? Number(typedPort) : undefined;
  const hostAndPort = port === undefined ? url.hostname : `${url.hostname}:${String(port)}`;
  return ok({
    text: scheme ? `${scheme}://${hostAndPort}` : hostAndPort,
    host: url.hostname,
    port,
    scheme,
  });
}

/**
 * The origins to try for an address, in order: the typed scheme only, or HTTPS first and then HTTP (EXT-CONN-1).
 */
export function candidateOrigins(address: ServerAddress): readonly string[] {
  const suffix = address.port === undefined ? '' : `:${String(address.port)}`;
  const schemes = address.scheme ? [address.scheme] : (['https', 'http'] as const);
  return schemes.map((scheme) => `${scheme}://${address.host}${suffix}`);
}

/**
 * The origins the browser is asked for before the extension talks to an address: the host over HTTP and HTTPS (the
 * extension tries both, and suggests HTTPS for a public server), every port, because browsers ignore ports in host
 * permissions. One pattern per scheme: Chrome grants only patterns that a manifest pattern contains, and
 * `*://host/*` is not contained by `http://*\/*` or `https://*\/*` alone (it refuses it without a prompt).
 */
export function hostPermissionOrigins(address: ServerAddress): readonly string[] {
  return [`http://${address.host}/*`, `https://${address.host}/*`];
}
