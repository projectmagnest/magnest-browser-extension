import {
  BrowserConnectionStore,
  BrowserPendingSignInStore,
  BrowserSavePreferencesStore,
  HttpAppTokenApi,
  HttpIdentityProver,
  HttpSavingApi,
  HttpServerInfoReader,
  IndexedDbPendingSaveStore,
  WebCryptoCrypto,
} from '@magnest-ext/adapters';
import {
  AddAddress,
  CancelSave,
  ChangeServer,
  CheckConnection,
  CleanUpPendingSaves,
  KeepSave,
  ListSections,
  DismissLocalHint,
  FinishConnecting,
  GetConnectionState,
  GetSave,
  MoveAddress,
  PrepareSave,
  ProbeServer,
  RemoveAddress,
  ResolveServer,
  RetryRevocations,
  SaveImage,
  SignOut,
  StartConnecting,
  StartSigningInAgain,
  TokenRevoker,
  type ConnectConfig,
  type ImageTools,
  type QueueInfo,
  type SavingDeps,
} from '@magnest-ext/core';
import type { Browser } from 'wxt/browser';
import type { BackgroundApi } from '../messaging';
import type { SavingBrowser } from './saving/saving-browser';
import { SavingFlow, type MenuClick } from './saving/saving-flow';

export interface BackgroundDeps {
  /** `browser.storage.local`: the connection and the token. */
  readonly storage: Browser.storage.StorageArea;
  /** `browser.storage.session`: a sign-in in progress. */
  readonly sessionStorage: Browser.storage.StorageArea;
  readonly fetch: typeof fetch;
  readonly crypto: globalThis.Crypto;
  readonly config: ConnectConfig;
  readonly now: () => number;
  /** `indexedDB`: pending saves with their images (EXT-IMG-1). */
  readonly indexedDB: IDBFactory;
  /** Tabs, page scripts, windows and permissions for saving; faked in tests. */
  readonly savingBrowser: SavingBrowser;
  /** Decoding and cutting images (OffscreenCanvas in the worker); faked in tests. */
  readonly images: ImageTools;
}

export interface Background {
  readonly api: BackgroundApi;
  /** EXT-CONN-5: ends tokens that could not be ended when signing out; run whenever the worker wakes. */
  readonly retryRevocations: () => Promise<void>;
  /** EXT-IMG-1: a click on "Save to Magnest". */
  readonly onSaveClick: (click: MenuClick) => Promise<void>;
  /** EXT-IMG-1: the popup's port closed (page closed or left, popup closed). */
  readonly onPopupClosed: (id: string) => Promise<void>;
  /** The popup of a save (re)connected its port: it is still open. */
  readonly onPopupOpened: (id: string) => Promise<void>;
  /** Removes pending saves nobody finished; run whenever the worker wakes. */
  readonly cleanUpSaves: () => Promise<number>;
}

/** Until the queue exists (EXT-QUEUE-2), nothing waits in it. */
const emptyQueue: QueueInfo = { count: () => Promise.resolve(0) };

/**
 * Composition root: the only place that creates adapters and wires them into core use cases. Tests call it with
 * fakes of the browser and the network (MSW), so they run the real use cases and adapters.
 */
export function createBackground(deps: BackgroundDeps): Background {
  const store = new BrowserConnectionStore(deps.storage);
  const pending = new BrowserPendingSignInStore(deps.sessionStorage);
  const reader = new HttpServerInfoReader(deps.fetch);
  const crypto = new WebCryptoCrypto(deps.crypto);
  const tokens = new HttpAppTokenApi(deps.fetch);
  // One per worker run: an origin proven in this run is not asked again (EXT-CONN-4).
  const resolver = new ResolveServer(reader, new HttpIdentityProver(deps.fetch), crypto);
  const revoker = new TokenRevoker(resolver, tokens, store);
  const start = {
    probe: new ProbeServer(reader),
    resolver,
    store,
    pending,
    crypto,
    config: deps.config,
    now: deps.now,
  };

  const getConnectionState = new GetConnectionState(store);
  const checkConnection = new CheckConnection(store, resolver, tokens);
  const startConnecting = new StartConnecting(start);
  const startSigningInAgain = new StartSigningInAgain(start);
  const finishConnecting = new FinishConnecting({ pending, store, api: tokens, resolver, now: deps.now });
  const addAddress = new AddAddress(store, resolver);
  const removeAddress = new RemoveAddress(store);
  const moveAddress = new MoveAddress(store);
  const dismissLocalHint = new DismissLocalHint(store);
  const signOut = new SignOut(store, revoker);
  const changeServer = new ChangeServer(store, revoker, emptyQueue);
  const retryRevocations = new RetryRevocations(revoker, store);

  const server = new HttpSavingApi(deps.fetch);
  const saving: SavingDeps = {
    connections: store,
    resolver,
    collections: server,
    limits: server,
    saveOptions: server,
    sections: server,
    uploader: server,
    pending: new IndexedDbPendingSaveStore(deps.indexedDB),
    preferences: new BrowserSavePreferencesStore(deps.storage),
    images: deps.images,
    crypto,
    now: deps.now,
  };
  const prepareSave = new PrepareSave(saving);
  const saveImage = new SaveImage(saving);
  const cancelSave = new CancelSave(saving);
  const getSave = new GetSave(saving);
  const listSections = new ListSections(saving);
  const cleanUpSaves = new CleanUpPendingSaves(saving);
  const keepSave = new KeepSave(saving);
  const flow = new SavingFlow({
    browser: deps.savingBrowser,
    session: deps.sessionStorage,
    images: deps.images,
    connectionState: getConnectionState,
    prepare: prepareSave,
    cancel: cancelSave,
  });

  return {
    api: {
      getConnectionState: () => getConnectionState.run(),
      checkConnection: () => checkConnection.run(),
      startConnect: (address) => startConnecting.run(address),
      startSignInAgain: () => startSigningInAgain.run(),
      finishConnect: (result) => finishConnecting.run(result),
      addAddress: (address) => addAddress.run(address),
      removeAddress: (address) => removeAddress.run(address),
      moveAddress: ({ address, direction }) => moveAddress.run(address, direction),
      dismissLocalHint: () => dismissLocalHint.run(),
      signOut: () => signOut.run(),
      changeServer: (options) => changeServer.run(options),
      getSave: async (id) => (await getSave.run(id)) ?? null,
      saveImage: (request) => saveImage.run(request),
      getSections: (request) => listSections.run(request),
      resendSave: ({ id, duplicates }) => saveImage.resend(id, duplicates),
      cancelSave: (id) => flow.cancel(id),
      getOriginal: (id) => flow.getOriginal(id),
      allowOriginal: (id) => flow.allowOriginal(id),
      takeToolbarNotice: async () => (await flow.takeToolbarNotice()) ?? null,
    },
    retryRevocations: () => retryRevocations.run(),
    onSaveClick: (click) => flow.onMenuClick(click),
    onPopupClosed: (id) => flow.cancel(id),
    onPopupOpened: (id) => keepSave.run(id),
    cleanUpSaves: () => cleanUpSaves.run(),
  };
}
