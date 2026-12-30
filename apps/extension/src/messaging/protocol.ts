import type {
  AddressChange,
  ChangeServerOutcome,
  ConnectionCheck,
  ConnectionState,
  FinishOutcome,
  SaveOutcome,
  SaveRequest,
  SaveView,
  SectionsAnswer,
  SectionsRequest,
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
  /** EXT-IMG-1: what the popup on the page shows for its save; `null` when the save is gone. */
  readonly getSave: (id: string) => Promise<SaveView | null>;
  /** EXT-IMG-1, 2, 4, 6, 7: "Save" in the popup on the page. */
  readonly saveImage: (request: SaveRequest) => Promise<SaveOutcome>;
  /** EXT-IMG-2: the sections of the collection chosen in the popup (API 1.5.0); never needed to save. */
  readonly getSections: (request: SectionsRequest) => Promise<SectionsAnswer>;
  /** EXT-IMG-6, 7: "Save anyway" (`save`) or "Try again" (`hold`). */
  readonly resendSave: (resend: Resend) => Promise<SaveOutcome>;
  /** EXT-IMG-1: "Cancel" or Escape; nothing is saved. */
  readonly cancelSave: (id: string) => Promise<void>;
  /** EXT-IMG-5: "Get the original" opens the window that asks for access to all websites. */
  readonly getOriginal: (id: string) => Promise<void>;
  /** EXT-IMG-5: from that window, after the browser granted access. */
  readonly allowOriginal: (id: string) => Promise<OriginalResult>;
  /** EXT-IMG-1: what the toolbar popup must say once, e.g. that Magnest cannot save images from the page. */
  readonly takeToolbarNotice: () => Promise<ToolbarNotice | null>;
}

/**
 * EXT-IMG-1: the save popup keeps a port with this name and its save id open while it is on the page; the background
 * cancels the save when the port closes (page closed or left, popup closed).
 */
export const SAVE_PORT_PREFIX = 'magnest-save:';

/** EXT-IMG-1: a notice the toolbar popup shows once. */
export type ToolbarNotice = 'cannot-save-here';

/** EXT-IMG-5: what reading the original gave after the user allowed every website. */
export type OriginalResult = 'replaced' | 'still-blocked' | 'gone';

export interface Resend {
  readonly id: string;
  readonly duplicates: 'hold' | 'save';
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
  getSave(id: string): SaveView | null;
  saveImage(request: SaveRequest): SaveOutcome;
  getSections(request: SectionsRequest): SectionsAnswer;
  resendSave(resend: Resend): SaveOutcome;
  cancelSave(id: string): void;
  getOriginal(id: string): void;
  allowOriginal(id: string): OriginalResult;
  takeToolbarNotice(): ToolbarNotice | null;
}
