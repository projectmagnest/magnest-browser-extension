import { fakeSavingWorld, PAGE_URL, SAVING_ORIGIN, SERVER_KEY, testImage } from '@magnest-ext/testing/fakes';
import { PrepareSave } from './prepare-save';
import { SaveImage } from './save-image';

async function setUp(options: { screenshot?: boolean; pageUrl?: string } = {}) {
  const world = fakeSavingWorld();
  world.server.names = [
    { id: 'c-1', name: 'Autumn palette' },
    { id: 'c-2', name: 'Mountains' },
  ];
  const image = testImage('jpeg', 1600, 2160, 1000);
  const prepared = await new PrepareSave(world.deps).run({
    pageUrl: options.pageUrl ?? PAGE_URL,
    imageUrl: 'https://img.example/lake.jpg',
    ...(options.screenshot ? { screenshot: testImage('png', 760, 1026) } : { file: image }),
  });
  const id = prepared.kind === 'view' ? (prepared.id ?? '') : '';
  return { world, id, image, save: new SaveImage(world.deps) };
}

describe('EXT-IMG-1, 2, 4: save', () => {
  it('uploads the image with the choices, the page as source and the idempotency key', async () => {
    const { world, id, image, save } = await setUp();
    const key = (await world.pending.get(id))?.save.idempotencyKey;

    const outcome = await save.run({
      id,
      choice: { kind: 'collection', id: 'c-2', name: 'Mountains' },
      mode: 'original',
    });

    expect(outcome).toEqual({
      kind: 'saved',
      itemUrl: `${SAVING_ORIGIN}/items/item-1`,
      target: { kind: 'collection', id: 'c-2', name: 'Mountains' },
    });
    expect(world.uploader.uploads).toEqual([
      {
        origin: SAVING_ORIGIN,
        token: 'mgn_token',
        bytes: image,
        request: {
          mode: 'original',
          collectionId: 'c-2',
          duplicates: 'hold',
          fileName: 'lake.jpg',
          sourceUrl: PAGE_URL,
          screenshot: false,
          idempotencyKey: key,
        },
      },
    ]);
    expect(world.pending.saves.size).toBe(0);
  });

  it('remembers the collection and the mode for next time; Unsorted is remembered as no collection', async () => {
    const first = await setUp();
    await first.save.run({
      id: first.id,
      choice: { kind: 'collection', id: 'c-2', name: 'Mountains' },
      mode: 'original',
    });
    expect(first.world.preferences.byServer.get(SERVER_KEY)).toEqual({ lastCollectionId: 'c-2', mode: 'original' });

    const second = await setUp();
    second.world.preferences.byServer.set(SERVER_KEY, { lastCollectionId: 'c-2', mode: 'original' });
    await second.save.run({ id: second.id, choice: { kind: 'unsorted' }, mode: 'compressed' });
    expect(second.world.preferences.byServer.get(SERVER_KEY)).toEqual({ mode: 'compressed' });
    expect(second.world.uploader.uploads[0]?.request).not.toHaveProperty('collectionId');
  });

  it('does not send a source for a page that is not a web page', async () => {
    const { world, id, save } = await setUp({ pageUrl: 'file:///Users/alex/page.html' });

    await save.run({ id, choice: { kind: 'unsorted' }, mode: 'compressed' });

    expect(world.uploader.uploads[0]?.request).not.toHaveProperty('sourceUrl');
  });
});

