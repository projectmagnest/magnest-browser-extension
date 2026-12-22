import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { AppProviders } from '../app';
import { FakeServices } from './fake-services';

/** Renders a page with the real providers and fake services. Returns the fakes to arrange and assert with. */
export function renderPage(page: ReactElement, services = new FakeServices()) {
  const user = userEvent.setup();
  const result = render(<AppProviders services={services}>{page}</AppProviders>);
  return { ...result, services, user };
}
