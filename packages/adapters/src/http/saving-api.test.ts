import { coreApi, problemResponse, section, type UploadRecord } from '@magnest-ext/testing';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { HttpSavingApi } from './saving-api';

const origin = 'http://nas:8080';
const server = setupServer();
const api = new HttpSavingApi();
const KEY = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

describe('EXT-IMG-2: collections', () => {
  it('lists the names', async () => {
    server.use(coreApi(origin).collectionNames([{ id: 'c-1', name: 'Mountains' }]));

    expect(await api.listNames(origin, 'mgn_token')).toEqual({ ok: true, value: [{ id: 'c-1', name: 'Mountains' }] });
  });

  it('CORE-HID-5: keeps the mark of hidden collections (API 1.5.0); anything but true counts as shown', async () => {
    server.use(
      http.get(`${origin}/api/v1/collection-names`, () =>
        HttpResponse.json([
          { id: 'c-1', name: 'Memes', hidden: true },
          { id: 'c-2', name: 'Mountains' },
          { id: 'c-3', name: 'Odd', hidden: 'yes' },
        ]),
      ),
    );

    expect(await api.listNames(origin, 't')).toEqual({
      ok: true,
      value: [
        { id: 'c-1', name: 'Memes', hidden: true },
        { id: 'c-2', name: 'Mountains' },
        { id: 'c-3', name: 'Odd' },
      ],
    });
  });

  it('is signed out for an ended token, failed for a broken answer, no answer when unreachable', async () => {
    server.use(coreApi(origin).collectionNames({ status: 401, code: 'auth.token-invalid' }));
    expect(await api.listNames(origin, 't')).toEqual({ ok: false, problem: 'token-invalid' });

    server.use(http.get(`${origin}/api/v1/collection-names`, () => HttpResponse.json([{ id: 1 }])));
    expect(await api.listNames(origin, 't')).toEqual({ ok: false, problem: 'failed' });

    server.use(http.get(`${origin}/api/v1/collection-names`, () => HttpResponse.error()));
    expect(await api.listNames(origin, 't')).toEqual({ ok: false, problem: 'no-answer' });
  });

  it('creates a collection with the token', async () => {
    const requests: unknown[] = [];
    server.use(coreApi(origin).createCollection(undefined, requests));

    expect(await api.create(origin, 'mgn_token', 'Lakes')).toEqual({
      ok: true,
      value: { id: '00000000-0000-4000-8000-0000000000c1', name: 'Lakes' },
    });
    expect(requests).toEqual([{ name: 'Lakes', authorization: 'Bearer mgn_token' }]);
  });

  it.each([
    [422, 'content.collection-name-invalid', 'name-invalid'],
    [422, 'content.collection-name-reserved', 'name-reserved'],
    [409, 'content.collection-name-taken', 'name-taken'],
    [401, 'auth.token-invalid', 'token-invalid'],
    [500, 'internal', 'failed'],
  ] as const)('maps %s %s when creating', async (status, code, problem) => {
    server.use(coreApi(origin).createCollection({ status, code }));

    expect(await api.create(origin, 't', 'x')).toEqual({ ok: false, problem });
  });
});

describe('EXT-IMG-7: limits', () => {
  it('reads the limits', async () => {
    server.use(coreApi(origin).imageLimits({ maxFileSize: 10, maxPixels: 20 }));

    expect(await api.read(origin, 't')).toEqual({ ok: true, value: { maxFileSize: 10, maxPixels: 20 } });
  });

  it('refuses limits that are not numbers', async () => {
    server.use(http.get(`${origin}/api/v1/images/limits`, () => HttpResponse.json({ maxFileSize: 'x' })));

    expect(await api.read(origin, 't')).toEqual({ ok: false, problem: 'failed' });
  });
});

