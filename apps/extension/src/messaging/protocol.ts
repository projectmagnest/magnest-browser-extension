import type {
  AddressChange,
  ChangeServerOutcome,
  ConnectionCheck,
  ConnectionState,
  FinishOutcome,
  SignInWindowResult,
  StartOutcome,
} from '@magnest-ext/core';

/**
 * Everything UI code may ask the background service worker. The background owns all state and is the only part
 * that talks to the server (docs/messaging.md). Arguments and results must be plain JSON data. The access token
 * never appears here.
 */
export interface BackgroundApi {
  /** From storage only, fast: not connected, connected or signed out. */
  readonly getConnectionState: () => Promise<ConnectionState>;
  /** EXT-CONN-2, 4, QUEUE-1: every address with its status, the one in use, and whether the token still works. */
  readonly checkConnection: () => Promise<ConnectionCheck>;
  /** EXT-CONN-1: checks the address and prepares the sign-in. Host permission must be granted before. */
  readonly startConnect: (address: string) => Promise<StartOutcome>;
  /** EXT-CONN-5: prepares signing in again on the connected server. */
  readonly startSignInAgain: () => Promise<StartOutcome>;
  /** EXT-CONN-1: what the sign-in window returned. */
  readonly finishConnect: (result: SignInWindowResult) => Promise<FinishOutcome>;
  /** EXT-CONN-2: host permission must be granted before. */
  readonly addAddress: (address: string) => Promise<AddressChange>;
  readonly removeAddress: (address: string) => Promise<AddressChange>;
  readonly moveAddress: (move: AddressMove) => Promise<AddressChange>;
  /** EXT-CONN-3 */
  readonly dismissLocalHint: () => Promise<ConnectionState>;
  /** EXT-CONN-5 */
  readonly signOut: () => Promise<ConnectionState>;
  readonly changeServer: (options: { readonly confirmed: boolean }) => Promise<ChangeServerOutcome>;
}

export interface AddressMove {
  readonly address: string;
  readonly direction: 'up' | 'down';
}

/** The same operations as @webext-core/messaging protocol: one message per operation, one argument at most. */
export interface ProtocolMap {
  getConnectionState(): ConnectionState;
  checkConnection(): ConnectionCheck;
  startConnect(address: string): StartOutcome;
  startSignInAgain(): StartOutcome;
  finishConnect(result: SignInWindowResult): FinishOutcome;
  addAddress(address: string): AddressChange;
  removeAddress(address: string): AddressChange;
  moveAddress(move: AddressMove): AddressChange;
  dismissLocalHint(): ConnectionState;
  signOut(): ConnectionState;
  changeServer(options: { readonly confirmed: boolean }): ChangeServerOutcome;
}
