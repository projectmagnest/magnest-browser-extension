import type { SignInWindowResult } from '@magnest-ext/core';
import { createContext, use } from 'react';
import type { BackgroundApi } from '../messaging';

/**
 * What UI code may use outside React: the background (all state and the server) and the few browser calls that
 * must run in the page itself, because they need the user's click (permission prompts), show a browser window the
 * user works in (the server's sign-in page), or act on the page (close the popup, open a tab).
 * Real implementation: ./real-services.ts. Tests pass fakes (src/test/fake-services.ts).
 */
export interface ExtensionServices {
  readonly background: BackgroundApi;
  /**
   * Shows the browser's permission prompt for these origins (one prompt). Must be called in a click handler, before
   * any `await`. Each origin must be contained by one of `OPTIONAL_HOST_PERMISSIONS`, or the browser refuses at once.
   */
  readonly requestHostPermission: (origins: readonly string[]) => Promise<boolean>;
  /**
   * EXT-CONN-1: opens the server's sign-in page in a browser window and waits until it sends the browser back to the
   * extension, or the user closes the window. Runs in the page because signing in may take longer than the service
   * worker may wait.
   */
  readonly launchSignInWindow: (url: string) => Promise<SignInWindowResult>;
  /** Opens the settings page (the connect page while not connected) in a tab. */
  readonly openSettings: () => Promise<void>;
  /** Opens an address in a new tab ("Open library"). */
  readonly openTab: (url: string) => Promise<void>;
  /** Closes the toolbar popup, the save popup's frame on the page, or the permission window. */
  readonly closePopup: () => void;
  /**
   * EXT-IMG-1: keeps the port of a save open while its popup is on the page (opened again if the service worker
   * restarts); the background cancels the save when it closes. Returns the function that closes it.
   */
  readonly connectSave: (id: string) => () => void;
}

export const ServicesContext = createContext<ExtensionServices | null>(null);

export function useServices(): ExtensionServices {
  const services = use(ServicesContext);
  if (!services) throw new Error('useServices() needs <AppProviders>.');
  return services;
}