describe('EXT-IMG-4, 7: save options (API 1.2.0)', () => {
  it('reads the limits, the size and quality, and whether originals are allowed', async () => {
    server.use(coreApi(origin).saveOptions({ compression: { maxSide: 1280, quality: 90 }, originalsAllowed: false }));

    expect(await api.readOptions(origin, 't')).toEqual({
      ok: true,
      value: {
        limits: { maxFileSize: 35_000_000, maxPixels: 100_000_000 },
        compression: { maxSide: 1280, quality: 90 },
        originalsAllowed: false,
      },
    });
  });

  it('is signed out for an ended token, failed for a broken answer, no answer when unreachable', async () => {
    server.use(coreApi(origin).saveOptions({ status: 401, code: 'auth.token-invalid' }));
    expect(await api.readOptions(origin, 't')).toEqual({ ok: false, problem: 'token-invalid' });

    server.use(coreApi(origin).saveOptions({ status: 500, code: 'internal' }));
    expect(await api.readOptions(origin, 't')).toEqual({ ok: false, problem: 'failed' });

    server.use(
      http.get(`${origin}/api/v1/images/save-options`, () => HttpResponse.json({ limits: { maxFileSize: 1 } })),
    );
    expect(await api.readOptions(origin, 't')).toEqual({ ok: false, problem: 'failed' });

    server.use(http.get(`${origin}/api/v1/images/save-options`, () => HttpResponse.error()));
    expect(await api.readOptions(origin, 't')).toEqual({ ok: false, problem: 'no-answer' });
  });
});

describe('EXT-IMG-2, CORE-SEC-9: sections (API 1.5.0)', () => {
  it('reads one page with the largest limit, and the cursor of the next', async () => {
    const queries: Record<string, string>[] = [];
    const all = Array.from({ length: 150 }, (_, i) => section('c-2', `s-${String(i)}`, `Section ${String(i)}`));
    server.use(coreApi(origin).sections('c-2', all, queries));

    const first = await api.listSections(origin, 't', 'c-2');
    expect(first).toMatchObject({ ok: true, value: { next: '100' } });
    expect(first.ok && first.value.sections[0]).toEqual({ id: 's-0', name: 'Section 0', collectionId: 'c-2' });
    expect(first.ok && first.value.sections).toHaveLength(100);

    const second = await api.listSections(origin, 't', 'c-2', '100');
    expect(second.ok && second.value.sections).toHaveLength(50);
    expect(second.ok && second.value.next).toBeUndefined();
    expect(queries).toEqual([{ limit: '100' }, { limit: '100', after: '100' }]);
  });

  it('names a deleted collection, a stale cursor, an ended token, a broken answer and no answer', async () => {
    server.use(coreApi(origin).sections('c-2', { status: 404, code: 'content.collection-not-found' }));
    expect(await api.listSections(origin, 't', 'c-2')).toEqual({ ok: false, problem: 'collection-not-found' });

    server.use(coreApi(origin).sections('c-2', { status: 400, code: 'paging.cursor-invalid' }));
    expect(await api.listSections(origin, 't', 'c-2', 'x')).toEqual({ ok: false, problem: 'cursor-invalid' });

    server.use(coreApi(origin).sections('c-2', { status: 401, code: 'auth.token-invalid' }));
    expect(await api.listSections(origin, 't', 'c-2')).toEqual({ ok: false, problem: 'token-invalid' });

    server.use(http.get(`${origin}/api/v1/collections/c-2/sections`, () => HttpResponse.json({ items: [{ id: 1 }] })));
    expect(await api.listSections(origin, 't', 'c-2')).toEqual({ ok: false, problem: 'failed' });

    server.use(http.get(`${origin}/api/v1/collections/c-2/sections`, () => HttpResponse.error()));
    expect(await api.listSections(origin, 't', 'c-2')).toEqual({ ok: false, problem: 'no-answer' });
  });
});

