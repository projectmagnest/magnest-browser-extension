import type { CollectionNameProblem, LimitProblem, NotSavedReason, SaveOutcome } from '@magnest-ext/core';
import type { TFunction } from 'i18next';
import { formatBytes, formatMegapixels } from './format';

/** EXT-IMG-7: the reason an image above the server's limits is refused. */
export function limitText(t: TFunction, problem: LimitProblem): string {
  return problem.kind === 'file-too-large'
    ? t('saving.tooLarge.file', { size: formatBytes(t, problem.size), max: formatBytes(t, problem.max) })
    : t('saving.tooLarge.pixels', { pixels: formatMegapixels(problem.pixels), max: formatMegapixels(problem.max) });
}

export function nameProblemText(t: TFunction, problem: CollectionNameProblem): string {
  return t(`saving.collections.errors.${problem}`);
}

/**
 * EXT-IMG-6: what the server did, from its answer: the collection and section it accepted, hidden from the library
 * (CORE-HID-5), stored compressed although Original was sent (CORE-IMG-16), the chosen section deleted meanwhile.
 * Mockups saved.html, saved-section.html, saved-hidden.html, saved-section-gone.html. Names stay text (React).
 */
export function savedText(t: TFunction, saved: Extract<SaveOutcome, { kind: 'saved' }>): string {
  const collection = saved.target.kind === 'unsorted' ? t('saving.collections.unsorted') : saved.target.name;
  const place =
    saved.section === undefined ? collection : t('saving.toast.inSection', { collection, section: saved.section });
  const notes = [
    ...(saved.collectionUrl === undefined ? [] : [t('saving.toast.hidden')]),
    ...(saved.compressedByServer ? [t('saving.toast.compressed')] : []),
  ];
  const first =
    notes.length === 0
      ? t('saving.toast.saved', { place })
      : t('saving.toast.savedWith', { place, notes: notes.join(', ') });
  return saved.sectionGone === undefined
    ? first
    : t('saving.toast.sectionGone', { saved: first, section: saved.sectionGone });
}

export function notSavedText(t: TFunction, reason: NotSavedReason): string {
  return t(`saving.toast.notSaved.${reason}`);
}
