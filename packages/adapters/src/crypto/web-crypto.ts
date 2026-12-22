import type { Crypto } from '@magnest-ext/core';

/** The `Crypto` port on WebCrypto (`globalThis.crypto` in the service worker; Node's in tests). Ed25519 needs Chrome 137+. */
export class WebCryptoCrypto implements Crypto {
  constructor(private readonly webCrypto: globalThis.Crypto = globalThis.crypto) {}

  randomBytes(length: number): Uint8Array {
    return this.webCrypto.getRandomValues(new Uint8Array(length));
  }

  async sha256(data: Uint8Array): Promise<Uint8Array> {
    return new Uint8Array(await this.webCrypto.subtle.digest('SHA-256', toBuffer(data)));
  }

  async verifyEd25519(publicKey: Uint8Array, message: Uint8Array, signature: Uint8Array): Promise<boolean> {
    try {
      const key = await this.webCrypto.subtle.importKey('raw', toBuffer(publicKey), { name: 'Ed25519' }, false, [
        'verify',
      ]);
      return await this.webCrypto.subtle.verify({ name: 'Ed25519' }, key, toBuffer(signature), toBuffer(message));
    } catch {
      return false;
    }
  }
}

/** WebCrypto wants an ArrayBuffer-backed view. */
function toBuffer(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  return new Uint8Array(bytes);
}
