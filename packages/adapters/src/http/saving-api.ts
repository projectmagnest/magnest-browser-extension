import {
  SECTION_PAGE_LIMIT,
  type CallProblem,
  type CallResult,
  type CollectionName,
  type CollectionsApi,
  type CreateCollectionResult,
  type ImageLimits,
  type ImageLimitsReader,
  type ImageUploader,
  type SaveOptions,
  type SaveOptionsReader,
  type SectionsApi,
  type SectionsPageResult,
  type UploadProblem,
  type UploadRequest,
  type UploadResult,
} from '@magnest-ext/core';
import { bearer, problemCode, TOKEN_TIMEOUT_MS, trackedClient } from './requests';

/** An upload sends the whole image; a slow home connection may need this long for a large one. */
export const UPLOAD_TIMEOUT_MS = 120_000;

type Client = ReturnType<typeof trackedClient>['client'];

/**
 * What an app token may do with magnest-core's collections and images (`collections:read`, `images:write`):
 * `GET /api/v1/collection-names`, `POST /api/v1/collections`, `GET /api/v1/images/limits` (below API 1.2.0),
 * `GET /api/v1/images/save-options` (1.2.0), `GET /api/v1/collections/{id}/sections` (1.5.0) and `POST /api/v1/images`.
 * The token goes only in the `Authorization` header; requests carry no cookies (`trackedClient`).
 */
export class HttpSavingApi implements CollectionsApi, ImageLimitsReader, SaveOptionsReader, SectionsApi, ImageUploader {
  constructor(private readonly fetchFn: typeof fetch = (...args) => fetch(...args)) {}

  listNames(origin: string, token: string): Promise<CallResult<readonly CollectionName[]>> {
    return this.call(origin, async (client) => {
      const { data, response } = await client.GET('/api/v1/collection-names', {
        headers: bearer(token),
        signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
      });
      if (!data) return { ok: false, problem: callProblem(response.status) };
      if (!Array.isArray(data) || !data.every(isCollectionName)) return { ok: false, problem: 'failed' };
      // `hidden` (API 1.5.0) only when true; anything else counts as shown.
      return {
        ok: true,
        value: data.map(({ id, name, hidden }) => ({
          id,
          name,
          ...(hidden === true ? { hidden: true as const } : {}),
        })),
      };
    });
  }

  create(origin: string, token: string, name: string): Promise<CreateCollectionResult> {
    return this.call(origin, async (client): Promise<CreateCollectionResult> => {
      const { data, error, response } = await client.POST('/api/v1/collections', {
        headers: bearer(token),
        body: { name },
        signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
      });
      if (data) return isCollectionName(data) ? { ok: true, value: { id: data.id, name: data.name } } : failed();
      switch (problemCode(error)) {
        case 'content.collection-name-invalid':
          return { ok: false, problem: 'name-invalid' };
        case 'content.collection-name-reserved':
          return { ok: false, problem: 'name-reserved' };
        case 'content.collection-name-taken':
          return { ok: false, problem: 'name-taken' };
        default:
          return { ok: false, problem: callProblem(response.status) };
      }
    });
  }

  read(origin: string, token: string): Promise<CallResult<ImageLimits>> {
    return this.call(origin, async (client) => {
      const { data, response } = await client.GET('/api/v1/images/limits', {
        headers: bearer(token),
        signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
      });
      if (!data) return { ok: false, problem: callProblem(response.status) };
      if (!isCount(data.maxFileSize) || !isCount(data.maxPixels)) return failed();
      return { ok: true, value: { maxFileSize: data.maxFileSize, maxPixels: data.maxPixels } };
    });
  }

  readOptions(origin: string, token: string): Promise<CallResult<SaveOptions>> {
    return this.call(origin, async (client): Promise<CallResult<SaveOptions>> => {
      const { data, response } = await client.GET('/api/v1/images/save-options', {
        headers: bearer(token),
        signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
      });
      if (!data) return { ok: false, problem: callProblem(response.status) };
      const { limits, compression, originalsAllowed } = data as Partial<typeof data>;
      if (
        !isCount(limits?.maxFileSize) ||
        !isCount(limits.maxPixels) ||
        !isCount(compression?.maxSide) ||
        !isCount(compression.quality) ||
        typeof originalsAllowed !== 'boolean'
      )
        return failed();
      return {
        ok: true,
        value: {
          limits: { maxFileSize: limits.maxFileSize, maxPixels: limits.maxPixels },
          compression: { maxSide: compression.maxSide, quality: compression.quality },
          originalsAllowed,
        },
      };
    });
  }

