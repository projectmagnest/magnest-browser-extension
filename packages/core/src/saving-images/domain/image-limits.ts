/** The server's limits for one image (`GET /api/v1/images/limits`, CORE-IMG-4). */
export interface ImageLimits {
  readonly maxFileSize: number;
  readonly maxPixels: number;
}

export interface ImageSize {
  readonly bytes: number;
  readonly width: number;
  readonly height: number;
}

export type LimitProblem =
  | { readonly kind: 'file-too-large'; readonly size: number; readonly max: number }
  | { readonly kind: 'too-many-pixels'; readonly pixels: number; readonly max: number };

/** EXT-IMG-7: an image above the server's limits is refused in the popup, before anything is uploaded. */
export function checkLimits(image: ImageSize, limits: ImageLimits): LimitProblem | undefined {
  if (image.bytes > limits.maxFileSize) return { kind: 'file-too-large', size: image.bytes, max: limits.maxFileSize };
  const pixels = image.width * image.height;
  if (pixels > limits.maxPixels) return { kind: 'too-many-pixels', pixels, max: limits.maxPixels };
  return undefined;
}
