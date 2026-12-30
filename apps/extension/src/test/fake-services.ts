import type {
  AddressChange,
  ChangeServerOutcome,
  ConnectionCheck,
  ConnectionState,
  FinishOutcome,
  SaveOutcome,
  SaveView,
  SectionsAnswer,
  SignInWindowResult,
  StartOutcome,
} from '@magnest-ext/core';
import type { ExtensionServices } from '../app';
import type { BackgroundApi, OriginalResult, ToolbarNotice } from '../messaging';

/** Answers of the fake background; a test sets the ones it needs. An `Error` makes the call fail. */
export interface FakeAnswers {
  connectionState: ConnectionState | Error;
  check: ConnectionCheck | Error;
  start: StartOutcome | Error;
  finish: FinishOutcome | Error;
  addressChange: AddressChange | Error;
  changeServer: ChangeServerOutcome | Error;
  /** EXT-IMG: the view of the open save (`null`: gone). */
  save: SaveView | null | Error;
  /** What `saveImage` and `resendSave` answer, in order; the last one repeats. */
  saveOutcomes: (SaveOutcome | Error)[];
  original: OriginalResult | Error;
  /** EXT-IMG-2: the sections by collection id; a collection not listed has none. */
  sections: Record<string, SectionsAnswer | Error>;
  toolbarNotice: ToolbarNotice | null;
}

/**
 * Fake ExtensionServices for component tests: answers from fields that the test sets, records calls.
 * Pages are tested against this, never against the real messaging or browser.
 */
export class FakeServices implements ExtensionServices {
  readonly answers: FakeAnswers = {
    connectionState: { kind: 'not-connected' },
    check: { state: { kind: 'not-connected' }, checks: [] },
    start: { kind: 'nothing-answers' },
    finish: { kind: 'cancelled' },
    addressChange: { kind: 'refused', reason: 'invalid' },
    changeServer: { kind: 'changed' },
    save: null,
    saveOutcomes: [{ kind: 'saved', itemUrl: 'http://nas:8080/items/item-1', target: { kind: 'unsorted' } }],
    original: 'replaced',
    sections: {},
    toolbarNotice: null,
  };
  /** While a collection has a promise here, its sections answer only when it resolves (answers out of order). */
  readonly sectionsDelay = new Map<string, Promise<void>>();
  /** While set, `saveImage` and `resendSave` answer only when this promise resolves. */
  saveDelay: Promise<void> | undefined;
  permissionGranted = true;
  /** While set, `checkConnection` answers only when this promise resolves. */
  checkDelay: Promise<void> | undefined;
  /** The server no longer accepts the token: the next check finds the extension signed out. */
  serverSignedOut = false;
  signInWindow: SignInWindowResult = { kind: 'redirect', url: 'https://x.chromiumapp.org/?code=c&state=s' };
  readonly calls: string[] = [];

