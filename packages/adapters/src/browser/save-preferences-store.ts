import type { SaveMode, SavePreferences, SavePreferencesStore } from '@magnest-ext/core';
import type { Browser } from '@wxt-dev/browser';

const KEY = 'savePreferences';

interface Stored {
  /** The switch's last choice, the same for every server (EXT-IMG-4). */
  readonly mode?: SaveMode;
  /** The collection chosen last time, per server identity key (EXT-IMG-2). */
  readonly lastCollection?: Readonly<Record<string, string>>;
}

/**
 * Keeps the popup's last choices in `storage.local` (pass `browser.storage.local`), apart from the web app's: the
 * mode for every server, the last collection per server. Storage keys: packages/adapters/docs/browser.md.
 */
export class BrowserSavePreferencesStore implements SavePreferencesStore {
  constructor(private readonly area: Browser.storage.StorageArea) {}

  async load(serverKey: string): Promise<SavePreferences> {
    const stored = await this.stored();
    const lastCollectionId = stored.lastCollection?.[serverKey];
    return {
      ...(stored.mode ? { mode: stored.mode } : {}),
      ...(lastCollectionId ? { lastCollectionId } : {}),
    };
  }

  async save(serverKey: string, preferences: SavePreferences): Promise<void> {
    const stored = await this.stored();
    const { [serverKey]: previous, ...others } = stored.lastCollection ?? {};
    const lastCollection = preferences.lastCollectionId
      ? { ...others, [serverKey]: preferences.lastCollectionId }
      : others;
    const mode = preferences.mode ?? stored.mode;
    const next: Stored = { ...(mode ? { mode } : {}), lastCollection };
    await this.area.set({ [KEY]: next });
  }

  private async stored(): Promise<Stored> {
    const value: unknown = (await this.area.get(KEY))[KEY];
    if (typeof value !== 'object' || value === null) return {};
    const fields = value as Record<string, unknown>;
    const mode = fields['mode'] === 'original' || fields['mode'] === 'compressed' ? fields['mode'] : undefined;
    const raw = fields['lastCollection'];
    const lastCollection =
      typeof raw === 'object' && raw !== null
        ? Object.fromEntries(
            Object.entries(raw).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
          )
        : {};
    return { ...(mode ? { mode } : {}), lastCollection };
  }
}
