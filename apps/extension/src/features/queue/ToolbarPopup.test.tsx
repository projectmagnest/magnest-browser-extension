import type { ConnectionState } from '@magnest-ext/core';
import { screen } from '@testing-library/react';
import { FakeServices } from '../../test/fake-services';
import { renderPage } from '../../test/render';
import { ToolbarPopup } from './ToolbarPopup';

const details = {
  addresses: ['192.168.1.20:8080', 'magnest.tail1234.ts.net'],
  user: { username: 'alex', displayName: 'Alex' },
  serverVersion: '0.2.0',
  localHint: false,
};
const connected: ConnectionState = { kind: 'connected', ...details };

describe('EXT-QUEUE-1: toolbar popup', () => {
  it('EXT-CONN-1: leads to the connect page while not connected', async () => {
    const { user, services } = renderPage(<ToolbarPopup />);

    expect(await screen.findByText('Not connected')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Connect to a server' }));

    expect(services.calls).toEqual(['getConnectionState', 'takeToolbarNotice', 'openSettings', 'closePopup']);
  });

  it('EXT-IMG-1: says once that Magnest cannot save images from the page the menu was used on', async () => {
    const services = new FakeServices();
    services.answers.toolbarNotice = 'cannot-save-here';
    renderPage(<ToolbarPopup />, services);

    expect(await screen.findByText('Magnest cannot save images from this page.')).toBeVisible();
    expect(services.answers.toolbarNotice).toBeNull();
  });

  it('shows the user and the address in use, and opens the library', async () => {
    const services = new FakeServices();
    services.answers.connectionState = connected;
    services.answers.check = {
      state: connected,
      checks: [],
      inUse: 'magnest.tail1234.ts.net',
      libraryUrl: 'https://magnest.tail1234.ts.net/',
    };
    const { user } = renderPage(<ToolbarPopup />, services);

    expect(await screen.findByText('magnest.tail1234.ts.net')).toBeVisible();
    expect(screen.getByText('Connected as Alex')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Open library' }));

    expect(services.calls).toContain('openTab https://magnest.tail1234.ts.net/');
    expect(services.calls.at(-1)).toBe('closePopup');
  });

  it('says when the server is unreachable', async () => {
    const services = new FakeServices();
    services.answers.connectionState = connected;
    services.answers.check = { state: connected, checks: [] };
    renderPage(<ToolbarPopup />, services);

    expect(await screen.findByText('Server is unreachable')).toBeVisible();
    expect(screen.getByText('Signed in as Alex.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Open library' })).toBeNull();
  });

  it('EXT-QUEUE-5: offers to sign in again when signed out', async () => {
    const services = new FakeServices();
    services.answers.connectionState = connected;
    services.answers.check = { state: connected, checks: [] };
    services.serverSignedOut = true;
    const { user } = renderPage(<ToolbarPopup />, services);

    expect(await screen.findByText('You are signed out')).toBeVisible();
    expect(screen.getByText('Sign in again to send the queue to your library.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Sign in again' }));

    expect(services.calls.slice(-2)).toEqual(['openSettings', 'closePopup']);
  });

  it('opens the settings', async () => {
    const services = new FakeServices();
    services.answers.connectionState = connected;
    services.answers.check = { state: connected, checks: [], inUse: 'nas', libraryUrl: 'https://nas/' };
    const { user } = renderPage(<ToolbarPopup />, services);

    await user.click(await screen.findByRole('button', { name: 'Settings' }));

    expect(services.calls.slice(-2)).toEqual(['openSettings', 'closePopup']);
  });

  it('says when the state cannot be read', async () => {
    const services = new FakeServices();
    services.answers.connectionState = new Error('no receiver');
    renderPage(<ToolbarPopup />, services);

    expect(await screen.findByText(/could not read its state/)).toBeVisible();
  });
});