  readonly background: BackgroundApi = {
    getConnectionState: () => this.answer('getConnectionState', this.answers.connectionState),
    // The check always reports the current state, as the real background does.
    checkConnection: () => {
      const answer = this.answer('checkConnection', this.withCurrentState(this.answers.check));
      // A slow check answers what was true when it started.
      return this.checkDelay ? this.checkDelay.then(() => answer) : answer;
    },
    startConnect: (address) => this.answer(`startConnect ${address}`, this.answers.start),
    startSignInAgain: () => this.answer('startSignInAgain', this.answers.start),
    finishConnect: (result) => this.answer(`finishConnect ${result.kind}`, this.remember(this.answers.finish)),
    addAddress: (address) => this.answer(`addAddress ${address}`, this.remember(this.answers.addressChange)),
    removeAddress: (address) => this.answer(`removeAddress ${address}`, this.remember(this.answers.addressChange)),
    moveAddress: ({ address, direction }) =>
      this.answer(`moveAddress ${address} ${direction}`, this.remember(this.answers.addressChange)),
    dismissLocalHint: () => this.answer('dismissLocalHint', this.rememberState(this.stateAfter('dismissLocalHint'))),
    signOut: () => this.answer('signOut', this.rememberState(this.stateAfter('signOut'))),
    changeServer: ({ confirmed }) => {
      const outcome = this.answers.changeServer;
      if (!(outcome instanceof Error) && outcome.kind === 'changed')
        this.answers.connectionState = { kind: 'not-connected' };
      return this.answer(`changeServer ${String(confirmed)}`, outcome);
    },
    getSave: (id) => this.answer(`getSave ${id}`, this.answers.save),
    saveImage: ({ id, choice, mode, section }) => {
      const target =
        choice.kind === 'collection' ? choice.id : choice.kind === 'new' ? `new:${choice.name}` : 'unsorted';
      const into = section ? ` section ${section.id}` : '';
      return this.nextOutcome(`saveImage ${id} ${target} ${mode}${into}`);
    },
    getSections: ({ saveId, collectionId }) => {
      const answer = this.answer<SectionsAnswer>(
        `getSections ${saveId} ${collectionId}`,
        this.answers.sections[collectionId] ?? { kind: 'none' },
      );
      const delay = this.sectionsDelay.get(collectionId);
      return delay ? delay.then(() => answer) : answer;
    },
    resendSave: ({ id, duplicates }) => this.nextOutcome(`resendSave ${id} ${duplicates}`),
    cancelSave: (id) => this.answer(`cancelSave ${id}`, undefined),
    getOriginal: (id) => this.answer(`getOriginal ${id}`, undefined),
    allowOriginal: (id) => this.answer(`allowOriginal ${id}`, this.answers.original),
    takeToolbarNotice: () => {
      const notice = this.answers.toolbarNotice;
      this.answers.toolbarNotice = null;
      return this.answer('takeToolbarNotice', notice);
    },
  };

  /** What `dismissLocalHint` and `signOut` answer; defaults to the current state. */
  stateAfterAction: Partial<Record<'dismissLocalHint' | 'signOut', ConnectionState>> = {};

  requestHostPermission = (origins: readonly string[]): Promise<boolean> => {
    this.calls.push(`requestHostPermission ${origins.join(' ')}`);
    return Promise.resolve(this.permissionGranted);
  };

  launchSignInWindow = (url: string): Promise<SignInWindowResult> => {
    this.calls.push(`launchSignInWindow ${url}`);
    return Promise.resolve(this.signInWindow);
  };

  openSettings = (): Promise<void> => {
    this.calls.push('openSettings');
    return Promise.resolve();
  };

  openTab = (url: string): Promise<void> => {
    this.calls.push(`openTab ${url}`);
    return Promise.resolve();
  };

  closePopup = (): void => {
    this.calls.push('closePopup');
  };

  connectSave = (id: string): (() => void) => {
    this.calls.push(`connectSave ${id}`);
    return () => {
      this.calls.push(`disconnectSave ${id}`);
    };
  };

  private nextOutcome(call: string): Promise<SaveOutcome> {
    const outcomes = this.answers.saveOutcomes;
    const outcome = (outcomes.length > 1 ? outcomes.shift() : outcomes[0]) ?? new Error('no outcome');
    const answer = this.answer(call, outcome);
    return this.saveDelay ? this.saveDelay.then(() => answer) : answer;
  }

  private stateAfter(action: 'dismissLocalHint' | 'signOut'): ConnectionState | Error {
    return this.stateAfterAction[action] ?? this.answers.connectionState;
  }

  /** A result that carries a new state becomes the current state. */
  private remember<T extends { kind: string; state?: ConnectionState }>(value: T | Error): T | Error {
    if (!(value instanceof Error) && value.state) this.answers.connectionState = value.state;
    return value;
  }

  private rememberState(value: ConnectionState | Error): ConnectionState | Error {
    if (!(value instanceof Error)) this.answers.connectionState = value;
    return value;
  }

  private withCurrentState(check: ConnectionCheck | Error): ConnectionCheck | Error {
    const state = this.answers.connectionState;
    if (check instanceof Error || state instanceof Error) return check;
    if (this.serverSignedOut && state.kind === 'connected') {
      // Like the real check after a 401: the connection becomes signed out (EXT-QUEUE-5).
      this.answers.connectionState = { ...state, kind: 'signed-out' };
      return { ...check, state: this.answers.connectionState };
    }
    return { ...check, state };
  }

  private answer<T>(call: string, value: T | Error): Promise<T> {
    this.calls.push(call);
    return value instanceof Error ? Promise.reject(value) : Promise.resolve(value);
  }
}
