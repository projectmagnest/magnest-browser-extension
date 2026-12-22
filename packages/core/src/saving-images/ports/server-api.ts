import type { CollectionName } from '../domain/collections';
import type { ImageLimits } from '../domain/image-limits';
import type { SaveMode } from '../domain/save';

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

/** `GET /api/v1/images/limits`. Never throws. */
export interface ImageLimitsReader {
  read(origin: string, token: string): Promise<CallResult<ImageLimits>>;
}

export interface UploadRequest {
  readonly mode: SaveMode;
  readonly collectionId?: string;
  readonly duplicates: 'hold' | 'save';
  readonly fileName: string;
  readonly sourceUrl?: string;
  readonly screenshot: boolean;
  readonly idempotencyKey: string;
}

export type UploadProblem =
  CallProblem | 'disk-full' | 'too-large' | 'unsupported' | 'unreadable' | 'collection-not-found' | 'in-progress';

export type UploadResult =
  | { readonly kind: 'saved'; readonly itemId: string }
  | { readonly kind: 'duplicate'; readonly itemId: string }
  | { readonly kind: 'problem'; readonly problem: UploadProblem };

/** `POST /api/v1/images` (body: the file). Never throws. */
export interface ImageUploader {
  upload(origin: string, token: string, request: UploadRequest, bytes: Uint8Array): Promise<UploadResult>;
}
