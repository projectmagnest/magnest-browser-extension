import { err, ok, type Result } from '../../shared';

/** EXT-CONN-2: the addresses of the one server, in the order the extension tries them. */
export function addAddress(addresses: readonly string[], address: string): Result<readonly string[], 'duplicate'> {
  return addresses.includes(address) ? err('duplicate') : ok([...addresses, address]);
}

export function removeAddress(
  addresses: readonly string[],
  address: string,
): Result<readonly string[], 'last-address' | 'unknown-address'> {
  if (!addresses.includes(address)) return err('unknown-address');
  if (addresses.length === 1) return err('last-address');
  return ok(addresses.filter((item) => item !== address));
}

export function moveAddress(
  addresses: readonly string[],
  address: string,
  direction: 'up' | 'down',
): Result<readonly string[], 'unknown-address'> {
  const index = addresses.indexOf(address);
  if (index < 0) return err('unknown-address');
  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= addresses.length) return ok(addresses);
  const moved = [...addresses];
  moved[index] = addresses[target] ?? address;
  moved[target] = address;
  return ok(moved);
}
