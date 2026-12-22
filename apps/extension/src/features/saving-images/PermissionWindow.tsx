import { Button } from '@magnest-ext/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OPTIONAL_HOST_PERMISSIONS, useServices } from '../../app';
import styles from './PermissionWindow.module.css';

type Result = 'denied' | 'still-blocked' | 'gone';

/**
 * EXT-IMG-5: the small window behind "Get the original". "Allow" makes the browser ask once for access to all
 * websites (optional, never at install); then the background reads the original, which replaces the screenshot in
 * the popup, and the window closes. The prompt must come from an extension page and a click, so it is not in the
 * popup on the page.
 */
export function PermissionWindow({ saveId }: { saveId: string | undefined }) {
  const { t } = useTranslation();
  const { background, requestHostPermission, closePopup } = useServices();
  const [result, setResult] = useState<Result | undefined>(saveId === undefined ? 'gone' : undefined);
  const [busy, setBusy] = useState(false);

  const allow = async () => {
    if (busy || saveId === undefined) return;
    setBusy(true);
    // First, before any await: the browser shows the prompt only in the click.
    const granted = await requestHostPermission(OPTIONAL_HOST_PERMISSIONS);
    if (!granted) {
      setResult('denied');
      setBusy(false);
      return;
    }
    const answer = await background.allowOriginal(saveId).catch(() => 'gone' as const);
    if (answer === 'replaced') closePopup();
    else setResult(answer);
    setBusy(false);
  };

  return (
    <main className={styles['window']}>
      <h1 className={styles['title']}>{t('saving.permission.title')}</h1>
      <p role={result ? 'alert' : undefined}>
        {result
          ? t(`saving.permission.${result === 'still-blocked' ? 'stillBlocked' : result}`)
          : t('saving.permission.text')}
      </p>
      <div className={styles['buttons']}>
        {result ? (
          <Button variant="secondary" size="small" autoFocus onClick={closePopup}>
            {t('saving.permission.close')}
          </Button>
        ) : (
          <>
            <Button variant="quiet" size="small" onClick={closePopup}>
              {t('saving.permission.notNow')}
            </Button>
            <Button size="small" autoFocus disabled={busy} onClick={() => void allow()}>
              {t('saving.permission.allow')}
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
