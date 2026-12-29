import {
  coreApi,
  createServerKeyPair,
  FakeImageTools,
  problemResponse,
  section,
  serverInfo,
  testImage,
  tokenGrant,
  tokenInfo,
  type ServerKeyPair,
  type UploadRecord,
} from '@magnest-ext/testing';
import { fakeBrowser } from '@webext-core/fake-browser';
import { IDBFactory } from 'fake-indexeddb';
import { http } from 'msw';
import { setupServer } from 'msw/node';
import { dataUrl, FakeSavingBrowser } from '../../test/fake-saving-browser';
import { createBackground } from '../container';

const ORIGIN = 'http://127.0.0.1:59124';
const REDIRECT_URI = 'https://abcdefghijklmnopabcdefghijklmnop.chromiumapp.org/';
const PAGE = 'https://photos.example/alps';
const IMAGE = 'https://photos.example/img/lake.jpg';
const CLICK = { srcUrl: IMAGE, pageUrl: PAGE, frameId: 0, tabId: 7, windowId: 1 };
const server = setupServer();
let key: ServerKeyPair;
let uploads: UploadRecord[];

beforeAll(async () => {
  key = await createServerKeyPair();
  server.listen({ onUnhandledFrame: 'bypass' });
});
beforeEach(() => {
  fakeBrowser.reset();
  uploads = [];
  server.use(
    coreApi(ORIGIN).serverInfo(serverInfo({ identity: { algorithm: 'ed25519', publicKey: key.publicKey } })),
    coreApi(ORIGIN).identityProof(key),
    coreApi(ORIGIN).tokenExchange(tokenGrant(key)),
    ...coreApi(ORIGIN).token(new Set(['mgn_token']), tokenInfo()),
    coreApi(ORIGIN).collectionNames([
      { id: 'c-1', name: 'Autumn palette' },
      { id: 'c-2', name: 'Mountains' },
    ]),
    coreApi(ORIGIN).imageLimits(),
    coreApi(ORIGIN).uploadImage({ kind: 'saved' }, uploads),
  );
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

async function setUp(options: { connected?: boolean } = {}) {
  const browser = new FakeSavingBrowser();
  const images = new FakeImageTools();
  const background = createBackground({
    storage: fakeBrowser.storage.local,
    sessionStorage: fakeBrowser.storage.session,
    fetch: (...args) => fetch(...args),
    crypto: globalThis.crypto,
    config: { platform: 'chrome', redirectUri: REDIRECT_URI },
    now: () => Date.now(),
    indexedDB: new IDBFactory(),
    savingBrowser: browser,
    images,
  });
  if (options.connected !== false) {
    const started = await background.api.startConnect('127.0.0.1:59124');
    if (started.kind !== 'sign-in') throw new Error(started.kind);
    const state = new URL(started.authorizeUrl).searchParams.get('state') ?? '';
    await background.api.finishConnect({ kind: 'redirect', url: `${REDIRECT_URI}?code=c&state=${state}` });
  }
  const shownId = () => browser.shown.at(-1)?.message.save ?? '';
  return { background, browser, images, shownId };
}

describe('EXT-IMG-1: from the click to the saved image', () => {
  it('reads the image in the page, shows the popup, and saves with the page as source', async () => {
    const { background, browser, shownId } = await setUp();
    const file = testImage('jpeg', 1600, 2160, 5000);
    browser.frames.set(0, { ...browser.frames.get(0), viewport: { width: 1000, height: 800 }, file: dataUrl(file) });

    await background.onSaveClick(CLICK);

    expect(browser.shown).toHaveLength(1);
    expect(browser.shown[0]).toMatchObject({ tabId: 7, message: { type: 'magnest:show-save' } });
    expect(shownId()).toMatch(/^[0-9a-f-]{36}$/);
    expect(await background.api.getSave(shownId())).toMatchObject({
      kind: 'ready',
      image: { width: 1600, height: 2160, bytes: 5000, format: 'jpeg' },
      collections: { selected: { kind: 'unsorted' } },
      mode: 'compressed',
    });

    const outcome = await background.api.saveImage({
      id: shownId(),
      choice: { kind: 'collection', id: 'c-2', name: 'Mountains' },
      mode: 'original',
    });

    expect(outcome).toEqual({
      kind: 'saved',
      itemUrl: `${ORIGIN}/items/00000000-0000-4000-8000-0000000000a1`,
      target: { kind: 'collection', id: 'c-2', name: 'Mountains' },
    });
    expect(uploads).toHaveLength(1);
    expect(uploads[0]).toMatchObject({
      query: { mode: 'original', collectionId: 'c-2', sourceUrl: PAGE, fileName: 'lake.jpg', screenshot: 'false' },
      authorization: 'Bearer mgn_token',
      body: file,
    });
    expect(uploads[0]?.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(browser.calls).not.toContain(`fetchImage ${IMAGE}`);
  });

  it('a slow image clicked first never replaces the popup of the image clicked after it', async () => {
    const { background, browser, shownId } = await setUp();
    browser.frames.set(0, { viewport: { width: 1000, height: 800 } });
    const slowUrl = 'https://img.example/slow.png';
    browser.fetchable.set(slowUrl, testImage('png', 30, 30));
    browser.fetchable.set(IMAGE, testImage('png', 20, 20));
    let release = () => {};
    browser.slow.set(
      slowUrl,
      new Promise((resolve) => {
        release = resolve;
      }),
    );

    const first = background.onSaveClick({ ...CLICK, srcUrl: slowUrl });
    await background.onSaveClick(CLICK);
    release();
    await first;

    expect(browser.shown).toHaveLength(1);
    expect(await background.api.getSave(shownId())).toMatchObject({ image: { width: 20, height: 20 } });
    expect(await background.cleanUpSaves()).toBe(0);
  });

  it('EXT-IMG-2, 4: remembers the choices for the next popup', async () => {
    const { background, browser, shownId } = await setUp();
    browser.frames.set(0, { viewport: { width: 1000, height: 800 }, file: dataUrl(testImage('png', 10, 10)) });
    await background.onSaveClick(CLICK);
    await background.api.saveImage({
      id: shownId(),
      choice: { kind: 'collection', id: 'c-2', name: 'Mountains' },
      mode: 'original',
    });

    await background.onSaveClick(CLICK);

    expect(await background.api.getSave(shownId())).toMatchObject({
      mode: 'original',
      collections: { selected: { kind: 'collection', id: 'c-2' } },
    });
  });

  it('reads the image from the background when the page cannot', async () => {
    const { background, browser, shownId } = await setUp();
    browser.fetchable.set(IMAGE, testImage('jpeg', 800, 600));

    await background.onSaveClick(CLICK);

    expect(browser.calls).toContain(`fetchImage ${IMAGE}`);
    expect(await background.api.getSave(shownId())).toMatchObject({ image: { width: 800, height: 600 } });
  });

  it('opens the settings when not connected', async () => {
    const { background, browser } = await setUp({ connected: false });

    await background.onSaveClick(CLICK);

    expect(browser.calls).toEqual(['openSettings']);
    expect(browser.shown).toEqual([]);
  });

  it('cancels when the popup closes (page closed or left): nothing can be saved then', async () => {
    const { background, browser, shownId } = await setUp();
    browser.frames.set(0, { viewport: { width: 1000, height: 800 }, file: dataUrl(testImage('png', 10, 10)) });
    await background.onSaveClick(CLICK);
    const id = shownId();

    await background.onPopupClosed(id);

    expect(await background.api.getSave(id)).toBeNull();
    expect(await background.api.saveImage({ id, choice: { kind: 'unsorted' }, mode: 'original' })).toEqual({
      kind: 'gone',
    });
    expect(uploads).toEqual([]);
  });

  it('cancels the save when the popup cannot be shown', async () => {
    const { background, browser } = await setUp();
    browser.showWorks = false;
    browser.frames.set(0, { viewport: { width: 1000, height: 800 }, file: dataUrl(testImage('png', 10, 10)) });

    await background.onSaveClick(CLICK);

    expect(await background.api.getSave(browser.shown[0]?.message.save ?? '')).toBeNull();
  });
});

describe('EXT-IMG-5: a screenshot when the image is blocked', () => {
  it('cuts the image out of the capture taken before the popup, at the screen density', async () => {
    const { background, images, shownId } = await setUp();

    await background.onSaveClick(CLICK);

    expect(images.crops).toEqual([{ x: 200, y: 100, width: 400, height: 200 }]);
    expect(await background.api.getSave(shownId())).toMatchObject({
      image: { screenshot: 'blocked', width: 400, height: 200 },
      modeSwitch: true,
      canGetOriginal: true,
    });
    // EXT-IMG-4: the screenshot follows the switch.
    await background.api.saveImage({ id: shownId(), choice: { kind: 'unsorted' }, mode: 'compressed' });
    expect(uploads[0]?.query).toMatchObject({ screenshot: 'true', mode: 'compressed', fileName: 'screenshot.png' });
  });

  it('screenshots an SVG without offering the original', async () => {
    const { background, browser, shownId } = await setUp();
    browser.frames.set(0, {
      ...browser.frames.get(0),
      viewport: { width: 1000, height: 800 },
      file: dataUrl(testImage('svg', 0, 0)),
    });

    await background.onSaveClick(CLICK);

    expect(await background.api.getSave(shownId())).toMatchObject({
      image: { screenshot: 'unsupported' },
      canGetOriginal: false,
    });
  });

  it('"Get the original" opens the window; once allowed, the original replaces the screenshot', async () => {
    const { background, browser, shownId } = await setUp();
    await background.onSaveClick(CLICK);
    const screenshotId = shownId();

    await background.api.getOriginal(screenshotId);
    expect(browser.calls).toContain(`openPermissionWindow ${screenshotId}`);

    expect(await background.api.allowOriginal(screenshotId)).toBe('still-blocked');

    browser.fetchable.set(IMAGE, testImage('jpeg', 1600, 2160));
    expect(await background.api.allowOriginal(screenshotId)).toBe('replaced');
    const originalId = shownId();
    expect(originalId).not.toBe(screenshotId);
    expect(browser.shown.at(-1)).toEqual({ tabId: 7, message: { type: 'magnest:show-save', save: originalId } });
    expect(await background.api.getSave(originalId)).toMatchObject({ image: { width: 1600, format: 'jpeg' } });
    expect(await background.api.getSave(screenshotId)).toBeNull();
    expect(await background.api.allowOriginal(screenshotId)).toBe('gone');
  });

  it('EXT-IMG-1: an image in a frame of another site: a screenshot of the frame area', async () => {
    const { background, browser, images } = await setUp();
    browser.frames.set(3, undefined);
    browser.top = { viewport: { width: 1000, height: 800 }, frame: { x: 300, y: 200, width: 320, height: 240 } };

    await background.onSaveClick({ ...CLICK, frameId: 3, frameUrl: 'https://ads.example/frame' });

    expect(images.crops).toEqual([{ x: 600, y: 400, width: 640, height: 480 }]);
  });

  it('EXT-IMG-1: cannot save from a frame whose place is unknown', async () => {
    const { background, browser, shownId } = await setUp();
    browser.frames.set(3, undefined);

    await background.onSaveClick({ ...CLICK, frameId: 3, frameUrl: 'https://ads.example/frame' });

    expect(browser.shown).toEqual([{ tabId: 7, message: { type: 'magnest:show-save' } }]);
    expect(shownId()).toBe('');
  });
});

describe('EXT-IMG-1: pages where extensions cannot run', () => {
  it('opens the toolbar popup with a notice, shown once', async () => {
    const { background, browser } = await setUp();
    browser.frames.set(0, undefined);

    await background.onSaveClick(CLICK);

    expect(browser.calls).toEqual(['openToolbarPopup']);
    expect(await background.api.takeToolbarNotice()).toBe('cannot-save-here');
    expect(await background.api.takeToolbarNotice()).toBeNull();
  });
});

describe('cleaning up', () => {
  it('removes pending saves nobody finished', async () => {
    const { background } = await setUp();
    expect(await background.cleanUpSaves()).toBe(0);
  });
});

describe('EXT-IMG-4: compression settings from the server (API 1.2.0)', () => {
  beforeEach(() => {
    server.use(
      coreApi(ORIGIN).serverInfo(
        serverInfo({ apiVersion: '1.5.0', identity: { algorithm: 'ed25519', publicKey: key.publicKey } }),
      ),
      coreApi(ORIGIN).saveOptions({ compression: { maxSide: 1080, quality: 90 }, originalsAllowed: false }),
      coreApi(ORIGIN).uploadImage({ kind: 'saved', storedAs: 'compressed' }, uploads),
    );
  });

  it('shows the size and quality without a switch while originals are off, and saves compressed', async () => {
    const { background, browser, shownId } = await setUp();
    browser.frames.set(0, {
      ...browser.frames.get(0),
      viewport: { width: 1000, height: 800 },
      file: dataUrl(testImage('jpeg', 1600, 2160, 5000)),
    });

    await background.onSaveClick(CLICK);

    expect(await background.api.getSave(shownId())).toMatchObject({
      kind: 'ready',
      mode: 'compressed',
      modeSwitch: false,
      originalsAllowed: false,
      compression: { maxSide: 1080, quality: 90 },
    });
    const outcome = await background.api.saveImage({ id: shownId(), choice: { kind: 'unsorted' }, mode: 'original' });
    expect(outcome).toMatchObject({ kind: 'saved' });
    expect(outcome).not.toHaveProperty('compressedByServer');
    expect(uploads[0]?.query).toMatchObject({ mode: 'compressed' });
  });
});

describe('EXT-IMG-2, CORE-SEC-9: sections through the background (API 1.5.0)', () => {
  const mountains = { kind: 'collection', id: 'c-2', name: 'Mountains' } as const;
  const all = Array.from({ length: 200 }, (_, i) => section('c-2', `s-${String(i)}`, `Section ${String(i)}`));

  beforeEach(() => {
    server.use(
      coreApi(ORIGIN).serverInfo(
        serverInfo({ apiVersion: '1.5.0', identity: { algorithm: 'ed25519', publicKey: key.publicKey } }),
      ),
      coreApi(ORIGIN).saveOptions(),
      coreApi(ORIGIN).sections('c-2', all),
    );
  });

  it('loads all 200 sections in two pages and saves into the chosen one', async () => {
    const queries: Record<string, string>[] = [];
    server.use(coreApi(ORIGIN).sections('c-2', all, queries));
    const { background, shownId } = await setUp();
    await background.onSaveClick(CLICK);
    const saveId = shownId();

    const answer = await background.api.getSections({ saveId, collectionId: 'c-2' });

    expect(answer.kind === 'sections' && answer.sections).toHaveLength(200);
    expect(queries).toEqual([{ limit: '100' }, { limit: '100', after: '100' }]);
    const chosen = { id: 's-150', name: 'Section 150', collectionId: 'c-2' };
    expect(
      await background.api.saveImage({ id: saveId, choice: mountains, mode: 'compressed', section: chosen }),
    ).toMatchObject({ kind: 'saved', section: 'Section 150' });
    expect(uploads[0]?.query).toMatchObject({ collectionId: 'c-2', sectionId: 's-150' });
  });

  it('a section deleted while the popup is open: saved into the collection once, with the same key', async () => {
    const { background, shownId } = await setUp();
    await background.onSaveClick(CLICK);
    server.use(
      http.post(
        `${ORIGIN}/api/v1/images`,
        async ({ request }) => {
          uploads.push({
            query: Object.fromEntries(new URL(request.url).searchParams),
            idempotencyKey: request.headers.get('idempotency-key'),
            contentType: request.headers.get('content-type'),
            authorization: request.headers.get('authorization'),
            body: new Uint8Array(await request.arrayBuffer()),
          });
          return problemResponse(404, 'content.section-not-found');
        },
        { once: true },
      ),
    );

    const outcome = await background.api.saveImage({
      id: shownId(),
      choice: mountains,
      mode: 'compressed',
      section: { id: 's-1', name: 'Peaks', collectionId: 'c-2' },
    });

    expect(outcome).toMatchObject({ kind: 'saved', target: mountains, sectionGone: 'Peaks' });
    expect(uploads.map((upload) => upload.query['sectionId'])).toEqual(['s-1', undefined]);
    expect(uploads[1]?.idempotencyKey).toBe(uploads[0]?.idempotencyKey);
    expect(uploads[1]?.query['collectionId']).toBe('c-2');
  });

  it('answers nothing for a save that is not open, and never sends the token to the page', async () => {
    const { background } = await setUp();

    expect(await background.api.getSections({ saveId: 'gone', collectionId: 'c-2' })).toEqual({ kind: 'none' });
    expect(JSON.stringify(await background.api.getSections({ saveId: 'gone', collectionId: 'c-2' }))).not.toContain(
      'mgn_',
    );
  });
});
