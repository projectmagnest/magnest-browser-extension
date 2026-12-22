import { ProbeServer, ResolveServer, TokenRevoker, type ConnectConfig, type OriginAnswer } from '@magnest-ext/core';
import { FakeAppTokenApi } from './app-token-api';
import { FakeConnectionStore, FakePendingSignInStore } from './connection-store';
import { FakeCrypto, FakeIdentityProver, type FakeProof } from './crypto';
import { FakeServerInfoReader } from './server-info-reader';

export const REDIRECT_URI = 'https://abcdefghijklmnopabcdefghijklmnop.chromiumapp.org/';
export const config: ConnectConfig = { platform: 'chrome', redirectUri: REDIRECT_URI };

/** Fakes for one test: which origins answer `server/info` and how they answer identity proofs. */
export function fakeConnectingWorld(network: {
  readonly info?: Readonly<Record<string, OriginAnswer>>;
  readonly proofs?: Readonly<Record<string, FakeProof>>;
}) {
  const reader = new FakeServerInfoReader(network.info ?? {});
  const prover = new FakeIdentityProver(network.proofs ?? {});
  const crypto = new FakeCrypto();
  const store = new FakeConnectionStore();
  const pending = new FakePendingSignInStore();
  const api = new FakeAppTokenApi();
  const resolver = new ResolveServer(reader, prover, crypto);
  const clock = { now: 1_000_000 };
  return {
    reader,
    prover,
    crypto,
    store,
    pending,
    api,
    resolver,
    clock,
    now: () => clock.now,
    probe: new ProbeServer(reader),
    revoker: new TokenRevoker(resolver, api, store),
    config,
  };
}
