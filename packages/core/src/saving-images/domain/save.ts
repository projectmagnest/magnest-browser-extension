import type { CollectionList, CollectionNameProblem, CollectionTarget } from './collections';
import type { ImageFormat } from './image-format';
import type { LimitProblem } from './image-limits';

/** EXT-IMG-4: the switch, as in the web app (CORE-IMG-3). The very first time: compressed. */
export type SaveMode = 'original' | 'compressed';
export const FIRST_MODE: SaveMode = 'compressed';

/** Why a screenshot is saved instead of the file (EXT-IMG-5). Only a blocked image can get its original. */
export type ScreenshotReason = 'blocked' | 'unsupported';

/** What the popup shows of the image: size line and preview. */
export interface ImageSummary {
  readonly width: number;
  readonly height: number;
  readonly bytes: number;
  readonly format: ImageFormat;
  /** A small picture for the popup (data URL). */
  readonly preview: string;
  readonly screenshot?: ScreenshotReason;
}

/** What the save popup shows (EXT-IMG-1, 2, 4, 5, 7; unreachable and signed out until the queue exists). */
export type SaveView =
  | {
      readonly kind: 'ready';
      readonly image: ImageSummary;
      readonly collections: CollectionList;
      readonly mode: SaveMode;
      /** No switch for a screenshot (EXT-IMG-4). */
      readonly modeSwitch: boolean;
      /** "Get the original": a blocked image whose original the user may allow the extension to read. */
      readonly canGetOriginal: boolean;
    }
  | { readonly kind: 'too-large'; readonly image: ImageSummary; readonly problem: LimitProblem }
  | { readonly kind: 'unreachable' | 'signed-out'; readonly image: ImageSummary }
  | { readonly kind: 'cannot-save-here' }
  | { readonly kind: 'gone' };

/** One save between the click and the answer of the server; the image's bytes are stored next to it. */
export interface PendingSave {
  readonly id: string;
  /** Sent with every try of this image, so the server never saves it twice (EXT-QUEUE-3). */
  readonly idempotencyKey: string;
  readonly createdAt: number;
  readonly serverKey: string;
  /** The page, saved as the image's source (EXT-IMG-1). */
  readonly pageUrl: string;
  readonly imageUrl: string;
  readonly fileName: string;
  readonly view: SaveView;
  /** Set by "Save", for "Save anyway" and "Try again"; a new collection becomes its target once created. */
  readonly sent?: { readonly target: SaveChoice; readonly mode: SaveMode };
}

/** The user's choice in the popup: a listed collection (or Unsorted), or a new one by name (EXT-IMG-2). */
export type SaveChoice = CollectionTarget | { readonly kind: 'new'; readonly name: string };

/** What happened after "Save" (EXT-IMG-6, 7): the message on the page. */
export type SaveOutcome =
  | { readonly kind: 'saved'; readonly itemUrl: string; readonly target: CollectionTarget }
  | { readonly kind: 'duplicate'; readonly itemUrl: string }
  | { readonly kind: 'not-saved'; readonly reason: NotSavedReason; readonly canRetry: boolean }
  | { readonly kind: 'signed-out' }
  /** The new collection's name is not allowed: the popup stays open and says why. */
  | { readonly kind: 'name-problem'; readonly problem: CollectionNameProblem }
  | { readonly kind: 'gone' };

export type NotSavedReason =
  'no-answer' | 'disk-full' | 'unreadable' | 'too-large' | 'collection-gone' | 'busy' | 'failed';

/** A pending save older than this is removed (the popup was left open, or the worker stopped). */
export const PENDING_SAVE_MAX_AGE_MS = 60 * 60 * 1000;
