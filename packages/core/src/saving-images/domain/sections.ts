/**
 * EXT-IMG-2, CORE-SEC-9: a section the image can be saved into, as `GET /collections/{id}/sections` lists it
 * (newest first). Only id, name and its collection are kept: the popup needs nothing else.
 */
export interface SectionChoice {
  readonly id: string;
  readonly name: string;
  readonly collectionId: string;
}

/** The largest page the server gives (`limit` 1 to 100). */
export const SECTION_PAGE_LIMIT = 100;
/** A safety stop: at most this many pages (5000 sections); a collection has a few hundred at most. */
export const SECTION_PAGES_MAX = 50;

/** What the popup gets for a collection: its sections, nothing to offer, or loading failed (the save still works). */
export type SectionsAnswer =
  | { readonly kind: 'sections'; readonly sections: readonly SectionChoice[] }
  | { readonly kind: 'none' }
  | { readonly kind: 'failed' };

/** EXT-IMG-2: the sections that match a search, ignoring case and spaces around it (like the collections). */
export function filterSections(sections: readonly SectionChoice[], query: string): readonly SectionChoice[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return sections;
  return sections.filter((section) => section.name.toLowerCase().includes(needle));
}
