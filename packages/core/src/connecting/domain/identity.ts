import { asciiBytes } from '../../shared';

/** How many random bytes the extension sends for each identity proof (core accepts 16 to 64). */
export const NONCE_BYTES = 32;

/**
 * The bytes the server signs to prove its identity (EXT-CONN-4, core `server-identity.md`): the UTF-8 bytes of
 * `magnest-identity-v1`, a line feed and the nonce exactly as sent.
 */
export function proofMessage(nonce: string): Uint8Array {
  return asciiBytes(`magnest-identity-v1\n${nonce}`);
}
