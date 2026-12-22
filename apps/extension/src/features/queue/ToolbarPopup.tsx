import { Button, IconButton, Logo, Notice, StatusLine } from '@magnest-ext/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useServices } from '../../app';
import { useConnectionCheck, useConnectionState } from '../connecting';
import styles from './ToolbarPopup.module.css';

/**
 * The popup of the toolbar button (EXT-QUEUE-1): the server, the user, the address in use and the state (connected,
 * unreachable or signed out), "Open library" and "Settings". Clicking the button never saves anything. The queue
 * part comes with the queue (EXT-QUEUE-2 to 5).
 * Mockups: design/screens/browser-extension/toolbar.html, toolbar-queue.html, toolbar-signed-out.html.
 */
export function ToolbarPopup() {
  const { t } = useTranslation();
  const services = useServices();
  const { openSettings, openTab, closePopup } = services;
  const state = useConnectionState();
  const connected = state.data !== undefined && state.data.kind !== 'not-connected';
  const check = useConnectionCheck(connected);
  // EXT-IMG-1: "Save to Magnest" on a page where extensions cannot run opens this popup with a notice (once).
  const notice = useQuery({
    queryKey: ['toolbar-notice'],
    queryFn: () => services.background.takeToolbarNotice(),
    staleTime: Infinity,
  });
  const libraryUrl = check.data?.libraryUrl;

  const toSettings = () => {
    void openSettings().then(closePopup);
  };

  return (
    <section className={styles['popup']} aria-label={t('app.name')}>
      <div className={styles['header']}>
        <Logo name={t('app.name')} size="small" />
        {connected && <IconButton icon="settings" label={t('toolbar.settings')} onClick={toSettings} />}
      </div>
      {notice.data === 'cannot-save-here' && <Notice>{t('toolbar.cannotSaveHere')}</Notice>}
      {state.isError && <StatusLine tone="danger" title={t('toolbar.loadFailed')} />}
      {state.data?.kind === 'not-connected' && (
        <>
          <StatusLine tone="neutral" title={t('toolbar.notConnected')} detail={t('toolbar.notConnectedDetail')} />
          <Button block onClick={toSettings}>
            {t('toolbar.connect')}
          </Button>
        </>
      )}
      {state.data?.kind === 'signed-out' && (
        <>
          <StatusLine tone="danger" title={t('toolbar.signedOut')} detail={t('toolbar.signedOutDetail')} />
          <Button block onClick={toSettings}>
            {t('toolbar.signInAgain')}
          </Button>
        </>
      )}
      {state.data?.kind === 'connected' && (
        <>
          {check.data?.inUse !== undefined ? (
            <StatusLine
              tone="ok"
              title={t('toolbar.connectedAs', { name: state.data.user.displayName })}
              detail={check.data.inUse}
            />
          ) : check.isFetching ? (
            <StatusLine tone="neutral" title={t('toolbar.connectedAs', { name: state.data.user.displayName })} />
          ) : (
            <StatusLine
              tone="warning"
              title={t('toolbar.unreachable')}
              detail={t('toolbar.signedInAs', { name: state.data.user.displayName })}
            />
          )}
          {libraryUrl !== undefined && (
            <div className={styles['actions']}>
              <Button
                variant="secondary"
                size="small"
                onClick={() => {
                  void openTab(libraryUrl).then(closePopup);
                }}
              >
                {t('toolbar.openLibrary')}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
