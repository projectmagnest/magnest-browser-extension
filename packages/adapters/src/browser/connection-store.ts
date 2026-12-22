import type {
  Connection,
  ConnectionStore,
  ConnectedUser,
  PendingRevocation,
  PendingSignIn,
  PendingSignInStore,
} from '@magnest-ext/core';
import type { Browser } from '@wxt-dev/browser';

const CONNECTION = 'connection';
const REVOCATIONS = 'pendingRevocations';
const PENDING_SIGN_IN = 'pendingSignIn';
/** Bumped when the stored shape changes; an unknown version is read as "not connected". */
const VERSION = 1;

/**
 * Keeps the connection (with the token) and pending revocations in `storage.local` (pass `browser.storage.local`),
 * which survives browser restarts and service worker stops. Only the background can read it: content scripts get
 * no access to `storage.local` unless the extension allows it. Storage keys: packages/adapters/docs/browser.md.
 */
export class BrowserConnectionStore implements ConnectionStore {
  constructor(private readonly area: Browser.storage.StorageArea) {}

  async load(): Promise<Connection | undefined> {
    const stored: unknown = (await this.area.get(CONNECTION))[CONNECTION];
    return isStoredConnection(stored) ? stored.connection : undefined;
  }

  async save(connection: Connection): Promise<void> {
    await this.area.set({ [CONNECTION]: { version: VERSION, connection } });
  }

  async clear(): Promise<void> {
    await this.area.remove(CONNECTION);
  }

  async loadRevocations(): Promise<readonly PendingRevocation[]> {
    const stored: unknown = (await this.area.get(REVOCATIONS))[REVOCATIONS];
    return Array.isArray(stored) ? stored.filter(isRevocation) : [];
  }

  async saveRevocations(revocations: readonly PendingRevocation[]): Promise<void> {
    await (revocations.length === 0 ? this.area.remove(REVOCATIONS) : this.area.set({ [REVOCATIONS]: revocations }));
  }
}

/** Keeps a started sign-in in `storage.session` (pass `browser.storage.session`): in memory, gone with the browser. */
export class BrowserPendingSignInStore implements PendingSignInStore {
  constructor(private readonly area: Browser.storage.StorageArea) {}

  async load(): Promise<PendingSignIn | undefined> {
    const stored: unknown = (await this.area.get(PENDING_SIGN_IN))[PENDING_SIGN_IN];
    return isPendingSignIn(stored) ? stored : undefined;
  }

  async save(pending: PendingSignIn): Promise<void> {
    await this.area.set({ [PENDING_SIGN_IN]: pending });
  }

  async clear(): Promise<void> {
    await this.area.remove(PENDING_SIGN_IN);
  }
}

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null;
const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

function isStoredConnection(value: unknown): value is { version: number; connection: Connection } {
  if (!isObject(value) || value['version'] !== VERSION || !isObject(value['connection'])) return false;
  const c = value['connection'];
  return (
    (c['status'] === 'connected' || c['status'] === 'signed-out') &&
    isStringList(c['addresses']) &&
    c['addresses'].length > 0 &&
    typeof c['serverKey'] === 'string' &&
    isUser(c['user']) &&
    typeof c['serverVersion'] === 'string' &&
    typeof c['localHintDismissed'] === 'boolean' &&
    (c['token'] === undefined || typeof c['token'] === 'string')
  );
}

function isUser(value: unknown): value is ConnectedUser {
  return isObject(value) && typeof value['username'] === 'string' && typeof value['displayName'] === 'string';
}

function isRevocation(value: unknown): value is PendingRevocation {
  return (
    isObject(value) &&
    typeof value['token'] === 'string' &&
    isStringList(value['addresses']) &&
    typeof value['serverKey'] === 'string'
  );
}

function isPendingSignIn(value: unknown): value is PendingSignIn {
  return (
    isObject(value) &&
    (value['mode'] === 'new' || value['mode'] === 'again') &&
    ['address', 'origin', 'serverVersion', 'redirectUri', 'state', 'codeVerifier'].every(
      (key) => typeof value[key] === 'string',
    ) &&
    typeof value['startedAt'] === 'number'
  );
}
