import { connection } from '@magnest-ext/testing/fakes';
import { toConnectionState } from './connection';
import { proofMessage } from './identity';

describe('EXT-CONN-1, 3: what pages see of the connection', () => {
  it('never contains the token', () => {
    const state = toConnectionState(connection());

    expect(state).toEqual({
      kind: 'connected',
      addresses: ['nas:8080'],
      user: { username: 'alex', displayName: 'Alex' },
      serverVersion: '0.2.0',
      localHint: true,
    });
    expect(JSON.stringify(state)).not.toContain('mgn_');
  });

  it('is not connected without a stored connection', () => {
    expect(toConnectionState(undefined)).toEqual({ kind: 'not-connected' });
  });

  it('has no local hint when an address works from outside', () => {
    expect(toConnectionState(connection({ addresses: ['nas:8080', 'magnest.tail1234.ts.net'] }))).toMatchObject({
      localHint: false,
    });
  });
});

describe('EXT-CONN-4: what the server signs', () => {
  it('is the prefix, a line feed and the nonce', () => {
    expect(String.fromCharCode(...proofMessage('abc'))).toBe('magnest-identity-v1\nabc');
  });
});
