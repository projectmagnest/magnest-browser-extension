import type { ConnectionState, StartOutcome } from '@magnest-ext/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useServices } from '../../app';
import type { AddressMove } from '../../messaging';
import type { SignInFailure } from './messages';

export const connectionStateKey = ['connection-state'] as const;
export const connectionCheckKey = ['connection-check'] as const;

/** EXT-QUEUE-1: whether the extension is connected, from storage (fast, no network). */
export function useConnectionState() {
  const { background } = useServices();
  return useQuery({ queryKey: connectionStateKey, queryFn: () => background.getConnectionState() });
}

/** EXT-CONN-2, 4, QUEUE-1: addresses with their status and the one in use (asks the server). */
export function useConnectionCheck(enabled = true) {
  const { background } = useServices();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: connectionCheckKey,
    enabled,
    queryFn: async () => {
      const stateBefore = queryClient.getQueryState(connectionStateKey)?.dataUpdatedAt;
      const check = await background.checkConnection();
      // The check may find out that the server signed the extension out (EXT-QUEUE-5). An action that changed the
      // state while the check ran (sign out, change server) wins: its state is newer.
      if (queryClient.getQueryState(connectionStateKey)?.dataUpdatedAt === stateBefore) {
        queryClient.setQueryData(connectionStateKey, check.state);
      }
      return check;
    },
  });
}

/** After a change in the background: show its new state, and check the addresses again. */
function useStateUpdate() {
  const queryClient = useQueryClient();
  return (state: ConnectionState) => {
    queryClient.setQueryData(connectionStateKey, state);
    void queryClient.invalidateQueries({ queryKey: connectionCheckKey });
  };
}

export type SignInPhase = 'idle' | 'checking' | 'waiting';
export type SignInResult =
  { readonly kind: 'connected' } | { readonly kind: 'failed'; readonly failure: SignInFailure };

/**
 * EXT-CONN-1, 5: the whole sign-in. The background checks the server and prepares the request; the page opens the
 * server's sign-in window (it needs the page); the background then exchanges the code and checks the identity.
 */
export function useSignIn() {
  const { background, launchSignInWindow } = useServices();
  const update = useStateUpdate();
  const [phase, setPhase] = useState<SignInPhase>('idle');

  const run = async (start: () => Promise<StartOutcome>): Promise<SignInResult> => {
    setPhase('checking');
    try {
      const started = await start();
      if (started.kind !== 'sign-in') return { kind: 'failed', failure: started };
      setPhase('waiting');
      const finished = await background.finishConnect(await launchSignInWindow(started.authorizeUrl));
      if (finished.kind !== 'connected') return { kind: 'failed', failure: finished };
      update(finished.state);
      return { kind: 'connected' };
    } catch {
      return { kind: 'failed', failure: { kind: 'unexpected' } };
    } finally {
      setPhase('idle');
    }
  };
  return { phase, run };
}

/** EXT-CONN-2: add, remove and reorder addresses. */
export function useAddressChanges() {
  const { background } = useServices();
  const update = useStateUpdate();
  const after = (change: Awaited<ReturnType<typeof background.addAddress>>) => {
    if (change.kind === 'changed') update(change.state);
    return change;
  };
  return {
    add: useMutation({ mutationFn: async (address: string) => after(await background.addAddress(address)) }),
    remove: useMutation({ mutationFn: async (address: string) => after(await background.removeAddress(address)) }),
    move: useMutation({ mutationFn: async (move: AddressMove) => after(await background.moveAddress(move)) }),
  };
}

/** EXT-CONN-3, 5: dismiss the local hint, sign out, change server. */
export function useAccountActions() {
  const { background } = useServices();
  const update = useStateUpdate();
  const queryClient = useQueryClient();
  return {
    dismissLocalHint: useMutation({
      mutationFn: async () => {
        update(await background.dismissLocalHint());
      },
    }),
    signOut: useMutation({
      mutationFn: async () => {
        update(await background.signOut());
      },
    }),
    changeServer: useMutation({
      mutationFn: async (confirmed: boolean) => {
        const outcome = await background.changeServer({ confirmed });
        if (outcome.kind === 'changed') {
          queryClient.setQueryData(connectionStateKey, { kind: 'not-connected' });
          queryClient.removeQueries({ queryKey: connectionCheckKey });
        }
        return outcome;
      },
    }),
  };
}
