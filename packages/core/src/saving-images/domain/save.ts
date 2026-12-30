import type { CollectionList, CollectionNameProblem, CollectionTarget } from './collections';
import type { ImageFormat } from './image-format';
import type { LimitProblem } from './image-limits';
import type { CompressionSettings } from './save-options';
import type { ServerFeatures } from './server-features';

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
      /** The switch between original and compressed; none while the admin turned originals off (EXT-IMG-4). */
      readonly modeSwitch: boolean;
      /** "Get the original": a blocked image whose original the user may allow the extension to read. */
      readonly canGetOriginal: boolean;
      /**
       * What the server offers by its API version. The fields below are missing in saves stored by an older version
       * of the extension (≤ 1 hour old), which are read as `BASIC_FEATURES`.
       */
      readonly features?: ServerFeatures;
      /** The size and quality the server will use when compressing (API 1.2.0, CORE-IMG-14). */
      readonly compression?: CompressionSettings;
      /** False while the admin turned originals off: saved compressed (CORE-IMG-16). */
      readonly originalsAllowed?: boolean;
      /** The server's save options could not be loaded: limits not checked here, compression text without size. */
      readonly optionsMissing?: boolean;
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
  readonly sent?: {
    readonly target: SaveChoice;
    readonly mode: SaveMode;
    /** The chosen section of the target collection (CORE-SEC-9); removed once the server said it is gone. */
    readonly section?: { readonly id: string; readonly name: string };
    /** The chosen section was deleted before the image arrived: saved without it (EXT-IMG-2). */
    readonly sectionGone?: string;
  };
}

/** The user's choice in the popup: a listed collection (or Unsorted), or a new one by name (EXT-IMG-2). */
export type SaveChoice = CollectionTarget | { readonly kind: 'new'; readonly name: string };

/** What happened after "Save" (EXT-IMG-6, 7): the message on the page. */
export type SaveOutcome =
  | {
      readonly kind: 'saved';
      readonly itemUrl: string;
      readonly target: CollectionTarget;
      /** Original was chosen, but the server stored it compressed (originals turned off meanwhile, CORE-IMG-16). */
      readonly compressedByServer?: true;
      /** The section it was saved into (CORE-SEC-9). */
      readonly section?: string;
      /** The name of the chosen section that was deleted meanwhile: saved into the collection only (EXT-IMG-2). */
      readonly sectionGone?: string;
      /** Saved into a hidden collection (CORE-HID-5): "Open Memes" opens this, the collection in the web app. */
      readonly collectionUrl?: string;
    }
  /** `hidden`: already saved, but hidden from the library; `itemUrl` opens it inside its hidden collection. */
  | { readonly kind: 'duplicate'; readonly itemUrl: string; readonly hidden?: true }
  | { readonly kind: 'not-saved'; readonly reason: NotSavedReason; readonly canRetry: boolean }
  | { readonly kind: 'signed-out' }
  /** The new collection's name is not allowed: the popup stays open and says why. */
  | { readonly kind: 'name-problem'; readonly problem: CollectionNameProblem }
  | { readonly kind: 'gone' };

export type NotSavedReason =
  'no-answer' | 'disk-full' | 'unreadable' | 'too-large' | 'collection-gone' | 'busy' | 'updating' | 'failed';

/** A pending save older than this is removed (the popup was left open, or the worker stopped). */
export const PENDING_SAVE_MAX_AGE_MS = 60 * 60 * 1000;
