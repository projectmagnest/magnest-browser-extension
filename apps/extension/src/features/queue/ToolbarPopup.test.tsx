import { screen } from '@testing-library/react';
import { FakeServices } from '../../test/fake-services';
import { renderPage } from '../../test/render';
import { ToolbarPopup } from './ToolbarPopup';

describe('EXT-QUEUE-1: toolbar popup', () => {
  it('EXT-CONN-1: leads to the connect page while not connected', async () => {
    const { user, services } = renderPage(<ToolbarPopup />);

    expect(await screen.findByText('Not connected')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Connect to a server' }));

    expect(services.calls).toEqual(['getConnectionState', 'openSettings', 'closePopup']);
  });

  it('says when the state cannot be read', async () => {
    const services = new FakeServices();
    services.connectionState = new Error('no receiver');
    renderPage(<ToolbarPopup />, services);

    expect(await screen.findByText(/could not read its state/)).toBeVisible();
  });
});
