import { parseServerAddress } from './server-address';

/**
 * Whether an address works only in the local network (EXT-CONN-3): private and link-local IP addresses, loopback,
 * names ending in `.local` and names without a dot. Tailscale (100.64.0.0/10, `*.ts.net`) is not local.
 */
export function isLocalAddress(text: string): boolean {
  const parsed = parseServerAddress(text);
  if (!parsed.ok) return false;
  const host = parsed.value.host;
  if (host.startsWith('[')) return isLocalIpv6(host.slice(1, -1));
  const ipv4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host);
  if (ipv4) return isLocalIpv4(ipv4.slice(1).map(Number));
  return host.endsWith('.local') || !host.includes('.');
}

/** True when every address is local and the user has not dismissed the hint. */
export function showsLocalHint(addresses: readonly string[], dismissed: boolean): boolean {
  return !dismissed && addresses.length > 0 && addresses.every(isLocalAddress);
}

function isLocalIpv4([a = 0, b = 0]: number[]): boolean {
  return (
    a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254)
  );
}

function isLocalIpv6(address: string): boolean {
  const first = address.split(':')[0] ?? '';
  const group = first === '' ? 0 : Number.parseInt(first, 16);
  return address === '::1' || (group & 0xfe00) === 0xfc00 || (group & 0xffc0) === 0xfe80;
}
