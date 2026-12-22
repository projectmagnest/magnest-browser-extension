import { hostPermissionPattern, parseServerAddress } from '@magnest-ext/core';
import { Button, Logo, PanelPage, TextField } from '@magnest-ext/ui';
import { useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useServices } from '../../app';
import { useSignIn } from './api';
import styles from './ConnectPage.module.css';
import { useMessageText, signInMessage, type Message } from './messages';

/**
 * EXT-CONN-1: the user types the server's address and allows access to it; the extension checks the server, opens
 * its sign-in page, and is connected when the user confirms there. The address stays in the field on any error.
 * Mockups: design/screens/browser-extension/connect.html, connect-error.html, connect-setup.html, connect-http.html.
 */
export function ConnectPage({ onConnected }: { onConnected: (address: string) => void }) {
  const { t } = useTranslation();
  const messageText = useMessageText();
  const { requestHostPermission, background } = useServices();
  const signIn = useSignIn();
  const [address, setAddress] = useState('');
  const [error, setError] = useState<Message | undefined>();
  // Set at once in the click: a second Enter while the permission prompt is open must not start a second sign-in.
  const busy = useRef(false);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current || signIn.phase !== 'idle') return;
    const parsed = parseServerAddress(address);
    if (!parsed.ok) {
      setError(signInMessage({ kind: 'invalid-address', reason: parsed.error }));
      return;
    }
    setError(undefined);
    // The permission prompt must start in the click itself, before any await.
    const permission = requestHostPermission(hostPermissionPattern(parsed.value));
    busy.current = true;
    void (async () => {
      try {
        if (!(await permission.catch(() => false))) {
          setError(signInMessage({ kind: 'permission-denied' }));
          return;
        }
        const result = await signIn.run(() => background.startConnect(parsed.value.text));
        if (result.kind === 'connected') onConnected(parsed.value.text);
        else setError(signInMessage(result.failure));
      } finally {
        busy.current = false;
      }
    })();
  };

  return (
    <PanelPage>
      <Logo name={t('app.name')} />
      <div className={styles['heading']}>
        <h1 className={styles['title']}>{t('connecting.title')}</h1>
        <p className={styles['intro']}>{t('connecting.intro')}</p>
      </div>
      <form className={styles['form']} onSubmit={submit} noValidate>
        <TextField
          label={t('connecting.addressLabel')}
          value={address}
          maxLength={100}
          autoFocus
          spellCheck={false}
          autoCapitalize="off"
          error={error ? messageText(error) : undefined}
          onChange={(event) => {
            setAddress(event.target.value);
          }}
        />
        <p className={styles['hint']}>{t('connecting.permissionHint')}</p>
        <Button type="submit" block disabled={signIn.phase !== 'idle'}>
          {signIn.phase === 'checking'
            ? t('connecting.checking')
            : signIn.phase === 'waiting'
              ? t('connecting.waiting')
              : t('connecting.connect')}
        </Button>
      </form>
    </PanelPage>
  );
}
