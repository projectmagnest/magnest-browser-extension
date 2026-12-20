import { defineExtensionMessaging } from '@webext-core/messaging';
import type { BackgroundApi, ProtocolMap } from './protocol';

const { sendMessage, onMessage } = defineExtensionMessaging<ProtocolMap>();

/** BackgroundApi for UI code: each call is one message to the service worker. */
export const backgroundClient: BackgroundApi = {
  getConnectionState: () => sendMessage('getConnectionState', undefined),
  probeServer: (address) => sendMessage('probeServer', address),
};

/** Answers the messages with the given implementation. Called once, by the background entrypoint. */
export function serveBackgroundApi(api: BackgroundApi): void {
  onMessage('getConnectionState', () => api.getConnectionState());
  onMessage('probeServer', ({ data }) => api.probeServer(data));
}
