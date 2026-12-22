import { asciiBytes, toBase64Url } from '../../shared';
import { isApiSupported } from '../domain/api-version';
import { authorizeUrl, type ConnectConfig } from '../domain/connect-request';
import type { AddressError } from '../domain/server-address';
import type { ConnectionStore } from '../ports/connection-store';
import type { Crypto } from '../ports/crypto';
import type { PendingSignIn, PendingSignInStore } from '../ports/pending-sign-in-store';
import type { ProbeServer } from './probe-server';
import type { ResolveServer } from './resolve-server';

/** The result of starting to connect: open the server's page, or why not (EXT-CONN-1). */
export type StartOutcome =
  | { readonly kind: 'sign-in'; readonly authorizeUrl: string }
  | { readonly kind: 'invalid-address'; readonly reason: AddressError }
  | { readonly kind: 'nothing-answers' | 'not-magnest' | 'setup-open' | 'too-old' | 'other-server' }
  | { readonly kind: 'https-required'; readonly httpsAddress: string };

interface Deps {
  readonly probe: ProbeServer;
  readonly resolver: ResolveServer;
  readonly store: ConnectionStore;
  readonly pending: PendingSignInStore;
  readonly crypto: Crypto;
  readonly config: ConnectConfig;
  readonly now: () => number;
}

/**
 * EXT-CONN-1: checks the address before any sign-in page opens (Magnest, setup finished, HTTPS where needed, API
 * new enough), then prepares the OAuth code flow with PKCE and keeps it for `FinishConnecting`.
 */
export class StartConnecting {
  constructor(private readonly deps: Deps) {}

  async run(input: string): Promise<StartOutcome> {
    const outcome = await this.deps.probe.run(input);
    if (outcome.kind !== 'found') return outcome;
    const { info, origin, address } = outcome;
    if (info.setupOpen) return { kind: 'setup-open' };
    if (info.httpsRequired) return { kind: 'https-required', httpsAddress: `https://${address.host}` };
    if (!isApiSupported(info.apiVersion) || !info.identity) return { kind: 'too-old' };
    return prepareSignIn(this.deps, { mode: 'new', address: address.text, origin, serverVersion: info.serverVersion });
  }
}

/** EXT-CONN-5, QUEUE-5: signs in again on the first address where the pinned server proves itself. */
export class StartSigningInAgain {
  constructor(private readonly deps: Deps) {}

  async run(): Promise<StartOutcome> {
    const connection = await this.deps.store.load();
    if (!connection) return { kind: 'nothing-answers' };
    const { checks, inUse } = await this.deps.resolver.all(connection.addresses, connection.serverKey);
    if (!inUse) {
      return { kind: checks.some((check) => check.status === 'other-server') ? 'other-server' : 'nothing-answers' };
    }
    return prepareSignIn(this.deps, {
      mode: 'again',
      address: inUse.address,
      origin: inUse.origin,
      serverVersion: inUse.info.serverVersion,
    });
  }
}

async function prepareSignIn(
  deps: Deps,
  target: Pick<PendingSignIn, 'mode' | 'address' | 'origin' | 'serverVersion'>,
): Promise<StartOutcome> {
  const codeVerifier = toBase64Url(deps.crypto.randomBytes(32));
  const codeChallenge = toBase64Url(await deps.crypto.sha256(asciiBytes(codeVerifier)));
  const state = toBase64Url(deps.crypto.randomBytes(16));
  const { redirectUri, platform } = deps.config;
  await deps.pending.save({ ...target, redirectUri, state, codeVerifier, startedAt: deps.now() });
  return {
    kind: 'sign-in',
    authorizeUrl: authorizeUrl({ origin: target.origin, redirectUri, codeChallenge, state, platform }),
  };
}