describe('EXT-IMG-1, 5, 6: upload', () => {
  const request = {
    mode: 'compressed',
    collectionId: 'c-1',
    duplicates: 'hold',
    fileName: 'Lake at dawn.jpg',
    sourceUrl: 'https://photos.example/lake?x=1&y=2',
    screenshot: false,
    idempotencyKey: KEY,
  } as const;
  const bytes = Uint8Array.from([0xff, 0xd8, 0xff, 1, 2, 3]);

  it('sends the file as raw bytes with the choices, the key and the token', async () => {
    const uploads: UploadRecord[] = [];
    server.use(coreApi(origin).uploadImage({ kind: 'saved' }, uploads));

    expect(await api.upload(origin, 'mgn_token', request, bytes)).toEqual({
      kind: 'saved',
      itemId: '00000000-0000-4000-8000-0000000000a1',
    });
    expect(uploads).toEqual([
      {
        query: {
          mode: 'compressed',
          collectionId: 'c-1',
          duplicates: 'hold',
          fileName: 'Lake at dawn.jpg',
          sourceUrl: 'https://photos.example/lake?x=1&y=2',
          screenshot: 'false',
        },
        idempotencyKey: KEY,
        contentType: 'application/octet-stream',
        authorization: 'Bearer mgn_token',
        body: bytes,
      },
    ]);
  });

  it('leaves out the collection and the source when there are none, and marks a screenshot', async () => {
    const uploads: UploadRecord[] = [];
    server.use(coreApi(origin).uploadImage({ kind: 'saved' }, uploads));
    const { collectionId, sourceUrl, ...rest } = request;

    await api.upload(origin, 't', { ...rest, screenshot: true, duplicates: 'save' }, bytes);

    expect(uploads[0]?.query).toEqual({
      mode: 'compressed',
      duplicates: 'save',
      fileName: 'Lake at dawn.jpg',
      screenshot: 'true',
    });
  });

  it('reads how the server stored the image (API 1.2.0), and ignores an unknown value', async () => {
    server.use(coreApi(origin).uploadImage({ kind: 'saved', storedAs: 'compressed' }));
    expect(await api.upload(origin, 't', request, bytes)).toMatchObject({ kind: 'saved', storedAs: 'compressed' });

    server.use(
      http.post(`${origin}/api/v1/images`, () =>
        HttpResponse.json({ item: { id: 'i-1' }, storedAs: 'squeezed' }, { status: 201 }),
      ),
    );
    expect(await api.upload(origin, 't', request, bytes)).toEqual({ kind: 'saved', itemId: 'i-1' });
  });

  it('sends the section, and names a section that is gone', async () => {
    const uploads: UploadRecord[] = [];
    server.use(coreApi(origin).uploadImage({ status: 404, code: 'content.section-not-found' }, uploads));

    expect(await api.upload(origin, 't', { ...request, sectionId: 's-1' }, bytes)).toEqual({
      kind: 'problem',
      problem: 'section-not-found',
    });
    expect(uploads[0]?.query).toMatchObject({ collectionId: 'c-1', sectionId: 's-1' });
  });

  it('reads a duplicate', async () => {
    server.use(coreApi(origin).uploadImage({ kind: 'duplicate', itemId: 'old-7' }));

    expect(await api.upload(origin, 't', request, bytes)).toEqual({ kind: 'duplicate', itemId: 'old-7' });
  });

  it('CORE-HID-5: reads the hidden collection of a duplicate hidden from the library (API 1.5.0)', async () => {
    server.use(coreApi(origin).uploadImage({ kind: 'duplicate', itemId: 'old-7', collectionId: 'c-9' }));

    expect(await api.upload(origin, 't', request, bytes)).toEqual({
      kind: 'duplicate',
      itemId: 'old-7',
      collectionId: 'c-9',
    });
  });

  it.each([
    [401, 'auth.token-invalid', 'token-invalid'],
    [409, 'storage.disk-full', 'disk-full'],
    [422, 'storage.image-too-large', 'too-large'],
    [422, 'storage.image-too-many-pixels', 'too-large'],
    [422, 'storage.image-unsupported', 'unsupported'],
    [422, 'storage.image-heic', 'unsupported'],
    [422, 'storage.image-unreadable', 'unreadable'],
    [404, 'content.collection-not-found', 'collection-not-found'],
    [503, 'updates.update-in-progress', 'updating'],
    [409, 'content.upload-in-progress', 'in-progress'],
    [503, 'unavailable', 'failed'],
  ] as const)('maps %s %s', async (status, code, problem) => {
    server.use(coreApi(origin).uploadImage({ status, code }));

    expect(await api.upload(origin, 't', request, bytes)).toEqual({ kind: 'problem', problem });
  });

  it('has no answer when the server cannot be reached, and failed for an unreadable answer', async () => {
    server.use(http.post(`${origin}/api/v1/images`, () => HttpResponse.error()));
    expect(await api.upload(origin, 't', request, bytes)).toEqual({ kind: 'problem', problem: 'no-answer' });

    server.use(http.post(`${origin}/api/v1/images`, () => HttpResponse.json({}, { status: 201 })));
    expect(await api.upload(origin, 't', request, bytes)).toEqual({ kind: 'problem', problem: 'failed' });

    server.use(http.post(`${origin}/api/v1/images`, () => problemResponse(400, 'content.idempotency-key-invalid')));
    expect(await api.upload(origin, 't', request, bytes)).toEqual({ kind: 'problem', problem: 'failed' });
  });
});
