// Functions injected into pages with `scripting.executeScript` (isolated world). Each must be self-contained:
// no imports and no outside variables, because only its source text is sent to the page. Results are plain data.
import type { Rect } from '@magnest-ext/core';

export interface ImageInFrame {
  /** The image's rectangle in its frame's viewport, if it is an <img> of this frame. */
  readonly rect?: Rect;
  readonly viewport: { readonly width: number; readonly height: number };
  /** Where this frame starts in the tab, when every frame above it is of the same site (0, 0 for the page). */
  readonly offset?: { readonly x: number; readonly y: number };
  /** The file as a data URL, when the page could read it (same site, data:, blob:, or allowed by CORS). */
  readonly file?: string;
}

export interface TopFrame {
  readonly viewport: { readonly width: number; readonly height: number };
  /** The content box of the one frame element showing `frameUrl`, if exactly one does. */
  readonly frame?: Rect;
}

/** Finds the clicked image in its frame, and reads its file with the page's own access (EXT-IMG-1, 5). */
export async function inspectImage(srcUrl: string): Promise<ImageInFrame> {
  const visible = (r: DOMRect) =>
    Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) *
    Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
  let best: DOMRect | undefined;
  for (const img of Array.from(document.images)) {
    if (img.currentSrc !== srcUrl && img.src !== srcUrl) continue;
    const r = img.getBoundingClientRect();
    if (!best || visible(r) > visible(best)) best = r;
  }

  let offset: { x: number; y: number } | undefined = { x: 0, y: 0 };
  try {
    let w: Window = window;
    while (w !== w.top) {
      const element = w.frameElement;
      if (!element) {
        offset = undefined;
        break;
      }
      const r = element.getBoundingClientRect();
      const style = element.ownerDocument.defaultView?.getComputedStyle(element);
      offset.x += r.left + element.clientLeft + parseFloat(style?.paddingLeft ?? '0');
      offset.y += r.top + element.clientTop + parseFloat(style?.paddingTop ?? '0');
      w = w.parent;
    }
  } catch {
    offset = undefined;
  }

  let file: string | undefined;
  try {
    const response = await fetch(srcUrl);
    if (response.ok) {
      const blob = await response.blob();
      file = await new Promise<string | undefined>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          resolve(typeof reader.result === 'string' ? reader.result : undefined);
        };
        reader.onerror = () => {
          resolve(undefined);
        };
        reader.readAsDataURL(blob);
      });
    }
  } catch {
    file = undefined;
  }

  return {
    ...(best ? { rect: { x: best.left, y: best.top, width: best.width, height: best.height } } : {}),
    viewport: { width: innerWidth, height: innerHeight },
    ...(offset ? { offset } : {}),
    ...(file ? { file } : {}),
  };
}

/** In the page itself: its viewport, and where the frame showing `frameUrl` is (EXT-IMG-5, frames of other sites). */
export function locateFrame(frameUrl: string | null): TopFrame {
  const viewport = { width: innerWidth, height: innerHeight };
  if (!frameUrl) return { viewport };
  const frames = Array.from(document.querySelectorAll<HTMLIFrameElement>('iframe, frame')).filter((element) => {
    try {
      return new URL(element.src, location.href).href === frameUrl;
    } catch {
      return false;
    }
  });
  const element = frames.length === 1 ? frames[0] : undefined;
  if (!element) return { viewport };
  const r = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const left = element.clientLeft + parseFloat(style.paddingLeft);
  const top = element.clientTop + parseFloat(style.paddingTop);
  return {
    viewport,
    frame: {
      x: r.left + left,
      y: r.top + top,
      width: element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      height: element.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
    },
  };
}
