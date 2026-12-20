import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ServicesContext, type ExtensionServices } from './services';

/** Providers every extension page needs. Tests use the same, with fake services. */
export function AppProviders({ services, children }: { services: ExtensionServices; children: ReactNode }) {
  // The background answers quickly and owns the state, so no retries: an error is shown at once.
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={queryClient}>
      <ServicesContext value={services}>{children}</ServicesContext>
    </QueryClientProvider>
  );
}
