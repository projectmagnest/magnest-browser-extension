import type { ConnectionCheck, ConnectionState } from '@magnest-ext/core';
import { act, screen, within } from '@testing-library/react';
import { FakeServices } from '../../test/fake-services';
import { renderPage } from '../../test/render';
import { SettingsPage } from './SettingsPage';

const details = {
  addresses: ['192.168.1.20:8080', 'magnest.tail1234.ts.net'],
  user: { username: 'alex', displayName: 'Alex' },
  serverVersion: '0.2.0',
  localHint: false,
};
const connected: ConnectionState = { kind: 'connected', ...details };
const signedOut: ConnectionState = { kind: 'signed-out', ...details };
const check = (state: ConnectionState = connected): ConnectionCheck => ({
  state,
  checks: [
    { address: '192.168.1.20:8080', status: 'no-answer', local: true },
    { address: 'magnest.tail1234.ts.net', status: 'in-use', local: false },
  ],
  inUse: 'magnest.tail1234.ts.net',
  libraryUrl: 'https://magnest.tail1234.ts.net/',
});

function settings(state: ConnectionState = connected) {
  const services = new FakeServices();
  services.answers.connectionState = state;
  services.answers.check = check(state);
  return services;
}

const row = (address: string) => {
  const item = screen.getByText(address).closest('li');
  if (!item) throw new Error(`no row for ${address}`);
  return within(item);
};

describe('EXT-CONN-1: settings page while not connected', () => {
  it('is the connect page, and shows "You are connected" once after connecting', async () => {
    const services = new FakeServices();
    services.answers.start = { kind: 'sign-in', authorizeUrl: 'http://192.168.1.20:8080/connect' };
    services.answers.finish = {
      kind: 'connected',
      state: { kind: 'connected', ...details, addresses: ['192.168.1.20:8080'], localHint: true },
    };
    const { user } = renderPage(<SettingsPage />, services);

    await user.type(await screen.findByRole('textbox', { name: 'Server address' }), '192.168.1.20:8080{Enter}');

    expect(await screen.findByRole('heading', { name: 'You are connected' })).toBeVisible();
    expect(screen.getByText(/Signed in as/)).toHaveTextContent(
      'Signed in as Alex on 192.168.1.20:8080. Right-click an image on any page and choose “Save to Magnest”.',
    );
    // EXT-CONN-3: the only address works only at home.
    expect(screen.getByText(/This address works only in your home network/)).toBeVisible();

    services.answers.check = check();
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeVisible();
  });

  it('"Add an address" on the connected page leads to the field in the settings', async () => {
    const services = new FakeServices();
    services.answers.start = { kind: 'sign-in', authorizeUrl: 'http://nas/connect' };
    services.answers.finish = {
      kind: 'connected',
      state: { kind: 'connected', ...details, addresses: ['nas'], localHint: true },
    };
    const { user } = renderPage(<SettingsPage />, services);
    await user.type(await screen.findByRole('textbox', { name: 'Server address' }), 'nas{Enter}');

    await user.click(await screen.findByRole('button', { name: 'Add an address' }));

    expect(await screen.findByRole('textbox', { name: 'Add an address' })).toHaveFocus();
  });
});

