import type { ImageLimits } from './image-limits';

/** The user's size and quality for compressed images (CORE-IMG-14), as the server applies them. */
export interface CompressionSettings {
  /** Longest side in pixels (the short side for very tall or wide images). */
  readonly maxSide: number;
  /** WebP quality in percent. */
  readonly quality: number;
}

/** `GET /api/v1/images/save-options` (API 1.2.0): what the popup needs from the server (EXT-IMG-4, 7). */
export interface SaveOptions {
  readonly limits: ImageLimits;
  readonly compression: CompressionSettings;
  /** False while an admin has turned originals off: no switch, everything is compressed (CORE-IMG-16). */
  readonly originalsAllowed: boolean;
}
