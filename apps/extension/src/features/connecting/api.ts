import { useMutation, useQuery } from '@tanstack/react-query';
import { useServices } from '../../app';

export const connectionStateKey = ['connection-state'] as const;

/** EXT-QUEUE-1: whether the extension is connected, from the background. */
export function useConnectionState() {
  const { background } = useServices();
  return useQuery({ queryKey: connectionStateKey, queryFn: () => background.getConnectionState() });
}

/** EXT-CONN-1: checks an address for a Magnest server, in the background. */
export function useProbeServer() {
  const { background } = useServices();
  return useMutation({ mutationFn: (address: string) => background.probeServer(address) });
}
