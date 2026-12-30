import type { CollectionName } from '../domain/collections';
import type { ImageLimits } from '../domain/image-limits';
import type { SaveMode } from '../domain/save';
import type { SaveOptions } from '../domain/save-options';
import type { SectionChoice } from '../domain/sections';

/** Problems any call with the token can have. */
export type CallProblem = 'no-answer' | 'token-invalid' | 'failed';

export type CallResult<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly problem: CallProblem };

export type CreateCollectionResult =
  | { readonly ok: true; readonly value: CollectionName }
  | { readonly ok: false; readonly problem: CallProblem | 'name-invalid' | 'name-reserved' | 'name-taken' };

/** magnest-core's collections, as an app token may use them (`collections:read`, `images:write`). Never throws. */
export interface CollectionsApi {
  listNames(origin: string, token: string): Promise<CallResult<readonly CollectionName[]>>;
  create(origin: string, token: string, name: string): Promise<CreateCollectionResult>;
}

/** `GET /api/v1/images/limits`, for servers below API 1.2.0. Never throws. */
export interface ImageLimitsReader {
  read(origin: string, token: string): Promise<CallResult<ImageLimits>>;
}

/** Never throws. */
export interface SaveOptionsReader {
  readOptions(origin: string, token: string): Promise<CallResult<SaveOptions>>;
}

export type SectionsPageResult =
  | { readonly ok: true; readonly value: { readonly sections: readonly SectionChoice[]; readonly next?: string } }
  | { readonly ok: false; readonly problem: CallProblem | 'collection-not-found' | 'cursor-invalid' };

/** `GET /api/v1/collections/{id}/sections` (API 1.5.0, `collections:read`), one page. Never throws. */
export interface SectionsApi {
  listSections(origin: string, token: string, collectionId: string, after?: string): Promise<SectionsPageResult>;
}

export interface UploadRequest {
  readonly mode: SaveMode;
  readonly collectionId?: string;
  /** A section of `collectionId` (API 1.5.0, CORE-SEC-9). */
  readonly sectionId?: string;
  readonly duplicates: 'hold' | 'save';
  readonly fileName: string;
  readonly sourceUrl?: string;
  readonly screenshot: boolean;
  readonly idempotencyKey: string;
}

export type UploadProblem =
  | CallProblem
  | 'disk-full'
  | 'too-large'
  | 'unsupported'
  | 'unreadable'
  | 'collection-not-found'
  | 'section-not-found'
  | 'in-progress'
  /** 503 `updates.update-in-progress` (API 1.3.0): the server is being updated. */
  | 'updating';

export type UploadResult =
  /** `storedAs`: how the server really stored it (API 1.2.0; missing from older servers). */
  | { readonly kind: 'saved'; readonly itemId: string; readonly storedAs?: SaveMode }
  /** `collectionId` (API 1.5.0) only when the image is hidden from the library: the hidden collection to open it in. */
  | { readonly kind: 'duplicate'; readonly itemId: string; readonly collectionId?: string }
  | { readonly kind: 'problem'; readonly problem: UploadProblem };

/** `POST /api/v1/images` (body: the file). Never throws. */
export interface ImageUploader {
  upload(origin: string, token: string, request: UploadRequest, bytes: Uint8Array): Promise<UploadResult>;
}
