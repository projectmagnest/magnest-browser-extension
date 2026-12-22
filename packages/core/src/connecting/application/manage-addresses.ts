import { addAddress, moveAddress, removeAddress } from '../domain/address-list';
import { toConnectionState, type Connection, type ConnectionState } from '../domain/connection';
import { parseServerAddress, type AddressError } from '../domain/server-address';
import type { ConnectionStore } from '../ports/connection-store';
import type { ResolveServer } from './resolve-server';

export type AddressChange =
  | { readonly kind: 'changed'; readonly state: ConnectionState }
  | {
      readonly kind: 'refused';
      readonly reason: AddressError | 'duplicate' | 'other-server' | 'not-magnest' | 'last-address' | 'not-connected';
    };

/**
 * EXT-CONN-2, 4: adds an address of the same server, without signing in again. The pinned server must prove itself
 * there; a different Magnest server or something else is refused. An address that does not answer now is added
 * (e.g. the home address while away) and is proven when it is first used. Host permission is asked before, by the page.
 */
export class AddAddress {
  constructor(
    private readonly store: ConnectionStore,
    private readonly resolver: ResolveServer,
  ) {}

  async run(input: string): Promise<AddressChange> {
    const connection = await this.store.load();
    if (!connection) return { kind: 'refused', reason: 'not-connected' };
    const parsed = parseServerAddress(input);
    if (!parsed.ok) return { kind: 'refused', reason: parsed.error };
    const added = addAddress(connection.addresses, parsed.value.text);
    if (!added.ok) return { kind: 'refused', reason: added.error };
    const result = await this.resolver.check(parsed.value.text, connection.serverKey);
    if (result.status === 'other-server' || result.status === 'not-magnest') {
      return { kind: 'refused', reason: result.status };
    }
    // The check takes seconds: apply the change to what is stored now, so changes made meanwhile are kept.
    const current = await this.store.load();
    if (current?.serverKey !== connection.serverKey) return { kind: 'refused', reason: 'not-connected' };
    const addedNow = addAddress(current.addresses, parsed.value.text);
    if (!addedNow.ok) return { kind: 'refused', reason: addedNow.error };
    return save(this.store, { ...current, addresses: addedNow.value });
  }
}

/** EXT-CONN-2: removes an address; the last one cannot be removed. */
export class RemoveAddress {
  constructor(private readonly store: ConnectionStore) {}

  async run(address: string): Promise<AddressChange> {
    const connection = await this.store.load();
    if (!connection) return { kind: 'refused', reason: 'not-connected' };
    const removed = removeAddress(connection.addresses, address);
    if (!removed.ok) return { kind: 'refused', reason: removed.error === 'last-address' ? 'last-address' : 'invalid' };
    return save(this.store, { ...connection, addresses: removed.value });
  }
}

/** EXT-CONN-2: puts an address one place earlier or later in the order the extension tries them. */
export class MoveAddress {
  constructor(private readonly store: ConnectionStore) {}

  async run(address: string, direction: 'up' | 'down'): Promise<AddressChange> {
    const connection = await this.store.load();
    if (!connection) return { kind: 'refused', reason: 'not-connected' };
    const moved = moveAddress(connection.addresses, address, direction);
    if (!moved.ok) return { kind: 'refused', reason: 'invalid' };
    return save(this.store, { ...connection, addresses: moved.value });
  }
}

/** EXT-CONN-3: the local-address hint stays away once dismissed. */
export class DismissLocalHint {
  constructor(private readonly store: ConnectionStore) {}

  async run(): Promise<ConnectionState> {
    const connection = await this.store.load();
    if (!connection) return toConnectionState(undefined);
    const updated = { ...connection, localHintDismissed: true };
    await this.store.save(updated);
    return toConnectionState(updated);
  }
}

async function save(store: ConnectionStore, connection: Connection): Promise<AddressChange> {
  await store.save(connection);
  return { kind: 'changed', state: toConnectionState(connection) };
}
