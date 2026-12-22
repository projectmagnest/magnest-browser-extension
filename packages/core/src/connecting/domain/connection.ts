import { showsLocalHint } from './local-address';

export interface ConnectedUser {
  readonly username: string;
  readonly displayName: string;
}

/**
 * The stored connection to the one server (EXT-CONN-1, 2, 5). `addresses` are normalized address texts in the
 * user's order. `serverKey` is the identity key pinned when signing in (EXT-CONN-4). `token` exists only while
 * signed in; it never leaves the background.
 */
export interface Connection {
  readonly status: 'connected' | 'signed-out';
  readonly addresses: readonly string[];
  readonly serverKey: string;
  readonly user: ConnectedUser;
  readonly serverVersion: string;
  readonly localHintDismissed: boolean;
  readonly token?: string;
}

/** A token that still has to be ended on the server, because it could not be reached when signing out. */
export interface PendingRevocation {
  readonly token: string;
  readonly addresses: readonly string[];
  readonly serverKey: string;
}

/** What UI code sees of a connection, signed in or not: never the token. */
export interface ConnectionDetails {
  readonly addresses: readonly string[];
  readonly user: ConnectedUser;
  readonly serverVersion: string;
  /** EXT-CONN-3: every address works only in the local network, and the hint was not dismissed. */
  readonly localHint: boolean;
}

export type ConnectionState =
  | { readonly kind: 'not-connected' }
  | (ConnectionDetails & { readonly kind: 'connected' })
  | (ConnectionDetails & { readonly kind: 'signed-out' });

export function toConnectionState(connection: Connection | undefined): ConnectionState {
  if (!connection) return { kind: 'not-connected' };
  const details: ConnectionDetails = {
    addresses: connection.addresses,
    user: connection.user,
    serverVersion: connection.serverVersion,
    localHint: showsLocalHint(connection.addresses, connection.localHintDismissed),
  };
  return connection.status === 'connected' ? { kind: 'connected', ...details } : { kind: 'signed-out', ...details };
}

/**
 * What the extension found at one address (EXT-CONN-2, 4): `in-use` is the first address in order whose server
 * proved the pinned identity; `answers` proved it too but comes later in the list.
 */
export type AddressStatus = 'in-use' | 'answers' | 'no-answer' | 'other-server' | 'not-magnest';

export interface AddressCheck {
  readonly address: string;
  readonly status: AddressStatus;
  readonly local: boolean;
}
