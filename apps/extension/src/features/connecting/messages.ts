import type { FinishOutcome, StartOutcome } from '@magnest-ext/core';
import type en from '../../i18n/locales/en/common.json';
import { useTranslation } from 'react-i18next';

/** Every way connecting or signing in again can end without a connection. */
export type SignInFailure =
  | Exclude<StartOutcome, { kind: 'sign-in' }>
  | Exclude<FinishOutcome, { kind: 'connected' }>
  | { readonly kind: 'unexpected' | 'permission-denied' };

/** A text key with its values, kept in state until it is shown. */
type ErrorKey =
  | `connecting.errors.${keyof (typeof en)['connecting']['errors']}`
  | `settings.addresses.errors.${keyof (typeof en)['settings']['addresses']['errors']}`;

export interface Message {
  readonly key: ErrorKey;
  /** Only `connecting.errors.httpsRequired` has a value. */
  readonly values?: { readonly httpsAddress: string };
}

/** Turns a `Message` into its text in the current language. */
export function useMessageText(): (message: Message) => string {
  const { t } = useTranslation();
  return (message) => (message.values ? t(message.key, message.values) : t(message.key));
}

/** The text for a failure, from locales `connecting.errors` (EXT-CONN-1, 4, 5). */
export function signInMessage(failure: SignInFailure): Message {
  switch (failure.kind) {
    case 'invalid-address':
      return { key: `connecting.errors.${failure.reason}` as const };
    case 'permission-denied':
      return { key: 'connecting.errors.permissionDenied' };
    case 'nothing-answers':
      return { key: 'connecting.errors.nothingAnswers' };
    case 'not-magnest':
      return { key: 'connecting.errors.notMagnest' };
    case 'setup-open':
      return { key: 'connecting.errors.setupOpen' };
    case 'https-required':
      return 'httpsAddress' in failure
        ? { key: 'connecting.errors.httpsRequired', values: { httpsAddress: failure.httpsAddress } }
        : { key: 'connecting.errors.failed' };
    case 'too-old':
      return { key: 'connecting.errors.tooOld' };
    case 'other-server':
      return { key: 'connecting.errors.otherServer' };
    case 'cancelled':
      return { key: 'connecting.errors.cancelled' };
    case 'failed':
    case 'expired':
      return { key: 'connecting.errors.failed' };
    case 'unexpected':
      return { key: 'connecting.errors.unexpected' };
  }
}
