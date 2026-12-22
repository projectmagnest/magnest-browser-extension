/** A sign-in that was started and waits for the server's redirect (kept in `storage.session`). */
export interface PendingSignIn {
  readonly mode: 'new' | 'again';
  readonly address: string;
  readonly origin: string;
  readonly serverVersion: string;
  readonly redirectUri: string;
  readonly state: string;
  readonly codeVerifier: string;
  readonly startedAt: number;
}

export interface PendingSignInStore {
  load(): Promise<PendingSignIn | undefined>;
  save(pending: PendingSignIn): Promise<void>;
  clear(): Promise<void>;
}
