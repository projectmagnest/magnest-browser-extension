import { connection, fakeSavingWorld, PAGE_URL, SERVER_KEY, testImage } from '@magnest-ext/testing/fakes';
import { PrepareSave } from './prepare-save';

const IMAGE_URL = 'https://img.example/photos/Lake%20at%20dawn.jpg?w=1600';

function setUp() {
  const world = fakeSavingWorld();
  world.server.names = [
    { id: 'c-1', name: 'Autumn palette' },
    { id: 'c-2', name: 'Mountains' },
  ];
  return { world, prepare: new PrepareSave(world.deps) };
}

describe('EXT-IMG-1: prepare a save after the click', () => {
  it('is not connected without a connection, so the settings open', async () => {
    const { world, prepare } = setUp();
    world.store.connection = undefined;

    expect(await prepare.run({ pageUrl: PAGE_URL, imageUrl: IMAGE_URL })).toEqual({ kind: 'not-connected' });
  });

  it('keeps the image as a pending save and shows the popup', async () => {
    const { world, prepare } = setUp();
    const file = testImage('jpeg', 1600, 2160, 1_800_000);

    const result = await prepare.run({ pageUrl: PAGE_URL, imageUrl: IMAGE_URL, file });

    expect(result).toMatchObject({
      kind: 'view',
      view: {
        kind: 'ready',
        image: {
          width: 1600,
          height: 2160,
          bytes: 1_800_000,
          format: 'jpeg',
          preview: 'data:image/png;base64,preview',
        },
        mode: 'compressed',
        modeSwitch: true,
        canGetOriginal: false,
      },
    });
    const id = result.kind === 'view' ? result.id : undefined;
    const stored = await world.pending.get(id ?? '');
    expect(stored?.bytes).toBe(file);
    expect(stored?.save).toMatchObject({ pageUrl: PAGE_URL, fileName: 'Lake at dawn.jpg', serverKey: SERVER_KEY });
    expect(stored?.save.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(stored?.save.idempotencyKey).not.toBe(id);
  });
});

describe('EXT-IMG-2, 4: the popup starts with the last choices', () => {
  it('selects the collection and the mode chosen last time on this server', async () => {
    const { world, prepare } = setUp();
    world.preferences.byServer.set(SERVER_KEY, { lastCollectionId: 'c-2', mode: 'original' });

    const result = await prepare.run({ pageUrl: PAGE_URL, imageUrl: IMAGE_URL, file: testImage('png', 10, 10) });

    expect(result).toMatchObject({
      view: { mode: 'original', collections: { selected: { kind: 'collection', id: 'c-2' } } },
    });
  });
});

describe('EXT-IMG-5: a screenshot when the image is blocked or not supported', () => {
  it('uses the screenshot when the file could not be read, and offers the original', async () => {
    const { world, prepare } = setUp();
    world.preferences.byServer.set(SERVER_KEY, { mode: 'compressed' });

    const result = await prepare.run({
      pageUrl: PAGE_URL,
      imageUrl: IMAGE_URL,
      screenshot: testImage('png', 760, 1026, 300_000),
    });

    expect(result).toMatchObject({
      view: {
        kind: 'ready',
        image: { width: 760, height: 1026, format: 'png', screenshot: 'blocked' },
        mode: 'original',
        modeSwitch: false,
        canGetOriginal: true,
      },
    });
    const id = result.kind === 'view' ? (result.id ?? '') : '';
    expect((await world.pending.get(id))?.save.fileName).toBe('screenshot.png');
  });

  it('does not offer the original when every website is already allowed', async () => {
    const { prepare } = setUp();

    const result = await prepare.run({
      pageUrl: PAGE_URL,
      imageUrl: IMAGE_URL,
      screenshot: testImage('png', 760, 1026),
      originalAllowed: true,
    });

    expect(result).toMatchObject({ view: { image: { screenshot: 'blocked' }, canGetOriginal: false } });
  });

  it('uses the screenshot for an SVG, without the offer', async () => {
    const { prepare } = setUp();

    const result = await prepare.run({
      pageUrl: PAGE_URL,
      imageUrl: 'https://img.example/logo.svg',
      file: testImage('svg', 0, 0),
      screenshot: testImage('png', 200, 100),
    });

    expect(result).toMatchObject({ view: { image: { screenshot: 'unsupported' }, canGetOriginal: false } });
  });

  it('cannot save the image when there is neither file nor screenshot', async () => {
    const { world, prepare } = setUp();

    expect(await prepare.run({ pageUrl: PAGE_URL, imageUrl: IMAGE_URL })).toEqual({
      kind: 'view',
      view: { kind: 'cannot-save-here' },
    });
    expect(world.pending.saves.size).toBe(0);
  });
});

describe('EXT-IMG-7: refused before uploading', () => {
  it('refuses an image above the server limits', async () => {
    const { world, prepare } = setUp();
    world.server.limits = { maxFileSize: 35_000_000, maxPixels: 100_000_000 };

    const result = await prepare.run({
      pageUrl: PAGE_URL,
      imageUrl: IMAGE_URL,
      file: testImage('jpeg', 100, 100, 74_000_000),
    });

    expect(result).toMatchObject({
      view: { kind: 'too-large', problem: { kind: 'file-too-large', size: 74_000_000, max: 35_000_000 } },
    });
  });
});

describe('EXT-IMG-1, until the queue exists (EXT-QUEUE): the server is unreachable or the extension signed out', () => {
  it('says the server is unreachable when no address answers', async () => {
    const { world, prepare } = setUp();
    world.store.connection = connection({ addresses: ['offline:8080'] });

    expect(await prepare.run({ pageUrl: PAGE_URL, imageUrl: IMAGE_URL, file: testImage('png', 1, 1) })).toMatchObject({
      view: { kind: 'unreachable' },
    });
  });

  it('says so when the server cannot list collections', async () => {
    const { world, prepare } = setUp();
    world.server.problem = 'failed';

    expect(await prepare.run({ pageUrl: PAGE_URL, imageUrl: IMAGE_URL, file: testImage('png', 1, 1) })).toMatchObject({
      view: { kind: 'unreachable' },
    });
  });

  it('is signed out when signed out, and signs out when the server ended the token', async () => {
    const { world, prepare } = setUp();
    world.server.problem = 'token-invalid';

    expect(await prepare.run({ pageUrl: PAGE_URL, imageUrl: IMAGE_URL, file: testImage('png', 1, 1) })).toMatchObject({
      view: { kind: 'signed-out' },
    });
    expect(world.store.connection).toMatchObject({ status: 'signed-out' });
    expect(world.store.connection?.token).toBeUndefined();

    expect(await prepare.run({ pageUrl: PAGE_URL, imageUrl: IMAGE_URL, file: testImage('png', 1, 1) })).toMatchObject({
      view: { kind: 'signed-out' },
    });
  });
});
