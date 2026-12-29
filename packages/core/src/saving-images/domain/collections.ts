import { err, ok, type Result } from '../../shared';

/** A collection of the user, as `GET /api/v1/collection-names` lists it (newest addition first). */
export interface CollectionName {
  readonly id: string;
  readonly name: string;
  /** Hidden from the library (API 1.5.0, CORE-HID-5); left out for collections that are shown. */
  readonly hidden?: true;
}

/** Where an image goes: Unsorted (no collection) or one collection. */
export type CollectionTarget =
  | { readonly kind: 'unsorted' }
  | { readonly kind: 'collection'; readonly id: string; readonly name: string; readonly hidden?: true };

export const UNSORTED: CollectionTarget = { kind: 'unsorted' };

/** EXT-IMG-2: a search field appears above the list with more than this many collections. */
export const SEARCH_ABOVE = 10;

/** Names of built-in collections, compared ignoring case (CORE-COL-3). Magpie is never offered (EXT-IMG-2). */
const RESERVED = ['unsorted', 'magpie'];
export const COLLECTION_NAME_MAX = 100;

export interface CollectionList {
  readonly entries: readonly CollectionTarget[];
  readonly selected: CollectionTarget;
  readonly search: boolean;
}

/**
 * EXT-IMG-2: Unsorted first; the collection chosen last time next, and selected; then the others in the server's
 * order (newest addition first). The very first time, or when the last one is gone, Unsorted is selected. Hidden
 * collections keep their place and are marked (CORE-HID-5), only when `showHidden` (servers from API 1.5.0).
 */
export function collectionList(
  names: readonly CollectionName[],
  lastChosenId?: string,
  showHidden = false,
): CollectionList {
  const offered = names.filter((c) => !RESERVED.includes(c.name.toLowerCase()));
  const last = offered.find((c) => c.id === lastChosenId);
  const toTarget = (c: CollectionName): CollectionTarget => ({
    kind: 'collection',
    id: c.id,
    name: c.name,
    ...(showHidden && c.hidden ? { hidden: true } : {}),
  });
  const rest = offered.filter((c) => c !== last).map(toTarget);
  const entries = last ? [UNSORTED, toTarget(last), ...rest] : [UNSORTED, ...rest];
  return { entries, selected: last ? toTarget(last) : UNSORTED, search: offered.length > SEARCH_ABOVE };
}

/**
 * EXT-IMG-2: the entries that match a search, ignoring case and spaces around it. Unsorted matches by its shown
 * name (`unsortedLabel`, translated).
 */
export function filterCollections(
  entries: readonly CollectionTarget[],
  query: string,
  unsortedLabel: string,
): readonly CollectionTarget[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return entries;
  return entries.filter((entry) =>
    (entry.kind === 'unsorted' ? unsortedLabel : entry.name).toLowerCase().includes(needle),
  );
}

export type CollectionNameProblem = 'empty' | 'too-long' | 'reserved' | 'taken';

/**
 * The rules of the web app for a new collection's name (CORE-COL-3): spaces around it removed, 1 to 100 characters,
 * not a built-in name, not the name of another of the user's collections (ignoring case). The server checks again.
 */
export function checkCollectionName(
  input: string,
  existing: readonly CollectionName[],
): Result<string, CollectionNameProblem> {
  const name = input.trim();
  if (name === '') return err('empty');
  // Characters as the server counts them (code points), not UTF-16 units.
  if (Array.from(name).length > COLLECTION_NAME_MAX) return err('too-long');
  if (RESERVED.includes(name.toLowerCase())) return err('reserved');
  if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase())) return err('taken');
  return ok(name);
}

export function sameTarget(a: CollectionTarget, b: CollectionTarget): boolean {
  return a.kind === 'unsorted' ? b.kind === 'unsorted' : b.kind === 'collection' && a.id === b.id;
}
