import { Logo, PanelPage, StatusLine } from '@magnest-ext/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useConnectionState } from './api';
import { ConnectedPage } from './ConnectedPage';
import { ConnectPage } from './ConnectPage';
import { SettingsView } from './SettingsView';

/**
 * The extension's settings page (options page). Not connected: the connect page (EXT-CONN-1); right after
 * connecting: "You are connected" once; then the settings of the connection (EXT-CONN-2 to 5).
 */
export function SettingsPage() {
  const { t } = useTranslation();
  const state = useConnectionState();
  const [justConnected, setJustConnected] = useState<string | undefined>();
  const [focusAdd, setFocusAdd] = useState(false);

  if (state.isPending) return null;
  if (state.isError) {
    return (
      <PanelPage>
        <Logo name={t('app.name')} />
        <StatusLine tone="danger" title={t('toolbar.loadFailed')} />
      </PanelPage>
    );
  }
  const data = state.data;
  if (data.kind === 'not-connected') return <ConnectPage onConnected={setJustConnected} />;
  if (justConnected !== undefined && data.kind === 'connected') {
    return (
      <ConnectedPage
        state={data}
        address={justConnected}
        onDone={() => {
          setJustConnected(undefined);
        }}
        onAddAddress={() => {
          setJustConnected(undefined);
          setFocusAdd(true);
        }}
      />
    );
  }
  return <SettingsView state={data} focusAdd={focusAdd} />;
}
