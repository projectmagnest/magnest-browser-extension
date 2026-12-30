// Fakes of core ports and fixtures, without DOM or network types: core's unit tests import this entry
// (`@magnest-ext/testing/fakes`), because core compiles without DOM types.
export { FakeAppTokenApi } from './app-token-api';
export { config as connectConfig, fakeConnectingWorld, REDIRECT_URI } from './connecting-world';
export { FakeConnectionStore, FakePendingSignInStore } from './connection-store';
export { FakeCrypto, FakeIdentityProver, fakeSignature, type FakeProof } from './crypto';
export { FakeServerInfoReader } from './server-info-reader';
export { connection, OTHER_KEY, SERVER_KEY, serverInfo, user } from '../fixtures';
export {
  FakeCollectionsApi,
  FakeImageTools,
  FakeImageUploader,
  FakePendingSaveStore,
  FakeSavePreferencesStore,
  FakeSectionsApi,
  testImage,
} from './saving';
export { fakeSavingWorld, PAGE_URL, SAVING_ORIGIN } from './saving-world';
