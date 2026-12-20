import { hostPermissionPattern, parseServerAddress, type ProbeOutcome } from '@magnest-ext/core';
import { Button, Logo, PanelPage, StatusLine, TextField } from '@magnest-ext/ui';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useServices } from '../../app';
import { useProbeServer } from './api';
import styles from './ConnectPage.module.css';

type FieldError =
  'empty' | 'invalid' | 'unsupported-scheme' | 'permissionDenied' | 'nothingAnswers' | 'notMagnest' | 'unexpected';

/**
 * EXT-CONN-1, first part: the user types the server's address, allows access to it, and the extension checks
 * that a Magnest server answers there. Signing in follows once magnest-core has CORE-AUTH-7.
 * Mockups: design/screens/browser-extension/connect.html, connect-error.html.
 */
export function ConnectPage() {
  const { t } = useTranslation();
  const { requestHostPermission } = useServices();
  const probe = useProbeServer();
  const [address, setAddress] = useState('');
  const [error, setError] = useState<FieldError | undefined>();
  const [found, setFound] = useState<Extract<ProbeOutcome, { kind: 'found' }> | undefined>();

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFound(undefined);
    const parsed = parseServerAddress(address);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(undefined);
    // The permission prompt must start in the click itself, before any await.
    const permission = requestHostPermission(hostPermissionPattern(parsed.value));
    void (async () => {
      try {
        if (!(await permission)) {
          setError('permissionDenied');
          return;
        }
        const outcome = await probe.mutateAsync(parsed.value.text);
        if (outcome.kind === 'found') setFound(outcome);
        else setError(errorOf(outcome));
      } catch {
        setError('unexpected');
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
          error={error ? t(`connecting.errors.${error}`) : undefined}
          onChange={(event) => {
            setAddress(event.target.value);
          }}
        />
        <p className={styles['hint']}>{t('connecting.permissionHint')}</p>
        {found && (
          <StatusLine
            tone="ok"
            title={t('connecting.found', { serverVersion: found.info.serverVersion, origin: found.origin })}
            detail={t('connecting.signInNotYet')}
          />
        )}
        <Button type="submit" block disabled={probe.isPending}>
          {probe.isPending ? t('connecting.checking') : t('connecting.connect')}
        </Button>
      </form>
    </PanelPage>
  );
}

function errorOf(outcome: Exclude<ProbeOutcome, { kind: 'found' }>): FieldError {
  switch (outcome.kind) {
    case 'invalid-address':
      return outcome.reason;
    case 'nothing-answers':
      return 'nothingAnswers';
    case 'not-magnest':
      return 'notMagnest';
  }
}
