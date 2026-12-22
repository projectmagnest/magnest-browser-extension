import { connection, FakeConnectionStore } from '@magnest-ext/testing/fakes';
import { GetConnectionState } from './get-connection-state';

describe('EXT-QUEUE-1: connection state', () => {
  it('is not connected before the first connection', async () => {
    expect(await new GetConnectionState(new FakeConnectionStore()).run()).toEqual({ kind: 'not-connected' });
  });

  it('is the stored connection, without the token', async () => {
    const state = await new GetConnectionState(new FakeConnectionStore(connection())).run();

    expect(state).toMatchObject({ kind: 'connected', user: { displayName: 'Alex' } });
    expect(state).not.toHaveProperty('token');
  });
});