describe('EXT-IMG-2: save to a new collection', () => {
  it('creates the collection first, then saves into it and remembers it', async () => {
    const { world, id, save } = await setUp();

    const outcome = await save.run({ id, choice: { kind: 'new', name: '  Lakes ' }, mode: 'compressed' });

    expect(world.server.created).toEqual(['Lakes']);
    expect(outcome).toMatchObject({ kind: 'saved', target: { kind: 'collection', id: 'new-1', name: 'Lakes' } });
    expect(world.uploader.uploads[0]?.request.collectionId).toBe('new-1');
    expect(world.preferences.byServer.get(SERVER_KEY)?.lastCollectionId).toBe('new-1');
  });

  it('says why a name is not allowed, before asking the server', async () => {
    const { world, id, save } = await setUp();

    expect(await save.run({ id, choice: { kind: 'new', name: 'mountains' }, mode: 'compressed' })).toEqual({
      kind: 'name-problem',
      problem: 'taken',
    });
    expect(world.server.created).toEqual([]);
  });

  it('says why the server refused the name', async () => {
    const { world, id, save } = await setUp();
    world.server.createProblem = 'name-taken';

    expect(await save.run({ id, choice: { kind: 'new', name: 'Lakes' }, mode: 'compressed' })).toEqual({
      kind: 'name-problem',
      problem: 'taken',
    });
  });

  it('creates the collection only once when the upload is tried again', async () => {
    const { world, id, save } = await setUp();
    world.uploader.answers = [{ kind: 'problem', problem: 'no-answer' }];

    expect(await save.run({ id, choice: { kind: 'new', name: 'Lakes' }, mode: 'compressed' })).toMatchObject({
      kind: 'not-saved',
      canRetry: true,
    });
    expect(await save.resend(id, 'hold')).toMatchObject({ kind: 'saved' });
    expect(world.server.created).toEqual(['Lakes']);
    expect(world.uploader.uploads.map((u) => u.request.collectionId)).toEqual(['new-1', 'new-1']);
  });
});

describe('EXT-IMG-4, 5: a screenshot follows the switch', () => {
  it.each(['original', 'compressed'] as const)('is sent %s, marked as a screenshot', async (mode) => {
    const { world, id, save } = await setUp({ screenshot: true });

    await save.run({ id, choice: { kind: 'unsorted' }, mode });

    expect(world.uploader.uploads[0]?.request).toMatchObject({ mode, screenshot: true, fileName: 'screenshot.png' });
    expect(world.preferences.byServer.get(SERVER_KEY)).toEqual({ mode });
  });

  it('is sent as it is when its save was stored by the previous version of the extension (no switch)', async () => {
    const { world, id, save } = await setUp({ screenshot: true });
    const stored = await world.pending.get(id);
    if (stored?.save.view.kind !== 'ready') throw new Error('not ready');
    // What the previous version stored: no features, no save options, a screenshot without the switch.
    const previous = Object.fromEntries(
      Object.entries(stored.save.view).filter(([field]) => !['features', 'originalsAllowed'].includes(field)),
    ) as typeof stored.save.view;
    await world.pending.update({ ...stored.save, view: { ...previous, mode: 'original', modeSwitch: false } });

    await save.run({ id, choice: { kind: 'unsorted' }, mode: 'compressed' });

    expect(world.uploader.uploads[0]?.request).toMatchObject({ mode: 'original', screenshot: true });
    expect(world.preferences.byServer.get(SERVER_KEY)).toEqual({});
  });
});

describe('EXT-IMG-4: originals turned off by the admin (CORE-IMG-16)', () => {
  it("saves compressed without changing the extension's own last choice", async () => {
    const world = fakeSavingWorld({ apiVersion: '1.5.0' });
    world.server.originalsAllowed = false;
    world.preferences.byServer.set(SERVER_KEY, { mode: 'original' });
    const prepared = await new PrepareSave(world.deps).run({
      pageUrl: PAGE_URL,
      imageUrl: 'https://img.example/lake.jpg',
      screenshot: testImage('png', 760, 1026),
    });
    const id = prepared.kind === 'view' ? (prepared.id ?? '') : '';

    await new SaveImage(world.deps).run({ id, choice: { kind: 'unsorted' }, mode: 'original' });

    expect(world.uploader.uploads[0]?.request).toMatchObject({ mode: 'compressed', screenshot: true });
    expect(world.preferences.byServer.get(SERVER_KEY)).toEqual({ mode: 'original' });
  });
});

