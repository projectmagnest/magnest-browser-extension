import { BrowserConnectionStore, HttpServerInfoReader } from '@magnest-ext/adapters';
import { GetConnectionState, ProbeServer } from '@magnest-ext/core';
import type { Browser } from 'wxt/browser';
import type { BackgroundApi } from '../messaging';

export interface BackgroundDeps {
  readonly storage: Browser.storage.StorageArea;
  readonly fetch: typeof fetch;
}

/**
 * Composition root: the only place that creates adapters and wires them into core use cases. Tests call it with
 * fakes of the browser and the network (MSW), so they run the real use cases and adapters.
 */
export function createBackgroundApi(deps: BackgroundDeps): BackgroundApi {
  const getConnectionState = new GetConnectionState(new BrowserConnectionStore(deps.storage));
  const probeServer = new ProbeServer(new HttpServerInfoReader(deps.fetch));
  return {
    getConnectionState: () => getConnectionState.run(),
    probeServer: (address) => probeServer.run(address),
  };
}
