import type { ImageTools, Rect } from '@magnest-ext/core';

/** The popup's preview is at most this large on its longest side (CSS shows it at 96 px, sharp at 3× density). */
export const PREVIEW_SIZE = 288;

/**
 * Decodes and draws images in the service worker with `createImageBitmap` and `OffscreenCanvas` (no page, no DOM).
 * Not covered by Vitest (Node has neither); the E2E suite runs it in Chromium. Never throws.
 */
export class OffscreenImageTools implements ImageTools {
  async dimensions(bytes: Uint8Array): Promise<{ width: number; height: number } | undefined> {
    const bitmap = await decode(bytes);
    if (!bitmap) return undefined;
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size.width > 0 && size.height > 0 ? size : undefined;
  }

  async preview(bytes: Uint8Array): Promise<string | undefined> {
    const bitmap = await decode(bytes);
    if (!bitmap) return undefined;
    try {
      const scale = Math.min(1, PREVIEW_SIZE / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = new OffscreenCanvas(width, height);
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
      const blob = await canvas.convertToBlob({ type: 'image/png' });
      return `data:image/png;base64,${toBase64(new Uint8Array(await blob.arrayBuffer()))}`;
    } catch {
      return undefined;
    } finally {
      bitmap.close();
    }
  }

  async crop(capture: Uint8Array, area: Rect): Promise<Uint8Array | undefined> {
    const bitmap = await decode(capture);
    if (!bitmap) return undefined;
    try {
      const canvas = new OffscreenCanvas(area.width, area.height);
      canvas
        .getContext('2d')
        ?.drawImage(bitmap, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
      const blob = await canvas.convertToBlob({ type: 'image/png' });
      return new Uint8Array(await blob.arrayBuffer());
    } catch {
      return undefined;
    } finally {
      bitmap.close();
    }
  }
}

async function decode(bytes: Uint8Array): Promise<ImageBitmap | undefined> {
  try {
    return await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>]));
  } catch {
    return undefined;
  }
}

/** Standard base64 (data URLs), in chunks so large images do not overflow the argument list. */
export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
