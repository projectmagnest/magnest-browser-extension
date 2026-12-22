// @magnest-ext/adapters: implementations of @magnest-ext/core ports for the browser and magnest-core's API.
// Only the background composition root (apps/extension/src/background) creates them. See docs/index.md.
export { BrowserConnectionStore, BrowserPendingSignInStore } from './browser/connection-store';
export { IndexedDbPendingSaveStore } from './browser/pending-save-store';
export { BrowserSavePreferencesStore } from './browser/save-preferences-store';
export { WebCryptoCrypto } from './crypto/web-crypto';
export { HttpAppTokenApi } from './http/app-token-api';
export { HttpIdentityProver } from './http/identity-prover';
export { HttpSavingApi } from './http/saving-api';
export { OffscreenImageTools } from './images/offscreen-image-tools';
export { HttpServerInfoReader } from './http/server-info-reader';
