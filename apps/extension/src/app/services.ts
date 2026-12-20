import { createContext, use } from 'react';
import type { BackgroundApi } from '../messaging';

/**
 * What UI code may use outside React: the background (all state and the server) and the few browser calls that
 * must run in the page itself, because they need the user's click (permission prompts) or close the popup.
 * Real implementation: ./real-services.ts. Tests pass fakes (src/test/fake-services.ts).
 */
export interface ExtensionServices {
  readonly background: BackgroundApi;
  /** Shows the browser's permission prompt. Must be called in a click handler, before any `await`. */
  readonly requestHostPermission: (pattern: string) => Promise<boolean>;
  /** Opens the settings page (the connect page while not connected) in a tab. */
  readonly openSettings: () => Promise<void>;
  /** Closes the toolbar popup. */
  readonly closePopup: () => void;
}

export const ServicesContext = createContext<ExtensionServices | null>(null);

export function useServices(): ExtensionServices {
  const services = use(ServicesContext);
  if (!services) throw new Error('useServices() needs <AppProviders>.');
  return services;
}
