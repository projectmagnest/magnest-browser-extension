import type { ConnectionState } from '@magnest-ext/core';
import { Button, Icon, Logo, PanelPage } from '@magnest-ext/ui';
import { Trans, useTranslation } from 'react-i18next';
import styles from './ConnectPage.module.css';
import { LocalHint } from './LocalHint';

type Connected = Extract<ConnectionState, { kind: 'connected' }>;

/**
 * EXT-CONN-1, 3: shown once right after connecting: which server and user, and the hint when every address works only
 * at home. Mockup: design/screens/browser-extension/connected.html.
 */
export function ConnectedPage({
  state,
  address,
  onDone,
  onAddAddress,
}: {
  state: Connected;
  address: string;
  onDone: () => void;
  onAddAddress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <PanelPage>
      <Logo name={t('app.name')} />
      <div className={styles['heading']}>
        <span className={styles['success']}>
          <Icon name="check-circle" size={48} />
        </span>
        <h1 className={styles['title']}>{t('connected.title')}</h1>
        <p className={styles['lead']}>
          <Trans
            i18nKey="connected.text"
            values={{ name: state.user.displayName, address }}
            components={{ strong: <strong /> }}
          />
        </p>
      </div>
      {state.localHint && <LocalHint onAddAddress={onAddAddress} />}
      <Button block onClick={onDone}>
        {t('connected.done')}
      </Button>
    </PanelPage>
  );
}
