import { Button, Logo, StatusLine } from '@magnest-ext/ui';
import { useTranslation } from 'react-i18next';
import { useServices } from '../../app';
import { useConnectionState } from '../connecting';
import styles from './ToolbarPopup.module.css';

/**
 * The popup of the toolbar button (EXT-QUEUE-1). Walking slice: only the "not connected" state, which leads to the
 * connect page (EXT-CONN-1). Clicking the button never saves anything.
 * Mockups: design/screens/browser-extension/toolbar*.html.
 */
export function ToolbarPopup() {
  const { t } = useTranslation();
  const { openSettings, closePopup } = useServices();
  const state = useConnectionState();

  return (
    <section className={styles['popup']} aria-label={t('app.name')}>
      <Logo name={t('app.name')} size="small" />
      {state.isError && <StatusLine tone="danger" title={t('toolbar.loadFailed')} />}
      {state.data?.kind === 'not-connected' && (
        <>
          <StatusLine tone="neutral" title={t('toolbar.notConnected')} detail={t('toolbar.notConnectedDetail')} />
          <Button
            block
            onClick={() => {
              void openSettings().then(closePopup);
            }}
          >
            {t('toolbar.connect')}
          </Button>
        </>
      )}
    </section>
  );
}
