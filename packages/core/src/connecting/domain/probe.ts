import type { AddressError, ServerAddress } from './server-address';
import type { ServerInfo } from './server-info';

/** How long one address may take to answer before it is skipped (EXT-CONN-2). */
export const ADDRESS_TIMEOUT_MS = 2000;

/** What one origin answered. */
export type OriginAnswer =
  | { readonly kind: 'magnest'; readonly info: ServerInfo }
  | { readonly kind: 'not-magnest' }
  | { readonly kind: 'no-answer' };

/** What `combineAnswers` decides from the answers of the candidate origins. */
export type CombinedAnswer =
  | { readonly kind: 'found'; readonly origin: string; readonly info: ServerInfo }
  | { readonly kind: 'not-magnest' }
  | { readonly kind: 'nothing-answers' };

/** The result of checking an address the user typed (EXT-CONN-1). */
export type ProbeOutcome =
  | { readonly kind: 'found'; readonly address: ServerAddress; readonly origin: string; readonly info: ServerInfo }
  | { readonly kind: 'not-magnest' }
  | { readonly kind: 'nothing-answers' }
  | { readonly kind: 'invalid-address'; readonly reason: AddressError };

/**
 * Combines the answers of the candidate origins, tried in order: the first Magnest wins; otherwise, if anything
 * answered, it is not Magnest; otherwise nothing answers.
 */
export function combineAnswers(answers: readonly { origin: string; answer: OriginAnswer }[]): CombinedAnswer {
  for (const { origin, answer } of answers) {
    if (answer.kind === 'magnest') return { kind: 'found', origin, info: answer.info };
  }
  return answers.some(({ answer }) => answer.kind === 'not-magnest')
    ? { kind: 'not-magnest' }
    : { kind: 'nothing-answers' };
}
