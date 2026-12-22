import type { Rect } from '../domain/screenshot-area';

/** Decoding and drawing images (createImageBitmap and OffscreenCanvas in the extension). Never throws. */
export interface ImageTools {
  /** `undefined` when the browser cannot decode it. */
  dimensions(bytes: Uint8Array): Promise<{ readonly width: number; readonly height: number } | undefined>;
  /** A small picture for the popup, as a data URL. */
  preview(bytes: Uint8Array): Promise<string | undefined>;
  /** The part of a PNG capture, as PNG bytes. */
  crop(capture: Uint8Array, area: Rect): Promise<Uint8Array | undefined>;
}
