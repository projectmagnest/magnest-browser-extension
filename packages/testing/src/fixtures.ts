import { toBase64Url, type Connection, type ConnectedUser, type ServerInfo } from '@magnest-ext/core';

/** The identity key of "our" server, and of a different Magnest server (base64url, 32 bytes). */
export const SERVER_KEY = toBase64Url(new Uint8Array(32).fill(1));
export const OTHER_KEY = toBase64Url(new Uint8Array(32).fill(2));

/** A home server speaking API 1.1.0, with setup finished. */
export const serverInfo = (overrides: Partial<ServerInfo> = {}): ServerInfo => ({
  apiVersion: '1.1.0',
  serverVersion: '0.2.0',
  installationType: 'home',
  setupOpen: false,
  httpsRequired: false,
  identity: { algorithm: 'ed25519', publicKey: SERVER_KEY },
  ...overrides,
});

export const user = (overrides: Partial<ConnectedUser> = {}): ConnectedUser => ({
  username: 'alex',
  displayName: 'Alex',
  ...overrides,
});

/** A connection signed in as Alex on `nas:8080`. */
export const connection = (overrides: Partial<Connection> = {}): Connection => ({
  status: 'connected',
  addresses: ['nas:8080'],
  serverKey: SERVER_KEY,
  user: user(),
  serverVersion: '0.2.0',
  localHintDismissed: false,
  token: 'mgn_token',
  ...overrides,
});
