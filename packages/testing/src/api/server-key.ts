import { proofMessage, toBase64Url } from '@magnest-ext/core';

/** A real Ed25519 identity key pair for a fake server (WebCrypto), as magnest-core has one. */
export interface ServerKeyPair {
  /** Raw 32-byte public key, base64url, as in `server/info` and the token answer. */
  readonly publicKey: string;
  /** The identity proof for a nonce, as `POST /api/v1/server/identity-proof` answers it. */
  prove(nonce: string): Promise<{ publicKey: string; signature: string }>;
}

export async function createServerKeyPair(): Promise<ServerKeyPair> {
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const publicKey = toBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
  return {
    publicKey,
    async prove(nonce) {
      const message = new Uint8Array(proofMessage(nonce));
      const signature = await crypto.subtle.sign({ name: 'Ed25519' }, pair.privateKey, message);
      return { publicKey, signature: toBase64Url(new Uint8Array(signature)) };
    },
  };
}
