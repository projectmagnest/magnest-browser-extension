import { fromBase64Url, proofMessage, toBase64Url } from '@magnest-ext/core';
import { createServerKeyPair } from '@magnest-ext/testing';
import { WebCryptoCrypto } from './web-crypto';

const crypto = new WebCryptoCrypto();
const bytes = (text: string) => fromBase64Url(text) ?? new Uint8Array();

describe('EXT-CONN-4: checking the signature of the server', () => {
  it('accepts a real Ed25519 proof and refuses a changed one', async () => {
    const key = await createServerKeyPair();
    const proof = await key.prove('bm9uY2U');

    expect(await crypto.verifyEd25519(bytes(key.publicKey), proofMessage('bm9uY2U'), bytes(proof.signature))).toBe(
      true,
    );
    expect(await crypto.verifyEd25519(bytes(key.publicKey), proofMessage('other'), bytes(proof.signature))).toBe(false);
    const other = await createServerKeyPair();
    expect(await crypto.verifyEd25519(bytes(other.publicKey), proofMessage('bm9uY2U'), bytes(proof.signature))).toBe(
      false,
    );
  });

  it('refuses a malformed key instead of throwing', async () => {
    expect(await crypto.verifyEd25519(new Uint8Array(3), proofMessage('x'), new Uint8Array(64))).toBe(false);
  });
});

describe('EXT-CONN-1: PKCE', () => {
  it('derives the S256 challenge of RFC 7636 appendix B', async () => {
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
    const challenge = toBase64Url(await crypto.sha256(Uint8Array.from(verifier, (c) => c.charCodeAt(0))));

    expect(challenge).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });

  it('gives fresh random bytes', () => {
    expect(crypto.randomBytes(32)).toHaveLength(32);
    expect(toBase64Url(crypto.randomBytes(32))).not.toBe(toBase64Url(crypto.randomBytes(32)));
  });
});
