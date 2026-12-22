import type { CollectionNameProblem, LimitProblem, NotSavedReason } from '@magnest-ext/core';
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

export function notSavedText(t: TFunction, reason: NotSavedReason): string {
  return t(`saving.toast.notSaved.${reason}`);
}
