import '@magnest-ext/ui/styles/page.css';
import '../i18n';
import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProviders } from './AppProviders';
import { realServices } from './real-services';

/** Renders an extension page (popup, options) into its #root element. */
export function mountPage(page: ReactNode): void {
  const element = document.getElementById('root');
  if (!element) throw new Error('#root is missing');
  element.classList.add('mn-root');
  createRoot(element).render(
    <StrictMode>
      <AppProviders services={realServices}>{page}</AppProviders>
    </StrictMode>,
  );
}
