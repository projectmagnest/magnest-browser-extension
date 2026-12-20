import type { ConnectionState, ProbeOutcome } from '@magnest-ext/core';
import type { ExtensionServices } from '../app';

/**
 * Fake ExtensionServices for component tests: answers from fields that the test sets, records calls.
 * Pages are tested against this, never against the real messaging or browser.
 */
export class FakeServices implements ExtensionServices {
  connectionState: ConnectionState | Error = { kind: 'not-connected' };
  probeOutcome: ProbeOutcome | Error = { kind: 'nothing-answers' };
  permissionGranted = true;
  readonly calls: string[] = [];

  readonly background = {
    getConnectionState: (): Promise<ConnectionState> => this.answer('getConnectionState', this.connectionState),
    probeServer: (address: string): Promise<ProbeOutcome> => this.answer(`probeServer ${address}`, this.probeOutcome),
  };

  requestHostPermission = (pattern: string): Promise<boolean> => {
    this.calls.push(`requestHostPermission ${pattern}`);
    return Promise.resolve(this.permissionGranted);
  };

  openSettings = (): Promise<void> => {
    this.calls.push('openSettings');
    return Promise.resolve();
  };

  closePopup = (): void => {
    this.calls.push('closePopup');
  };

  private answer<T>(call: string, value: T | Error): Promise<T> {
    this.calls.push(call);
    return value instanceof Error ? Promise.reject(value) : Promise.resolve(value);
  }
}