  listSections(origin: string, token: string, collectionId: string, after?: string): Promise<SectionsPageResult> {
    return this.call(origin, async (client): Promise<SectionsPageResult> => {
      const { data, error, response } = await client.GET('/api/v1/collections/{collectionId}/sections', {
        params: {
          path: { collectionId },
          query: { limit: SECTION_PAGE_LIMIT, ...(after === undefined ? {} : { after }) },
        },
        headers: bearer(token),
        signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
      });
      if (!data) {
        switch (problemCode(error)) {
          case 'content.collection-not-found':
            return { ok: false, problem: 'collection-not-found' };
          case 'paging.cursor-invalid':
            return { ok: false, problem: 'cursor-invalid' };
          default:
            return { ok: false, problem: callProblem(response.status) };
        }
      }
      const items: unknown = data.items;
      if (!Array.isArray(items) || !items.every(isSection)) return failed();
      const sections = items.map(({ id, name, collectionId: of }) => ({ id, name, collectionId: of }));
      const next = typeof data.nextCursor === 'string' && data.nextCursor !== '' ? data.nextCursor : undefined;
      return { ok: true, value: next === undefined ? { sections } : { sections, next } };
    });
  }

  async upload(origin: string, token: string, request: UploadRequest, bytes: Uint8Array): Promise<UploadResult> {
    const result = await this.call(
      origin,
      async (client): Promise<UploadResult | { ok: false; problem: CallProblem }> => {
        const { data, error, response } = await client.POST('/api/v1/images', {
          params: {
            query: {
              mode: request.mode,
              duplicates: request.duplicates,
              fileName: request.fileName,
              screenshot: request.screenshot,
              ...(request.collectionId === undefined ? {} : { collectionId: request.collectionId }),
              ...(request.sectionId === undefined ? {} : { sectionId: request.sectionId }),
              ...(request.sourceUrl === undefined ? {} : { sourceUrl: request.sourceUrl }),
            },
            header: { 'Idempotency-Key': request.idempotencyKey },
          },
          headers: { ...bearer(token), 'Content-Type': 'application/octet-stream' },
          // The generated type says string (OpenAPI `format: binary`); the file is sent as raw bytes.
          body: bytes as unknown as string,
          bodySerializer: (body: unknown) => body as BodyInit,
          signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
        });
        if (data) {
          if (response.status === 201 && typeof data.item?.id === 'string') {
            const storedAs = data.storedAs === 'original' || data.storedAs === 'compressed' ? data.storedAs : undefined;
            return { kind: 'saved', itemId: data.item.id, ...(storedAs ? { storedAs } : {}) };
          }
          const duplicate = data.duplicateOf;
          if (typeof duplicate?.itemId === 'string') {
            // `collectionId` (API 1.5.0) comes only for an image hidden from the library.
            const hiddenIn = typeof duplicate.collectionId === 'string' ? duplicate.collectionId : undefined;
            return {
              kind: 'duplicate',
              itemId: duplicate.itemId,
              ...(hiddenIn === undefined ? {} : { collectionId: hiddenIn }),
            };
          }
          return { kind: 'problem', problem: 'failed' };
        }
        return { kind: 'problem', problem: uploadProblem(response.status, error) };
      },
    );
    return 'kind' in result ? result : { kind: 'problem', problem: result.problem };
  }

  private async call<T>(
    origin: string,
    run: (client: Client) => Promise<T | { ok: false; problem: CallProblem }>,
  ): Promise<T | { ok: false; problem: CallProblem }> {
    const { client, answered } = trackedClient(this.fetchFn, origin);
    try {
      return await run(client);
    } catch {
      return { ok: false, problem: answered() ? 'failed' : 'no-answer' };
    }
  }
}

const failed = () => ({ ok: false, problem: 'failed' }) as const;

function callProblem(status: number): CallProblem {
  return status === 401 ? 'token-invalid' : 'failed';
}

function uploadProblem(status: number, error: unknown): UploadProblem {
  if (status === 401) return 'token-invalid';
  switch (problemCode(error)) {
    case 'storage.disk-full':
      return 'disk-full';
    case 'storage.image-too-large':
    case 'storage.image-too-many-pixels':
      return 'too-large';
    case 'storage.image-unsupported':
    case 'storage.image-heic':
      return 'unsupported';
    case 'storage.image-unreadable':
      return 'unreadable';
    case 'content.collection-not-found':
      return 'collection-not-found';
    case 'content.section-not-found':
      return 'section-not-found';
    case 'content.upload-in-progress':
      return 'in-progress';
    case 'updates.update-in-progress':
      return 'updating';
    default:
      return 'failed';
  }
}

function isCollectionName(value: unknown): value is { id: string; name: string } {
  if (typeof value !== 'object' || value === null) return false;
  const fields = value as Record<string, unknown>;
  return typeof fields['id'] === 'string' && typeof fields['name'] === 'string';
}

function isSection(value: unknown): value is { id: string; name: string; collectionId: string } {
  if (typeof value !== 'object' || value === null) return false;
  const fields = value as Record<string, unknown>;
  return (
    typeof fields['id'] === 'string' && typeof fields['name'] === 'string' && typeof fields['collectionId'] === 'string'
  );
}

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
