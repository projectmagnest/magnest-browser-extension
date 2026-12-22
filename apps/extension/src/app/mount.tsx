import '@magnest-ext/ui/styles/page.css';
import '../i18n';
import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProviders } from './AppProviders';
import { realServices } from './real-services';
import type { ExtensionServices } from './services';

/**
 * Renders an extension page (popup, options, the save popup's frame, the permission window) into its #root element.
 * `frame`: the page is shown in a frame on a web page, so its background stays transparent (apps/extension/docs/in-page-ui.md).
 */
export function mountPage(
  page: ReactNode,
  options: { readonly services?: ExtensionServices; readonly frame?: boolean } = {},
): void {
  const element = document.getElementById('root');
  if (!element) throw new Error('#root is missing');
  element.classList.add('mn-root');
  if (options.frame) {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
  }
  createRoot(element).render(
    <StrictMode>
      <AppProviders services={options.services ?? realServices}>{page}</AppProviders>
    </StrictMode>,
  );
}