describe('EXT-CONN-2: use several addresses', () => {
  it('lists the addresses in order with their status and the one in use', async () => {
    renderPage(<SettingsPage />, settings());

    expect(await screen.findByRole('heading', { name: 'Server addresses' })).toBeVisible();
    expect(await screen.findByText('Does not answer, works only at home')).toBeVisible();
    expect(screen.getByText('In use')).toBeVisible();
    const items = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(items[0]).toContain('192.168.1.20:8080');
    expect(items[1]).toContain('magnest.tail1234.ts.net');
  });

  it('moves and removes addresses; the first cannot move up, the last not down', async () => {
    const services = settings();
    services.answers.addressChange = { kind: 'changed', state: connected };
    const { user } = renderPage(<SettingsPage />, services);
    await screen.findByText('In use');

    expect(row('192.168.1.20:8080').getByRole('button', { name: 'Move up' })).toBeDisabled();
    expect(row('magnest.tail1234.ts.net').getByRole('button', { name: 'Move down' })).toBeDisabled();
    await user.click(row('magnest.tail1234.ts.net').getByRole('button', { name: 'Move up' }));
    await user.click(row('192.168.1.20:8080').getByRole('button', { name: 'Remove' }));

    expect(services.calls).toContain('moveAddress magnest.tail1234.ts.net up');
    expect(services.calls).toContain('removeAddress 192.168.1.20:8080');
  });

  it('cannot remove the last address', async () => {
    const services = settings({ ...connected, addresses: ['nas'] });
    renderPage(<SettingsPage />, services);

    expect(await screen.findByRole('button', { name: 'The last address cannot be removed.' })).toBeDisabled();
  });

  it('adds an address after the browser allowed access to it, without signing in', async () => {
    const services = settings();
    services.answers.addressChange = { kind: 'changed', state: connected };
    const { user } = renderPage(<SettingsPage />, services);

    await user.type(await screen.findByRole('textbox', { name: 'Add an address' }), 'photos.example.org');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    await vi.waitFor(() => {
      expect(services.calls).toContain('addAddress photos.example.org');
    });
    expect(services.calls).toContain('requestHostPermission http://photos.example.org/* https://photos.example.org/*');
    expect(services.calls.some((call) => call.startsWith('launchSignInWindow'))).toBe(false);
    expect(screen.getByRole('textbox', { name: 'Add an address' })).toHaveValue('');
  });

  it.each([
    ['duplicate', 'This address is already in the list.'],
    ['not-magnest', 'Something answers at this address, but it is not a Magnest server.'],
    ['invalid', 'Enter an address like 192.168.1.20:8080 or magnest.example.'],
    ['not-connected', 'Something went wrong. Try again.'],
  ] as const)('says why an address was refused: %s', async (reason, message) => {
    const services = settings();
    services.answers.addressChange = { kind: 'refused', reason };
    const { user } = renderPage(<SettingsPage />, services);

    await user.type(await screen.findByRole('textbox', { name: 'Add an address' }), 'x.example{Enter}');

    expect(await screen.findByText(message)).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Add an address' })).toHaveValue('x.example');
  });

  it('asks nothing for a text that is not an address, and nothing without permission', async () => {
    const services = settings();
    const { user } = renderPage(<SettingsPage />, services);
    const add = await screen.findByRole('textbox', { name: 'Add an address' });

    await user.type(add, 'a b{Enter}');
    expect(screen.getByText('Enter an address like 192.168.1.20:8080 or magnest.example.')).toBeVisible();

    services.permissionGranted = false;
    await user.clear(add);
    await user.type(add, 'nas2{Enter}');
    expect(
      await screen.findByText('The extension can connect only if you allow access to this address.'),
    ).toBeVisible();
    expect(services.calls.filter((call) => call.startsWith('addAddress'))).toEqual([]);
  });
});

describe('EXT-CONN-4: be sure it is my server', () => {
  it('shows another server at an address, and refuses adding a different Magnest server', async () => {
    const services = settings();
    services.answers.check = {
      ...check(),
      checks: [
        { address: '192.168.1.20:8080', status: 'other-server', local: true },
        { address: 'magnest.tail1234.ts.net', status: 'in-use', local: false },
      ],
    };
    services.answers.addressChange = { kind: 'refused', reason: 'other-server' };
    const { user } = renderPage(<SettingsPage />, services);

    expect(await screen.findByText('Another server answers here, works only at home')).toBeVisible();
    await user.type(screen.getByRole('textbox', { name: 'Add an address' }), 'other.example{Enter}');
    expect(
      await screen.findByText('This is a different Magnest server. To use it, choose “Change server”.'),
    ).toBeVisible();
  });
});

