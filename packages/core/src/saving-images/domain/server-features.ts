import { compareVersions } from '../../connecting';

/**
 * What the save popup may offer on a server, by its `apiVersion` (core `api-spec/docs/versioning.md`). Read from
 * `server/info` each time the server is resolved, never stored: a server may be updated while the extension stays
 * connected. A server too old for a feature only lacks that feature (EXT-IMG-2, 4).
 */
export interface ServerFeatures {
  /** `GET /images/save-options`, `storedAs` (1.2.0): size and quality, originals turned off (EXT-IMG-4). */
  readonly saveOptions: boolean;
  /** Sections and `sectionId` on uploads (1.5.0, EXT-IMG-2). */
  readonly sections: boolean;
  /** `CollectionName.hidden` and `DuplicateOf.collectionId` (1.5.0, EXT-IMG-2, 6). */
  readonly hidden: boolean;
}

export const SAVE_OPTIONS_API = '1.2.0';
export const SECTIONS_API = '1.5.0';

/** Nothing beyond API 1.1.0: what a save prepared by an older version of the extension is read as. */
export const BASIC_FEATURES: ServerFeatures = { saveOptions: false, sections: false, hidden: false };

export function serverFeatures(apiVersion: string): ServerFeatures {
  const atLeast = (version: string) => compareVersions(apiVersion, version) >= 0;
  return { saveOptions: atLeast(SAVE_OPTIONS_API), sections: atLeast(SECTIONS_API), hidden: atLeast(SECTIONS_API) };
}
