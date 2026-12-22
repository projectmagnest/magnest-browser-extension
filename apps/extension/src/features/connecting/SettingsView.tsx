import type { ConnectionState } from '@magnest-ext/core';
import { Logo, PanelPage } from '@magnest-ext/ui';
import { useTranslation } from 'react-i18next';
import { AccountSection } from './AccountSection';
import { AddressSection } from './AddressSection';
import styles from './SettingsView.module.css';

/**
 * Settings of the connection: the addresses in order (EXT-CONN-2, 3, 4) and the account (EXT-CONN-5).
 * Mockups: design/screens/browser-extension/settings.html, settings-other-server.html.
 */
export function SettingsView({
  state,
  focusAdd,
}: {
  state: Exclude<ConnectionState, { kind: 'not-connected' }>;
  focusAdd: boolean;
}) {
  const { t } = useTranslation();
  return (
    <PanelPage wide>
      <Logo name={t('app.name')} />
      <h1 className={styles['title']}>{t('settings.title')}</h1>
      <AddressSection state={state} focusAdd={focusAdd} />
      <AccountSection state={state} />
    </PanelPage>
  );
}
