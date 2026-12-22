/** What an origin answered to `POST /api/v1/server/identity-proof`. */
export type ProofAnswer =
  | { readonly kind: 'signature'; readonly publicKey: string; readonly signature: string }
  | { readonly kind: 'refused' }
  | { readonly kind: 'no-answer' };

/** Asks a server to sign a nonce (EXT-CONN-4). Never throws. */
export interface IdentityProver {
  prove(origin: string, nonce: string, options: { readonly timeoutMs: number }): Promise<ProofAnswer>;
}
