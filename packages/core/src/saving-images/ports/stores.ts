import type { PendingSave, SaveMode } from '../domain/save';

/**
 * Pending saves with their image (IndexedDB in the extension: the service worker may stop while the popup is
 * open, and images can be large).
 */
export interface PendingSaveStore {
  put(save: PendingSave, bytes?: Uint8Array): Promise<void>;
  /** Changes the save, keeps its bytes. */
  update(save: PendingSave): Promise<void>;
  get(id: string): Promise<{ readonly save: PendingSave; readonly bytes?: Uint8Array } | undefined>;
  delete(id: string): Promise<void>;
  list(): Promise<readonly PendingSave[]>;
}

export interface SavePreferences {
  /** Per server: the collection chosen last time (EXT-IMG-2). */
  readonly lastCollectionId?: string;
  /** The switch's last choice in the extension (EXT-IMG-4). */
  readonly mode?: SaveMode;
}

export interface SavePreferencesStore {
  load(serverKey: string): Promise<SavePreferences>;
  save(serverKey: string, preferences: SavePreferences): Promise<void>;
}
