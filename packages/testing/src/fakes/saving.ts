import type {
  CallProblem,
  CallResult,
  CollectionName,
  CollectionsApi,
  CreateCollectionResult,
  ImageLimits,
  ImageLimitsReader,
  ImageTools,
  ImageUploader,
  PendingSave,
  PendingSaveStore,
  Rect,
  SavePreferences,
  SaveOptions,
  SaveOptionsReader,
  SavePreferencesStore,
  SectionChoice,
  SectionsApi,
  SectionsPageResult,
  UploadRequest,
  UploadResult,
} from '@magnest-ext/core';

/**
 * The server's collections, limits and save options for one test; `problem` makes every call fail,
 * `optionsProblem` only the save options.
 */
export class FakeCollectionsApi implements CollectionsApi, ImageLimitsReader, SaveOptionsReader {
  names: CollectionName[] = [];
  limits: ImageLimits = { maxFileSize: 35_000_000, maxPixels: 100_000_000 };
  compression = { maxSide: 1024, quality: 95 };
  originalsAllowed = true;
  problem: CallProblem | undefined;
  optionsProblem: CallProblem | undefined;
  createProblem: Exclude<CreateCollectionResult, { ok: true }>['problem'] | undefined;
  readonly created: string[] = [];

  listNames(): Promise<CallResult<readonly CollectionName[]>> {
    return Promise.resolve(this.problem ? { ok: false, problem: this.problem } : { ok: true, value: this.names });
  }

  read(): Promise<CallResult<ImageLimits>> {
    return Promise.resolve(this.problem ? { ok: false, problem: this.problem } : { ok: true, value: this.limits });
  }

  readOptions(): Promise<CallResult<SaveOptions>> {
    const problem = this.optionsProblem ?? this.problem;
    if (problem) return Promise.resolve({ ok: false, problem });
    const { limits, compression, originalsAllowed } = this;
    return Promise.resolve({ ok: true, value: { limits, compression, originalsAllowed } });
  }

  create(_origin: string, _token: string, name: string): Promise<CreateCollectionResult> {
    const problem = this.createProblem ?? this.problem;
    if (problem) return Promise.resolve({ ok: false, problem });
    const collection = { id: `new-${String(this.created.length + 1)}`, name };
    this.created.push(name);
    this.names = [collection, ...this.names];
    return Promise.resolve({ ok: true, value: collection });
  }
}

/**
 * The sections of each collection (newest first), in pages of `pageSize` with numeric cursors, like the server.
 * `problem` fails every call; `failAfterPages` fails the page after that many; `staleCursorOnce` answers
 * `cursor-invalid` once for the first cursor sent. Records each call.
 */
export class FakeSectionsApi implements SectionsApi {
  readonly byCollection = new Map<string, SectionChoice[]>();
  readonly calls: { collectionId: string; after: string | undefined }[] = [];
  pageSize = 100;
  problem: Exclude<SectionsPageResult, { ok: true }>['problem'] | undefined;
  failAfterPages: number | undefined;
  staleCursorOnce = false;

  /** Gives `collectionId` sections named by `names`, ids `<collectionId>-s<n>`. */
  add(collectionId: string, ...names: string[]): SectionChoice[] {
    const sections = names.map((name, i) => ({ id: `${collectionId}-s${String(i + 1)}`, name, collectionId }));
    this.byCollection.set(collectionId, sections);
    return sections;
  }

  listSections(_origin: string, _token: string, collectionId: string, after?: string): Promise<SectionsPageResult> {
    this.calls.push({ collectionId, after });
    if (this.problem) return Promise.resolve({ ok: false, problem: this.problem });
    if (this.failAfterPages !== undefined && this.calls.length > this.failAfterPages)
      return Promise.resolve({ ok: false, problem: 'failed' });
    if (after !== undefined && this.staleCursorOnce) {
      this.staleCursorOnce = false;
      return Promise.resolve({ ok: false, problem: 'cursor-invalid' });
    }
    const all = this.byCollection.get(collectionId);
    if (!all) return Promise.resolve({ ok: false, problem: 'collection-not-found' });
    const start = after === undefined ? 0 : Number(after);
    const end = start + this.pageSize;
    const sections = all.slice(start, end);
    return Promise.resolve({ ok: true, value: end < all.length ? { sections, next: String(end) } : { sections } });
  }
}

