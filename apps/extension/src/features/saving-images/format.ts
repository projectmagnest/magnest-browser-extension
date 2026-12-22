import type { TFunction } from 'i18next';

/** A file size in decimal units, as the web app shows it: 950 KB, 1.8 MB, 74 MB. */
export function formatBytes(t: TFunction, bytes: number): string {
  const units = [
    ['gb', 1e9],
    ['mb', 1e6],
    ['kb', 1e3],
  ] as const;
  for (const [unit, size] of units) {
    if (bytes >= size) return t(`saving.units.${unit}`, { value: decimal(bytes / size) });
  }
  return t('saving.units.b', { value: String(bytes) });
}

/** Megapixels with one decimal below ten: 120, 8.3. */
export function formatMegapixels(pixels: number): string {
  return decimal(pixels / 1e6);
}

function decimal(value: number): string {
  return new Intl.NumberFormat('en', { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value);
}