describe('EXT-IMG-6: the message says how the server stored the image', () => {
  it('says the server compressed an image sent as the original', async () => {
    const { world, id, save } = await setUp();
    world.uploader.answers = [{ kind: 'saved', itemId: 'i-1', storedAs: 'compressed' }];

    expect(await save.run({ id, choice: { kind: 'unsorted' }, mode: 'original' })).toMatchObject({
      kind: 'saved',
      compressedByServer: true,
    });
  });

  it.each([
    ['original', 'original'],
    ['compressed', 'compressed'],
    // An animated image or one that would grow stays the original (CORE-IMG-3): nothing to say.
    ['compressed', 'original'],
  ] as const)('says nothing more when sent %s and stored %s', async (mode, storedAs) => {
    const { world, id, save } = await setUp();
    world.uploader.answers = [{ kind: 'saved', itemId: 'i-1', storedAs }];

    expect(await save.run({ id, choice: { kind: 'unsorted' }, mode })).not.toHaveProperty('compressedByServer');
  });
});

describe('EXT-IMG-6: an image already in the library', () => {
  it('reports the duplicate, and "Save anyway" sends the same key with duplicates saved', async () => {
    const { world, id, save } = await setUp();
    world.uploader.answers = [{ kind: 'duplicate', itemId: 'old-7' }];

    expect(await save.run({ id, choice: { kind: 'unsorted' }, mode: 'compressed' })).toEqual({
      kind: 'duplicate',
      itemUrl: `${SAVING_ORIGIN}/items/old-7`,
    });
    expect(await save.resend(id, 'save')).toMatchObject({ kind: 'saved' });

    const [first, second] = world.uploader.uploads;
    expect(second?.request.duplicates).toBe('save');
    expect(second?.request.idempotencyKey).toBe(first?.request.idempotencyKey);
  });
});

describe('EXT-IMG-7: the reason when the server does not save it', () => {
  it.each([
    ['disk-full', 'disk-full', true],
    ['unreadable', 'unreadable', false],
    ['unsupported', 'unreadable', false],
    ['too-large', 'too-large', false],
    ['collection-not-found', 'collection-gone', false],
    ['in-progress', 'busy', true],
    ['no-answer', 'no-answer', true],
    ['failed', 'failed', true],
  ] as const)('%s → %s', async (problem, reason, canRetry) => {
    const { world, id, save } = await setUp();
    world.uploader.answers = [{ kind: 'problem', problem }];

    expect(await save.run({ id, choice: { kind: 'unsorted' }, mode: 'compressed' })).toEqual({
      kind: 'not-saved',
      reason,
      canRetry,
    });
    expect(world.pending.saves.has(id)).toBe(true);
  });

  it('signs out when the server ended the token', async () => {
    const { world, id, save } = await setUp();
    world.uploader.answers = [{ kind: 'problem', problem: 'token-invalid' }];

    expect(await save.run({ id, choice: { kind: 'unsorted' }, mode: 'compressed' })).toEqual({ kind: 'signed-out' });
    expect(world.store.connection?.status).toBe('signed-out');
  });

  it('is not saved when the server stopped answering, and can be tried again', async () => {
    const { world, id, save } = await setUp();
    world.store.connection = { ...(world.store.connection ?? never()), addresses: ['offline:8080'] };

    expect(await save.run({ id, choice: { kind: 'unsorted' }, mode: 'compressed' })).toEqual({
      kind: 'not-saved',
      reason: 'no-answer',
      canRetry: true,
    });
    expect(world.uploader.uploads).toEqual([]);
  });

  it('is gone when the pending save no longer exists', async () => {
    const { save } = await setUp();

    expect(await save.run({ id: 'unknown', choice: { kind: 'unsorted' }, mode: 'compressed' })).toEqual({
      kind: 'gone',
    });
    expect(await save.resend('unknown', 'save')).toEqual({ kind: 'gone' });
  });
});

