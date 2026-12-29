import { connection, fakeSavingWorld, PAGE_URL, testImage } from '@magnest-ext/testing/fakes';
import { ListSections } from './list-sections';
import { PrepareSave } from './prepare-save';

async function setUp(apiVersion = '1.5.0') {
  const world = fakeSavingWorld({ apiVersion });
  world.server.names = [
    { id: 'c-1', name: 'Autumn palette' },
    { id: 'c-2', name: 'Mountains' },
  ];
  const prepared = await new PrepareSave(world.deps).run({
    pageUrl: PAGE_URL,
    imageUrl: 'https://img.example/lake.jpg',
    file: testImage('jpeg', 100, 100),
  });
  const saveId = prepared.kind === 'view' ? (prepared.id ?? '') : '';
  return { world, saveId, list: new ListSections(world.deps) };
}

describe('EXT-IMG-2, CORE-SEC-9: the sections of the chosen collection', () => {
  it("answers the sections in the server's order (newest first)", async () => {
    const { world, saveId, list } = await setUp();
    const sections = world.sections.add('c-2', 'Peaks', 'Lakes', 'Forests');

    expect(await list.run({ saveId, collectionId: 'c-2' })).toEqual({ kind: 'sections', sections });
  });

  it('loads every page: 200 sections in pages of 100', async () => {
    const { world, saveId, list } = await setUp();
    const sections = world.sections.add('c-2', ...Array.from({ length: 200 }, (_, i) => `Section ${String(i)}`));

    const answer = await list.run({ saveId, collectionId: 'c-2' });

    expect(answer).toEqual({ kind: 'sections', sections });
    expect(world.sections.calls).toEqual([
      { collectionId: 'c-2', after: undefined },
      { collectionId: 'c-2', after: '100' },
    ]);
  });

  it('offers nothing for a collection without sections', async () => {
    const { world, saveId, list } = await setUp();
    world.sections.add('c-1');

    expect(await list.run({ saveId, collectionId: 'c-1' })).toEqual({ kind: 'none' });
  });

  it('offers nothing and asks nothing on a server older than API 1.5.0', async () => {
    const { world, saveId, list } = await setUp('1.4.0');
    world.sections.add('c-2', 'Peaks');

    expect(await list.run({ saveId, collectionId: 'c-2' })).toEqual({ kind: 'none' });
    expect(world.sections.calls).toEqual([]);
  });

  it('offers nothing for a collection that is not in the popup, or a save that is gone', async () => {
    const { world, saveId, list } = await setUp();
    world.sections.add('c-other', 'Peaks');

    expect(await list.run({ saveId, collectionId: 'c-other' })).toEqual({ kind: 'none' });
    expect(await list.run({ saveId: 'gone', collectionId: 'c-2' })).toEqual({ kind: 'none' });
    expect(world.sections.calls).toEqual([]);
  });

  it('offers nothing when the collection was deleted meanwhile', async () => {
    const { saveId, list } = await setUp();

    expect(await list.run({ saveId, collectionId: 'c-2' })).toEqual({ kind: 'none' });
  });

  it('keeps only sections of that collection', async () => {
    const { world, saveId, list } = await setUp();
    world.sections.byCollection.set('c-2', [
      { id: 's-1', name: 'Peaks', collectionId: 'c-2' },
      { id: 's-x', name: 'Stranger', collectionId: 'c-1' },
    ]);

    expect(await list.run({ saveId, collectionId: 'c-2' })).toEqual({
      kind: 'sections',
      sections: [{ id: 's-1', name: 'Peaks', collectionId: 'c-2' }],
    });
  });

  it('fails when a page fails, so the popup says what is missing', async () => {
    const { world, saveId, list } = await setUp();
    world.sections.add('c-2', ...Array.from({ length: 150 }, (_, i) => `S${String(i)}`));
    world.sections.failAfterPages = 1;

    expect(await list.run({ saveId, collectionId: 'c-2' })).toEqual({ kind: 'failed' });
  });

  it('fails when no address answers', async () => {
    const { world, saveId, list } = await setUp();
    world.store.connection = connection({ addresses: ['offline:8080'] });

    expect(await list.run({ saveId, collectionId: 'c-2' })).toEqual({ kind: 'failed' });
  });

  it('starts again once when the server no longer accepts its cursor', async () => {
    const { world, saveId, list } = await setUp();
    const sections = world.sections.add('c-2', ...Array.from({ length: 120 }, (_, i) => `S${String(i)}`));
    world.sections.staleCursorOnce = true;

    expect(await list.run({ saveId, collectionId: 'c-2' })).toEqual({ kind: 'sections', sections });
    expect(world.sections.calls.map((call) => call.after)).toEqual([undefined, '100', undefined, '100']);
  });

  it('signs out when the server ended the token', async () => {
    const { world, saveId, list } = await setUp();
    world.sections.problem = 'token-invalid';

    expect(await list.run({ saveId, collectionId: 'c-2' })).toEqual({ kind: 'failed' });
    expect(world.store.connection).toMatchObject({ status: 'signed-out' });
  });
});
