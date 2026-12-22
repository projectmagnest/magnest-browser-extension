import {
  BrowserConnectionStore,
  BrowserPendingSignInStore,
  HttpAppTokenApi,
  HttpIdentityProver,
  HttpServerInfoReader,
  WebCryptoCrypto,
} from '@magnest-ext/adapters';
import {
  AddAddress,
  ChangeServer,
  CheckConnection,
  DismissLocalHint,
  FinishConnecting,
  GetConnectionState,
  MoveAddress,
  ProbeServer,
  RemoveAddress,
  ResolveServer,
  RetryRevocations,
  SignOut,
  StartConnecting,
  StartSigningInAgain,
  TokenRevoker,
  type ConnectConfig,
  type QueueInfo,
} from '@magnest-ext/core';
import type { Browser } from 'wxt/browser';
import type { BackgroundApi } from '../messaging';

export interface BackgroundDeps {
  /** `browser.storage.local`: the connection and the token. */
  readonly storage: Browser.storage.StorageArea;
  /** `browser.storage.session`: a sign-in in progress. */
  readonly sessionStorage: Browser.storage.StorageArea;
  readonly fetch: typeof fetch;
  readonly crypto: globalThis.Crypto;
  readonly config: ConnectConfig;
  readonly now: () => number;
}

export interface Background {
  readonly api: BackgroundApi;
  /** EXT-CONN-5: ends tokens that could not be ended when signing out; run whenever the worker wakes. */
  readonly retryRevocations: () => Promise<void>;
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
    },
    retryRevocations: () => retryRevocations.run(),
  };
}