function never(): never {
  throw new Error('no connection');
}

describe('EXT-IMG-2, CORE-SEC-9: save into a section', () => {
  async function inSections() {
    const world = fakeSavingWorld({ apiVersion: '1.5.0' });
    world.server.names = [
      { id: 'c-1', name: 'Autumn palette' },
      { id: 'c-2', name: 'Mountains' },
    ];
    const prepared = await new PrepareSave(world.deps).run({
      pageUrl: PAGE_URL,
      imageUrl: 'https://img.example/lake.jpg',
      file: testImage('jpeg', 100, 100),
    });
    const id = prepared.kind === 'view' ? (prepared.id ?? '') : '';
    return { world, id, save: new SaveImage(world.deps) };
  }
  const mountains = { kind: 'collection', id: 'c-2', name: 'Mountains' } as const;
  const peaks = { id: 's-1', name: 'Peaks', collectionId: 'c-2' };

  it('sends the section with its collection, and the message names both', async () => {
    const { world, id, save } = await inSections();

    expect(await save.run({ id, choice: mountains, mode: 'compressed', section: peaks })).toMatchObject({
      kind: 'saved',
      target: mountains,
      section: 'Peaks',
    });
    expect(world.uploader.uploads[0]?.request).toMatchObject({ collectionId: 'c-2', sectionId: 's-1' });
  });

  it('never sends a section of another collection', async () => {
    const { world, id, save } = await inSections();

    const outcome = await save.run({
      id,
      choice: { kind: 'collection', id: 'c-1', name: 'Autumn palette' },
      mode: 'compressed',
      section: peaks,
    });

    expect(world.uploader.uploads[0]?.request).not.toHaveProperty('sectionId');
    expect(outcome).not.toHaveProperty('section');
  });

  it('never sends a section into Unsorted, nor on a server older than API 1.5.0', async () => {
    const unsorted = await inSections();
    await unsorted.save.run({ id: unsorted.id, choice: { kind: 'unsorted' }, mode: 'compressed', section: peaks });
    expect(unsorted.world.uploader.uploads[0]?.request).not.toHaveProperty('sectionId');

    const old = await setUp();
    await old.save.run({ id: old.id, choice: mountains, mode: 'compressed', section: peaks });
    expect(old.world.uploader.uploads[0]?.request).not.toHaveProperty('sectionId');
  });

  it('a section deleted meanwhile: saved into the collection with the same key, and the message says so', async () => {
    const { world, id, save } = await inSections();
    world.uploader.answers = [{ kind: 'problem', problem: 'section-not-found' }];

    const outcome = await save.run({ id, choice: mountains, mode: 'compressed', section: peaks });

    expect(outcome).toMatchObject({ kind: 'saved', target: mountains, sectionGone: 'Peaks' });
    expect(outcome).not.toHaveProperty('section');
    const [first, second] = world.uploader.uploads;
    expect(first?.request.sectionId).toBe('s-1');
    expect(second?.request).not.toHaveProperty('sectionId');
    expect(second?.request.collectionId).toBe('c-2');
    expect(second?.request.idempotencyKey).toBe(first?.request.idempotencyKey);
  });

  it('after a lost answer, "Try again" sends the same request with the same key (never saved twice)', async () => {
    const { world, id, save } = await inSections();
    world.uploader.answers = [{ kind: 'problem', problem: 'no-answer' }];

    expect(await save.run({ id, choice: mountains, mode: 'compressed', section: peaks })).toMatchObject({
      kind: 'not-saved',
      reason: 'no-answer',
      canRetry: true,
    });
    expect(await save.resend(id, 'hold')).toMatchObject({ kind: 'saved', section: 'Peaks' });

    const [first, second] = world.uploader.uploads;
    expect(second?.request).toEqual(first?.request);
  });

  it('the section gone, then the answer lost: "Try again" does not send the section again', async () => {
    const { world, id, save } = await inSections();
    world.uploader.answers = [
      { kind: 'problem', problem: 'section-not-found' },
      { kind: 'problem', problem: 'no-answer' },
    ];

    await save.run({ id, choice: mountains, mode: 'compressed', section: peaks });
    expect(await save.resend(id, 'hold')).toMatchObject({ kind: 'saved', sectionGone: 'Peaks' });

    const keys = world.uploader.uploads.map((upload) => upload.request.idempotencyKey);
    expect(new Set(keys).size).toBe(1);
    expect(world.uploader.uploads[2]?.request).not.toHaveProperty('sectionId');
  });

  it('"Save anyway" after a duplicate keeps the section and the key', async () => {
    const { world, id, save } = await inSections();
    world.uploader.answers = [{ kind: 'duplicate', itemId: 'old-1' }];

    await save.run({ id, choice: mountains, mode: 'compressed', section: peaks });
    expect(await save.resend(id, 'save')).toMatchObject({ kind: 'saved', section: 'Peaks' });

    const [first, second] = world.uploader.uploads;
    expect(second?.request).toMatchObject({ sectionId: 's-1', duplicates: 'save' });
    expect(second?.request.idempotencyKey).toBe(first?.request.idempotencyKey);
  });
});

