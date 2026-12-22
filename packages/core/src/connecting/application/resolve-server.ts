import { fromBase64Url, toBase64Url } from '../../shared';
import { isLocalAddress } from '../domain/local-address';
import type { AddressCheck } from '../domain/connection';
import { NONCE_BYTES, proofMessage } from '../domain/identity';
import { ADDRESS_TIMEOUT_MS } from '../domain/probe';
import { candidateOrigins, parseServerAddress } from '../domain/server-address';
import type { ServerInfo } from '../domain/server-info';
import type { Crypto } from '../ports/crypto';
import type { IdentityProver } from '../ports/identity-prover';
import type { ServerInfoReader } from '../ports/server-info-reader';

/** What one address of the connected server answered. */
export type AddressResult =
  | { readonly status: 'ok'; readonly origin: string; readonly info: ServerInfo }
  | { readonly status: 'no-answer' | 'other-server' | 'not-magnest' };

export interface InUse {
  readonly address: string;
  readonly origin: string;
  readonly info: ServerInfo;
}

/**
 * Finds the address to use (EXT-CONN-2) and makes sure it is the pinned server (EXT-CONN-4). Addresses are tried in
 * the user's order; each origin gets `ADDRESS_TIMEOUT_MS` for `server/info` and again for the identity proof.
 *
 * An origin that proved the key is remembered while this object lives (one service-worker run), so later calls in
 * the same run skip the proof; any failure to answer forgets it. A new run proves again: "each time the extension
 * starts to use an address".
 */
export class ResolveServer {
  private readonly proven = new Set<string>();

  constructor(
    private readonly reader: ServerInfoReader,
    private readonly prover: IdentityProver,
    private readonly crypto: Crypto,
  ) {}

  /** The first address in order that proves the key, or `undefined` when none does. */
  async first(addresses: readonly string[], serverKey: string): Promise<InUse | undefined> {
    for (const address of addresses) {
      const result = await this.check(address, serverKey);
      if (result.status === 'ok') return { address, origin: result.origin, info: result.info };
    }
    return undefined;
  }

  /** Every address at once, for the settings: statuses and the one in use. */
  async all(
    addresses: readonly string[],
    serverKey: string,
  ): Promise<{ readonly checks: readonly AddressCheck[]; readonly inUse?: InUse }> {
    const results = await Promise.all(addresses.map((address) => this.check(address, serverKey)));
    let inUse: InUse | undefined;
    const checks = addresses.map((address, index): AddressCheck => {
      const result = results[index] ?? { status: 'no-answer' };
      const local = isLocalAddress(address);
      if (result.status !== 'ok') return { address, status: result.status, local };
      if (inUse) return { address, status: 'answers', local };
      inUse = { address, origin: result.origin, info: result.info };
      return { address, status: 'in-use', local };
    });
    return inUse ? { checks, inUse } : { checks };
  }

  /** One address: is the pinned server there? */
  async check(address: string, serverKey: string): Promise<AddressResult> {
    const parsed = parseServerAddress(address);
    if (!parsed.ok) return { status: 'no-answer' };
    let answered = false;
    for (const origin of candidateOrigins(parsed.value)) {
      const answer = await this.reader.read(origin, { timeoutMs: ADDRESS_TIMEOUT_MS });
      if (answer.kind === 'no-answer') {
        this.forget(origin);
        continue;
      }
      answered = true;
      // A public server over plain HTTP refuses tokens: try the next origin instead.
      if (answer.kind === 'not-magnest' || answer.info.httpsRequired) {
        this.forget(origin);
        continue;
      }
      if (answer.info.identity?.publicKey !== serverKey) {
        // Something else answers here now: an earlier proof no longer counts.
        this.forget(origin);
        if (answer.info.identity) return { status: 'other-server' };
      }
      const proof = await this.prove(origin, serverKey);
      if (proof === 'proven') return { status: 'ok', origin, info: answer.info };
      if (proof === 'other-server') return { status: 'other-server' };
    }
    return { status: answered ? 'not-magnest' : 'no-answer' };
  }

  /** Has the server at this origin proved that it holds `serverKey`? */
  async prove(origin: string, serverKey: string): Promise<'proven' | 'other-server' | 'no-answer'> {
    const id = `${origin} ${serverKey}`;
    if (this.proven.has(id)) return 'proven';
    const nonce = toBase64Url(this.crypto.randomBytes(NONCE_BYTES));
    const answer = await this.prover.prove(origin, nonce, { timeoutMs: ADDRESS_TIMEOUT_MS });
    if (answer.kind === 'no-answer') {
      this.forget(origin);
      return 'no-answer';
    }
    if (answer.kind === 'refused' || answer.publicKey !== serverKey) return 'other-server';
    const key = fromBase64Url(serverKey);
    const signature = fromBase64Url(answer.signature);
    const valid =
      key !== undefined &&
      signature !== undefined &&
      (await this.crypto.verifyEd25519(key, proofMessage(nonce), signature));
    if (!valid) return 'other-server';
    this.proven.add(id);
    return 'proven';
  }

  private forget(origin: string): void {
    for (const id of this.proven) if (id.startsWith(`${origin} `)) this.proven.delete(id);
  }
}
