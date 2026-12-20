import { FakeConnectionStore } from '@magnest-ext/testing';
import { GetConnectionState } from './get-connection-state';

describe('EXT-QUEUE-1: connection state', () => {
  it('is not connected before the first connection', async () => {
    expect(await new GetConnectionState(new FakeConnectionStore()).run()).toEqual({ kind: 'not-connected' });
  });
});
