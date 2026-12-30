import { checkCollectionName, collectionList, filterCollections, UNSORTED, type CollectionName } from './collections';

const names = (...list: string[]): CollectionName[] => list.map((name, i) => ({ id: `id-${String(i)}`, name }));
const labels = (entries: readonly { kind: string; name?: string }[]) =>
  entries.map((e) => (e.kind === 'unsorted' ? 'Unsorted' : e.name));

describe('EXT-IMG-2: choose a collection', () => {
  const server = names('Autumn palette', 'Mountains', 'Night skies', 'Patterns');

  it('puts Unsorted first and selects it the very first time', () => {
    const list = collectionList(server);

    expect(labels(list.entries)).toEqual(['Unsorted', 'Autumn palette', 'Mountains', 'Night skies', 'Patterns']);
    expect(list.selected).toEqual(UNSORTED);
  });

  it('puts the collection chosen last time second and selects it; the others keep the server order', () => {
    const list = collectionList(server, 'id-1');

    expect(labels(list.entries)).toEqual(['Unsorted', 'Mountains', 'Autumn palette', 'Night skies', 'Patterns']);
    expect(list.selected).toEqual({ kind: 'collection', id: 'id-1', name: 'Mountains' });
  });

  it('selects Unsorted when the last chosen collection is gone', () => {
    expect(collectionList(server, 'deleted').selected).toEqual(UNSORTED);
  });

  it('never offers Magpie', () => {
    expect(labels(collectionList(names('Magpie', 'Mountains')).entries)).toEqual(['Unsorted', 'Mountains']);
  });

  it('shows a search field only with more than ten collections', () => {
    expect(collectionList(names(...Array.from({ length: 10 }, (_, i) => `c${String(i)}`))).search).toBe(false);
    expect(collectionList(names(...Array.from({ length: 11 }, (_, i) => `c${String(i)}`))).search).toBe(true);
  });

  it('filters by name, ignoring case and spaces, with Unsorted by its shown name', () => {
    const entries = collectionList(names('Wallpapers', 'Autumn wall', 'Mountains', 'Wall art')).entries;

    expect(labels(filterCollections(entries, ' WALL ', 'Unsorted'))).toEqual(['Wallpapers', 'Autumn wall', 'Wall art']);
    expect(labels(filterCollections(entries, 'uns', 'Unsorted'))).toEqual(['Unsorted']);
    expect(filterCollections(entries, '  ', 'Unsorted')).toBe(entries);
  });
});

describe('EXT-IMG-2: a new collection follows the rules of the web app', () => {
  const existing = names('Mountains');

  it('accepts a name and removes spaces around it', () => {
    expect(checkCollectionName('  Autumn palette ', existing)).toEqual({ ok: true, value: 'Autumn palette' });
  });

  it.each([
    ['   ', 'empty'],
    ['x'.repeat(101), 'too-long'],
    ['unsorted', 'reserved'],
    ['MAGPIE', 'reserved'],
    ['mountains', 'taken'],
  ] as const)('refuses "%s" (%s)', (input, problem) => {
    expect(checkCollectionName(input, existing)).toEqual({ ok: false, error: problem });
  });

  it('counts characters, not code units', () => {
    expect(checkCollectionName('🍂'.repeat(100), existing).ok).toBe(true);
  });
});

describe('EXT-IMG-2, CORE-HID-5: hidden collections', () => {
  const withHidden = [
    { id: 'c-1', name: 'Mountains' },
    { id: 'c-9', name: 'Memes', hidden: true as const },
    { id: 'c-2', name: 'Autumn palette' },
  ];

  it('keeps a hidden collection in its usual place, marked', () => {
    expect(collectionList(withHidden, undefined, true).entries).toEqual([
      { kind: 'unsorted' },
      { kind: 'collection', id: 'c-1', name: 'Mountains' },
      { kind: 'collection', id: 'c-9', name: 'Memes', hidden: true },
      { kind: 'collection', id: 'c-2', name: 'Autumn palette' },
    ]);
  });

  it('puts a hidden collection chosen last time second and selects it, still marked', () => {
    const list = collectionList(withHidden, 'c-9', true);
    expect(list.entries[1]).toEqual({ kind: 'collection', id: 'c-9', name: 'Memes', hidden: true });
    expect(list.selected).toEqual({ kind: 'collection', id: 'c-9', name: 'Memes', hidden: true });
  });

  it('shows no mark for a server older than API 1.5.0', () => {
    expect(collectionList(withHidden).entries.some((entry) => entry.kind === 'collection' && entry.hidden)).toBe(false);
  });

  it('finds hidden collections by name in the search, still marked', () => {
    const { entries } = collectionList(withHidden, undefined, true);
    expect(filterCollections(entries, 'mem', 'Unsorted')).toEqual([
      { kind: 'collection', id: 'c-9', name: 'Memes', hidden: true },
    ]);
  });
});
