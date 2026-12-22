/** What an image file is, from its first bytes (the server checks the content too, not the name: CORE-IMG-4). */
export type ImageFormat = 'jpeg' | 'png' | 'gif' | 'webp' | 'avif' | 'svg' | 'other';

/** The formats Magnest saves (CORE-IMG-4). Anything else is saved as a screenshot (EXT-IMG-5). */
export const SAVABLE_FORMATS: readonly ImageFormat[] = ['jpeg', 'png', 'gif', 'webp', 'avif'];

export function isSavableFormat(format: ImageFormat): boolean {
  return SAVABLE_FORMATS.includes(format);
}

export function sniffImageFormat(bytes: Uint8Array): ImageFormat {
  const at = (offset: number, ...expected: number[]) => expected.every((byte, i) => bytes[offset + i] === byte);
  const text = (offset: number, value: string) => at(offset, ...Array.from(value, (c) => c.charCodeAt(0)));
  if (at(0, 0xff, 0xd8, 0xff)) return 'jpeg';
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png';
  if (text(0, 'GIF87a') || text(0, 'GIF89a')) return 'gif';
  if (text(0, 'RIFF') && text(8, 'WEBP')) return 'webp';
  if (text(4, 'ftyp') && (text(8, 'avif') || text(8, 'avis'))) return 'avif';
  if (looksLikeSvg(bytes)) return 'svg';
  return 'other';
}

function looksLikeSvg(bytes: Uint8Array): boolean {
  const head = String.fromCharCode(...bytes.subarray(0, 1024)).toLowerCase();
  return /^(\uFEFF|\s)*</.test(head) && head.includes('<svg');
}

/** The file name extension for a saved format. */
export function extensionOf(format: ImageFormat): string {
  return format === 'jpeg' ? 'jpg' : format === 'other' ? 'bin' : format;
}
