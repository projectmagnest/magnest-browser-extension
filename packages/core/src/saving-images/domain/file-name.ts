import { extensionOf, type ImageFormat } from './image-format';

const MAX = 255;

/**
 * The file name sent with an image (CORE-IMG-10, shown in its details and used for downloads): the last part of
 * the image's address, without query, decoded; with the extension of its real format when it has none. Images
 * without a usable name (`data:`, `blob:`, no path) are called `image.<ext>`; screenshots `screenshot.png`.
 */
export function imageFileName(imageUrl: string, format: ImageFormat, screenshot: boolean): string {
  if (screenshot) return 'screenshot.png';
  const extension = extensionOf(format);
  // Control characters and folder separators are removed (the server does the same, CORE-IMG-10).
  const base = lastPathPart(imageUrl)
    .replace(/[\p{Cc}/\\]/gu, '')
    .trim();
  if (base === '' || base === '.' || base === '..') return `image.${extension}`;
  const named = /\.[a-z0-9]{2,5}$/i.test(base) ? base : `${base}.${extension}`;
  const characters = Array.from(named);
  return characters.length > MAX ? characters.slice(-MAX).join('') : named;
}

function lastPathPart(imageUrl: string): string {
  let url: URL;
  try {
    url = new URL(imageUrl);
  } catch {
    return '';
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
  const part = url.pathname.split('/').pop() ?? '';
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}
