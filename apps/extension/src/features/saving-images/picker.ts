import type { CollectionTarget } from '@magnest-ext/core';

/** The choice in the collection list: a listed entry by key, or the new collection (EXT-IMG-2). */
export type PickerValue = { readonly kind: 'entry'; readonly key: string } | { readonly kind: 'new' };

/** Collection ids are UUIDs, so this key never clashes with one. */
const UNSORTED_KEY = 'unsorted';

export const keyOf = (entry: CollectionTarget): string => (entry.kind === 'unsorted' ? UNSORTED_KEY : entry.id);
