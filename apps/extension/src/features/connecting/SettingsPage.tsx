import { ConnectPage } from './ConnectPage';
import { useConnectionState } from './api';

/**
 * The extension's settings page (options page). While not connected it is the connect page (EXT-CONN-1);
 * the settings of a connection (EXT-CONN-2 to 5) come with signing in.
 */
export function SettingsPage() {
  const state = useConnectionState();
  if (state.isPending) return null;
  return <ConnectPage />;
}