/** Records uploads; answers like the server, including idempotency (a repeated key gets the first answer). */
export class FakeImageUploader implements ImageUploader {
  readonly uploads: { origin: string; token: string; request: UploadRequest; bytes: Uint8Array }[] = [];
  /** The next answers, in order; then "saved". */
  answers: UploadResult[] = [];

  upload(origin: string, token: string, request: UploadRequest, bytes: Uint8Array): Promise<UploadResult> {
    this.uploads.push({ origin, token, request, bytes });
    return Promise.resolve(this.answers.shift() ?? { kind: 'saved', itemId: `item-${String(this.uploads.length)}` });
  }
}

export class FakePendingSaveStore implements PendingSaveStore {
  readonly saves = new Map<string, { save: PendingSave; bytes?: Uint8Array }>();

  put(save: PendingSave, bytes?: Uint8Array): Promise<void> {
    this.saves.set(save.id, bytes ? { save, bytes } : { save });
    return Promise.resolve();
  }

  update(save: PendingSave): Promise<void> {
    const current = this.saves.get(save.id);
    if (current) this.saves.set(save.id, { ...current, save });
    return Promise.resolve();
  }

  get(id: string) {
    return Promise.resolve(this.saves.get(id));
  }

  delete(id: string): Promise<void> {
    this.saves.delete(id);
    return Promise.resolve();
  }

  list(): Promise<readonly PendingSave[]> {
    return Promise.resolve([...this.saves.values()].map((entry) => entry.save));
  }
}

export class FakeSavePreferencesStore implements SavePreferencesStore {
  readonly byServer = new Map<string, SavePreferences>();

  load(serverKey: string): Promise<SavePreferences> {
    return Promise.resolve(this.byServer.get(serverKey) ?? {});
  }

  save(serverKey: string, preferences: SavePreferences): Promise<void> {
    this.byServer.set(serverKey, preferences);
    return Promise.resolve();
  }
}

/**
 * Image tools for unit tests: a "decodable" image is any savable test image made by `testImage`, which carries its
 * size after the format's magic bytes. Real decoding is tested with OffscreenCanvas in the adapters.
 */
export class FakeImageTools implements ImageTools {
  readonly crops: Rect[] = [];

  dimensions(bytes: Uint8Array): Promise<{ width: number; height: number } | undefined> {
    return Promise.resolve(sizeOf(bytes));
  }

  preview(bytes: Uint8Array): Promise<string | undefined> {
    return Promise.resolve(sizeOf(bytes) ? 'data:image/png;base64,preview' : undefined);
  }

  crop(_capture: Uint8Array, area: Rect): Promise<Uint8Array | undefined> {
    this.crops.push(area);
    return Promise.resolve(testImage('png', area.width, area.height));
  }
}

const MAGIC = {
  jpeg: [0xff, 0xd8, 0xff, 0xe0],
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  svg: Array.from('<svg xmlns="http://www.w3.org/2000/svg">', (c) => c.charCodeAt(0)),
} as const;

/** A fake image file: magic bytes, then `w×h;` in ASCII, padded to `bytes` when given. */
export function testImage(format: keyof typeof MAGIC, width: number, height: number, bytes = 0): Uint8Array {
  const head = [...MAGIC[format], ...Array.from(`|${String(width)}x${String(height)};`, (c) => c.charCodeAt(0))];
  const data = new Uint8Array(Math.max(bytes, head.length));
  data.set(head);
  return data;
}

function sizeOf(bytes: Uint8Array): { width: number; height: number } | undefined {
  const text = String.fromCharCode(...bytes.subarray(0, 80));
  if (text.startsWith('<svg')) return undefined;
  const match = /\|(\d+)x(\d+);/.exec(text);
  return match ? { width: Number(match[1]), height: Number(match[2]) } : undefined;
}
