/** The server's identity key (EXT-CONN-4): Ed25519, the raw 32-byte public key as base64url. */
export interface ServerIdentityKey {
  readonly algorithm: 'ed25519';
  readonly publicKey: string;
}

/** What a Magnest server says about itself (`GET /api/v1/server/info`). */
export interface ServerInfo {
  readonly apiVersion: string;
  readonly serverVersion: string;
  readonly installationType: 'home' | 'public';
  /** True while the first admin has not been created (API 1.1.0; absent = false). */
  readonly setupOpen: boolean;
  /** True on a public server reached over plain HTTP (API 1.1.0; absent = false). */
  readonly httpsRequired: boolean;
  /** Missing on servers older than API 1.1.0. */
  readonly identity?: ServerIdentityKey;
}
