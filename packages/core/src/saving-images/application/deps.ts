import type { Connection, ConnectionStore, Crypto, ResolveServer } from '../../connecting';
import { uuidFromBytes } from '../../shared';
import type {
  CollectionsApi,
  ImageLimitsReader,
  ImageUploader,
  SaveOptionsReader,
  SectionsApi,
} from '../ports/server-api';
import type { PendingSaveStore, SavePreferencesStore } from '../ports/stores';
import type { ImageTools } from '../ports/image-tools';

/** Everything the saving use cases need; created once by the background. */
export interface SavingDeps {
  readonly connections: ConnectionStore;
  readonly resolver: ResolveServer;
  readonly collections: CollectionsApi;
  readonly limits: ImageLimitsReader;
  readonly saveOptions: SaveOptionsReader;
  readonly sections: SectionsApi;
  readonly uploader: ImageUploader;
  readonly pending: PendingSaveStore;
  readonly preferences: SavePreferencesStore;
  readonly images: ImageTools;
  readonly crypto: Pick<Crypto, 'randomBytes'>;
  readonly now: () => number;
}

export type SignedIn = Connection & { readonly token: string };

export function signedIn(connection: Connection | undefined): connection is SignedIn {
  return connection?.status === 'connected' && connection.token !== undefined;
}

export const newId = (deps: Pick<SavingDeps, 'crypto'>): string => uuidFromBytes(deps.crypto.randomBytes(16));

/** The server ended the token (EXT-CONN-4): the extension is signed out, as `CheckConnection` does it. */
export async function markSignedOut(store: ConnectionStore, token: string): Promise<void> {
  const current = await store.load();
  if (current?.token !== token) return;
  const { token: ended, ...rest } = current;
  await store.save({ ...rest, status: 'signed-out' });
}
