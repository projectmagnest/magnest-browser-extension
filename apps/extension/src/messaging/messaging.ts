import { defineExtensionMessaging } from '@webext-core/messaging';
import type { BackgroundApi, ProtocolMap } from './protocol';

const { sendMessage, onMessage } = defineExtensionMessaging<ProtocolMap>();

/** BackgroundApi for UI code: each call is one message to the service worker. */
export const backgroundClient: BackgroundApi = {
  getConnectionState: () => sendMessage('getConnectionState', undefined),
  checkConnection: () => sendMessage('checkConnection', undefined),
  startConnect: (address) => sendMessage('startConnect', address),
  startSignInAgain: () => sendMessage('startSignInAgain', undefined),
  finishConnect: (result) => sendMessage('finishConnect', result),
  addAddress: (address) => sendMessage('addAddress', address),
  removeAddress: (address) => sendMessage('removeAddress', address),
  moveAddress: (move) => sendMessage('moveAddress', move),
  dismissLocalHint: () => sendMessage('dismissLocalHint', undefined),
  signOut: () => sendMessage('signOut', undefined),
  changeServer: (options) => sendMessage('changeServer', options),
};

/** Answers the messages with the given implementation. Called once, by the background entrypoint. */
export function serveBackgroundApi(api: BackgroundApi): void {
  onMessage('getConnectionState', () => api.getConnectionState());
  onMessage('checkConnection', () => api.checkConnection());
  onMessage('startConnect', ({ data }) => api.startConnect(data));
  onMessage('startSignInAgain', () => api.startSignInAgain());
  onMessage('finishConnect', ({ data }) => api.finishConnect(data));
  onMessage('addAddress', ({ data }) => api.addAddress(data));
  onMessage('removeAddress', ({ data }) => api.removeAddress(data));
  onMessage('moveAddress', ({ data }) => api.moveAddress(data));
  onMessage('dismissLocalHint', () => api.dismissLocalHint());
  onMessage('signOut', () => api.signOut());
  onMessage('changeServer', ({ data }) => api.changeServer(data));
}