describe('EXT-IMG-6, CORE-HID-5: what the message is told', () => {
  async function inHidden() {
    const world = fakeSavingWorld({ apiVersion: '1.5.0' });
    world.server.names = [
      { id: 'c-9', name: 'Memes', hidden: true },
      { id: 'c-2', name: 'Mountains' },
    ];
    const prepared = await new PrepareSave(world.deps).run({
      pageUrl: PAGE_URL,
      imageUrl: 'https://img.example/lake.jpg',
      file: testImage('jpeg', 100, 100),
    });
    const id = prepared.kind === 'view' ? (prepared.id ?? '') : '';
    return { world, id, save: new SaveImage(world.deps) };
  }
  const memes = { kind: 'collection', id: 'c-9', name: 'Memes', hidden: true } as const;

  it('saved only into a hidden collection: the collection\'s address for "Open Memes"', async () => {
    const { id, save } = await inHidden();

    expect(await save.run({ id, choice: memes, mode: 'compressed' })).toMatchObject({
      kind: 'saved',
      target: memes,
      collectionUrl: `${SAVING_ORIGIN}/collections/c-9`,
    });
  });

  it('a collection that is shown gets no collection address', async () => {
    const { id, save } = await inHidden();

    const outcome = await save.run({
      id,
      choice: { kind: 'collection', id: 'c-2', name: 'Mountains' },
      mode: 'compressed',
    });
    expect(outcome).not.toHaveProperty('collectionUrl');
  });

  it('a duplicate hidden from the library opens inside its hidden collection', async () => {
    const { world, id, save } = await inHidden();
    world.uploader.answers = [{ kind: 'duplicate', itemId: 'old-1', collectionId: 'c-9' }];

    expect(await save.run({ id, choice: { kind: 'unsorted' }, mode: 'compressed' })).toEqual({
      kind: 'duplicate',
      itemUrl: `${SAVING_ORIGIN}/items/old-1?in=collection&collectionId=c-9`,
      hidden: true,
    });
  });

  it('a normal duplicate opens the item', async () => {
    const { world, id, save } = await inHidden();
    world.uploader.answers = [{ kind: 'duplicate', itemId: 'old-1' }];

    expect(await save.run({ id, choice: memes, mode: 'compressed' })).toEqual({
      kind: 'duplicate',
      itemUrl: `${SAVING_ORIGIN}/items/old-1`,
    });
  });

  it('Q9: the server being updated can be tried again', async () => {
    const { world, id, save } = await inHidden();
    world.uploader.answers = [{ kind: 'problem', problem: 'updating' }];

    expect(await save.run({ id, choice: memes, mode: 'compressed' })).toEqual({
      kind: 'not-saved',
      reason: 'updating',
      canRetry: true,
    });
  });
});
