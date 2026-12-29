import type { CollectionTarget } from '@magnest-ext/core';

/** The choice in the collection list: a listed entry by key, or the new collection (EXT-IMG-2). */
export type PickerValue = { readonly kind: 'entry'; readonly key: string } | { readonly kind: 'new' };

/** Collection ids are UUIDs, so this key never clashes with one. */
const UNSORTED_KEY = 'unsorted';

export const keyOf = (entry: CollectionTarget): string => (entry.kind === 'unsorted' ? UNSORTED_KEY : entry.id);

/** One key per choice, to tell whether it changed: the entry's key, `new`, or nothing chosen. */
export const pickerKey = (value: PickerValue | undefined): string | undefined =>
  value?.kind === 'entry' ? value.key : value?.kind;

/** The key one step from `selected` (the first when none of `keys` is selected), wrapping around. */
export function arrowStep(keys: readonly string[], selected: string | undefined, step: 1 | -1): string | undefined {
  if (keys.length === 0) return undefined;
  const index = selected === undefined ? -1 : keys.indexOf(selected);
  return keys[index < 0 ? 0 : (index + step + keys.length) % keys.length];
}

/** EXT-IMG-2: moving through the collections with the arrow keys asks for no sections until the choice rests this long. */
export const SECTIONS_REST_MS = 150;
