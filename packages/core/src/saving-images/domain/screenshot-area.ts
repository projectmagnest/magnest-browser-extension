/** A rectangle in CSS pixels or in capture pixels. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ScreenshotInput {
  /** The image's rectangle in its frame's viewport (CSS pixels, `getBoundingClientRect`). */
  readonly image: Rect;
  /** Where that frame's viewport starts in the tab's viewport (0, 0 for the page itself). */
  readonly frameOffset: { readonly x: number; readonly y: number };
  /** The tab's viewport in CSS pixels. */
  readonly viewport: { readonly width: number; readonly height: number };
  /** The captured picture of the tab in pixels (the viewport times zoom and pixel density). */
  readonly capture: { readonly width: number; readonly height: number };
}

/**
 * EXT-IMG-5: the part of the tab's capture that shows the image — only the part that is visible on the screen, in
 * the capture's own pixels (so the screen's pixel density and the zoom are kept). `undefined` when nothing of it
 * is visible.
 */
export function screenshotArea(input: ScreenshotInput): Rect | undefined {
  const { image, frameOffset, viewport, capture } = input;
  if (viewport.width <= 0 || viewport.height <= 0) return undefined;
  const left = Math.max(0, image.x + frameOffset.x);
  const top = Math.max(0, image.y + frameOffset.y);
  const right = Math.min(viewport.width, image.x + frameOffset.x + image.width);
  const bottom = Math.min(viewport.height, image.y + frameOffset.y + image.height);
  const scaleX = capture.width / viewport.width;
  const scaleY = capture.height / viewport.height;
  const x = Math.round(left * scaleX);
  const y = Math.round(top * scaleY);
  const width = Math.min(capture.width, Math.round(right * scaleX)) - x;
  const height = Math.min(capture.height, Math.round(bottom * scaleY)) - y;
  return width >= 1 && height >= 1 ? { x, y, width, height } : undefined;
}
