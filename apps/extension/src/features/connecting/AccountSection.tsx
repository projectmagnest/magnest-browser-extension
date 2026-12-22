import type { ConnectionState } from '@magnest-ext/core';
import { Button } from '@magnest-ext/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useServices } from '../../app';
import { useAccountActions, useSignIn } from './api';
import { useMessageText, signInMessage, type Message } from './messages';
import styles from './SettingsView.module.css';

type Connected = Exclude<ConnectionState, { kind: 'not-connected' }>;

/** EXT-CONN-5: who is signed in, sign out or sign in again, change server. */
export function AccountSection({ state }: { state: Connected }) {
  const { t } = useTranslation();
  const messageText = useMessageText();
  const { background } = useServices();
  const { signOut, changeServer } = useAccountActions();
  const signIn = useSignIn();
  const [error, setError] = useState<Message | undefined>();
  const [queued, setQueued] = useState<number | undefined>();

  const signInAgain = () => {
    setError(undefined);
    void signIn
      .run(() => background.startSignInAgain())
      .then((result) => {
        if (result.kind === 'failed') setError(signInMessage(result.failure));
      });
  };

  const change = (confirmed: boolean) => {
    changeServer.mutate(confirmed, {
      onSuccess: (outcome) => {
        setQueued(outcome.kind === 'needs-confirmation' ? outcome.queued : undefined);
      },
    });
  };

  return (
    <section className={styles['section']} aria-labelledby="account-title">
      <h2 id="account-title" className={styles['sectionTitle']}>
        {t('settings.account.title')}
      </h2>
      <p className={styles['muted']}>
        {state.kind === 'connected'
          ? t('settings.account.signedInAs', { name: state.user.displayName })
          : t('settings.account.signedOut')}
      </p>
      {error && (
        <p className={styles['muted']} role="alert">
          {messageText(error)}
        </p>
      )}
      {queued === undefined ? (
        <div className={styles['buttons']}>
          {state.kind === 'connected' ? (
            <Button
              variant="secondary"
              disabled={signOut.isPending}
              onClick={() => {
                signOut.mutate();
              }}
            >
              {t('settings.account.signOut')}
            </Button>
          ) : (
            <Button disabled={signIn.phase !== 'idle'} onClick={signInAgain}>
              {signIn.phase === 'waiting' ? t('connecting.waiting') : t('settings.account.signInAgain')}
            </Button>
          )}
          <Button
            variant="quiet"
            disabled={changeServer.isPending}
            onClick={() => {
              change(false);
            }}
          >
            {t('settings.account.changeServer')}
          </Button>
        </div>
      ) : (
        <div className={styles['buttons']} role="alert">
          <p className={styles['muted']}>{t('settings.account.confirmChange', { count: queued })}</p>
          <Button
            variant="danger"
            onClick={() => {
              change(true);
            }}
          >
            {t('settings.account.changeAnyway')}
          </Button>
          <Button
            variant="quiet"
            onClick={() => {
              setQueued(undefined);
            }}
          >
            {t('settings.account.cancel')}
          </Button>
        </div>
      )}
    </section>
  );
}