describe('EXT-CONN-3: local-address hint', () => {
  it('appears in the settings when every address is local, and can be dismissed', async () => {
    const local = { ...connected, addresses: ['192.168.1.20:8080'], localHint: true };
    const services = settings(local);
    services.stateAfterAction.dismissLocalHint = { ...local, localHint: false };
    const { user } = renderPage(<SettingsPage />, services);

    expect(await screen.findByText(/This address works only in your home network/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Add an address' }));
    expect(screen.getByRole('textbox', { name: 'Add an address' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));

    await vi.waitFor(() => {
      expect(screen.queryByText(/This address works only in your home network/)).toBeNull();
    });
  });
});

describe('EXT-CONN-5: disconnect or change the server', () => {
  it('signs out and keeps the addresses', async () => {
    const services = settings();
    services.stateAfterAction.signOut = signedOut;
    const { user } = renderPage(<SettingsPage />, services);

    expect(await screen.findByText('Signed in as Alex')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByText('You are signed out. Sign in again to save to your library.')).toBeVisible();
    expect(screen.getByText('192.168.1.20:8080')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sign in again' })).toBeVisible();
  });

  it('signs in again through the server page', async () => {
    const services = settings(signedOut);
    services.answers.start = { kind: 'sign-in', authorizeUrl: 'https://magnest.tail1234.ts.net/connect' };
    services.answers.finish = { kind: 'connected', state: connected };
    const { user } = renderPage(<SettingsPage />, services);

    await user.click(await screen.findByRole('button', { name: 'Sign in again' }));

    expect(await screen.findByText('Signed in as Alex')).toBeVisible();
    expect(services.calls).toContain('startSignInAgain');
    expect(services.calls).toContain('launchSignInWindow https://magnest.tail1234.ts.net/connect');
  });

  it('says why signing in again did not work', async () => {
    const services = settings(signedOut);
    services.answers.start = { kind: 'other-server' };
    const { user } = renderPage(<SettingsPage />, services);

    await user.click(await screen.findByRole('button', { name: 'Sign in again' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('This is a different Magnest server.');
  });

  it('changes the server and starts from the beginning', async () => {
    const services = settings();
    const { user } = renderPage(<SettingsPage />, services);

    await user.click(await screen.findByRole('button', { name: 'Change server' }));

    expect(await screen.findByRole('heading', { name: 'Connect to your server' })).toBeVisible();
    expect(services.calls).toContain('changeServer false');
  });

  it('a check still running does not bring the old connection back', async () => {
    const services = settings();
    const { user } = renderPage(<SettingsPage />, services);
    await screen.findByText('In use');
    let finishCheck: () => void = () => undefined;
    services.checkDelay = new Promise((resolve) => {
      finishCheck = resolve;
    });
    // A check starts (e.g. after a move) and answers late with the old, connected state.
    services.answers.addressChange = { kind: 'changed', state: connected };
    await user.click(row('magnest.tail1234.ts.net').getByRole('button', { name: 'Move up' }));

    await user.click(screen.getByRole('button', { name: 'Change server' }));
    expect(await screen.findByRole('heading', { name: 'Connect to your server' })).toBeVisible();
    // Later checks never answer, so only the late one could change the page.
    services.checkDelay = new Promise(() => undefined);
    await act(async () => {
      finishCheck();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(screen.getByRole('heading', { name: 'Connect to your server' })).toBeVisible();
  });

  it('asks first when images wait in the queue', async () => {
    const services = settings();
    services.answers.changeServer = { kind: 'needs-confirmation', queued: 3 };
    const { user } = renderPage(<SettingsPage />, services);

    await user.click(await screen.findByRole('button', { name: 'Change server' }));
    expect(await screen.findByText('3 images in the queue will be deleted.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Change server' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Change server' }));
    services.answers.changeServer = { kind: 'changed' };
    await user.click(await screen.findByRole('button', { name: 'Change server anyway' }));
    expect(services.calls).toContain('changeServer true');
  });

  it('says when the state cannot be read', async () => {
    const services = new FakeServices();
    services.answers.connectionState = new Error('no receiver');
    renderPage(<SettingsPage />, services);

    expect(await screen.findByText(/could not read its state/)).toBeVisible();
  });
});
