import {
  asciiBytes,
  proofMessage,
  toBase64Url,
  type Crypto,
  type IdentityProver,
  type ProofAnswer,
} from '@magnest-ext/core';

/**
 * A stand-in signature for unit tests: deterministic, and valid only for this key and message. Integration tests use
 * real Ed25519 (WebCrypto) instead.
 */
export function fakeSignature(publicKey: string, message: Uint8Array): string {
  return toBase64Url(asciiBytes(`signed:${publicKey}:${toBase64Url(message)}`));
}

interface Digest {
  digest(algorithm: 'SHA-256', data: Uint8Array): Promise<ArrayBuffer>;
}

/** Deterministic random bytes, real SHA-256 (WebCrypto), and the fake signature scheme above. */
export class FakeCrypto implements Crypto {
  private next = 0;

  randomBytes(length: number): Uint8Array {
    return Uint8Array.from({ length }, () => (this.next++ * 37 + 11) & 0xff);
  }

  async sha256(data: Uint8Array): Promise<Uint8Array> {
    // Typed locally: core's tests compile this file without DOM types.
    const { subtle } = (globalThis as unknown as { crypto: { subtle: Digest } }).crypto;
    return new Uint8Array(await subtle.digest('SHA-256', data));
  }

  verifyEd25519(publicKey: Uint8Array, message: Uint8Array, signature: Uint8Array): Promise<boolean> {
    return Promise.resolve(toBase64Url(signature) === fakeSignature(toBase64Url(publicKey), message));
  }
}

/** What an origin does when asked for a proof: sign with a key, sign wrongly, refuse, or not answer. */
export type FakeProof = { readonly key: string } | { readonly badSignatureFor: string } | 'refused';

/** Answers identity proofs per origin with the fake signature scheme; origins not in the table do not answer. */
export class FakeIdentityProver implements IdentityProver {
  readonly calls: { origin: string; nonce: string }[] = [];

  constructor(private readonly servers: Readonly<Record<string, FakeProof>>) {}

  prove(origin: string, nonce: string): Promise<ProofAnswer> {
    this.calls.push({ origin, nonce });
    const server = this.servers[origin];
    if (server === undefined) return Promise.resolve({ kind: 'no-answer' });
    if (server === 'refused') return Promise.resolve({ kind: 'refused' });
    if ('badSignatureFor' in server) {
      return Promise.resolve({ kind: 'signature', publicKey: server.badSignatureFor, signature: 'AAAA' });
    }
    return Promise.resolve({
      kind: 'signature',
      publicKey: server.key,
      signature: fakeSignature(server.key, proofMessage(nonce)),
    });
  }
}
