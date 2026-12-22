import { screen } from '@testing-library/react';
import { FakeServices } from '../../test/fake-services';
import { renderPage } from '../../test/render';
import { ConnectPage } from './ConnectPage';

const field = () => screen.getByRole('textbox', { name: 'Server address' });
const connect = () => screen.getByRole('button', { name: 'Connect' });
const connectedState = {
  kind: 'connected' as const,
  addresses: ['192.168.1.20:8080'],
  user: { username: 'alex', displayName: 'Alex' },
  serverVersion: '0.2.0',
  localHint: true,
};

function render(services = new FakeServices()) {
  const onConnected = vi.fn();
  return { ...renderPage(<ConnectPage onConnected={onConnected} />, services), onConnected };
}

describe('EXT-CONN-1: connect page', () => {
  it('asks for the address', () => {
    render();

    expect(screen.getByRole('heading', { name: 'Connect to your server' })).toBeVisible();
    expect(field()).toHaveFocus();
    expect(screen.getByText(/Your browser will ask whether the extension may access this address/)).toBeVisible();
  });

  it('asks the browser for this host only, opens the server sign-in page, and connects', async () => {
    const services = new FakeServices();
    services.answers.start = { kind: 'sign-in', authorizeUrl: 'http://192.168.1.20:8080/connect?x' };
    services.answers.finish = { kind: 'connected', state: connectedState };
    const { user, onConnected } = render(services);

    await user.type(field(), '192.168.1.20:8080{Enter}');

    await vi.waitFor(() => {
      expect(onConnected).toHaveBeenCalledWith('192.168.1.20:8080');
    });
    expect(services.calls).toEqual([
      'requestHostPermission http://192.168.1.20/* https://192.168.1.20/*',
      'startConnect 192.168.1.20:8080',
      'launchSignInWindow http://192.168.1.20:8080/connect?x',
      'finishConnect redirect',
    ]);
  });

  it.each([
    [{ kind: 'nothing-answers' }, 'Nothing answers at this address. Check it, and that your server is running.'],
    [{ kind: 'not-magnest' }, 'Something answers at this address, but it is not a Magnest server.'],
    [
      { kind: 'setup-open' },
      'Finish setting up your server first. Open this address in your browser to create the first admin.',
    ],
    [
      { kind: 'https-required', httpsAddress: 'https://photos.example.org' },
      'This server can be reached from the internet. Use https://photos.example.org instead, so that your password and images are encrypted.',
    ],
    [
      { kind: 'too-old' },
      'This Magnest server is too old for the extension. Please update your server, then try again.',
    ],
  ] as const)('stops before any sign-in page: %j', async (outcome, message) => {
    const services = new FakeServices();
    services.answers.start = outcome;
    const { user, onConnected } = render(services);

    await user.type(field(), 'photos.example.org');
    await user.click(connect());

    expect(await screen.findByText(message)).toBeVisible();
    expect(field()).toHaveValue('photos.example.org');
    expect(field()).toHaveAttribute('aria-invalid', 'true');
    expect(services.calls.some((call) => call.startsWith('launchSignInWindow'))).toBe(false);
    expect(onConnected).not.toHaveBeenCalled();
  });

  it.each([
    [{ kind: 'cancelled' }, 'Connecting was cancelled. Press Connect to try again.'],
    [{ kind: 'failed' }, 'Your server did not finish the connection. Try again.'],
    [{ kind: 'expired' }, 'Your server did not finish the connection. Try again.'],
    [{ kind: 'https-required' }, 'Your server did not finish the connection. Try again.'],
    [{ kind: 'other-server' }, 'This is a different Magnest server. To use it, choose “Change server”.'],
  ] as const)('says how the sign-in ended: %j', async (outcome, message) => {
    const services = new FakeServices();
    services.answers.start = { kind: 'sign-in', authorizeUrl: 'https://nas/connect' };
    services.answers.finish = outcome;
    const { user } = render(services);

    await user.type(field(), 'nas{Enter}');

    expect(await screen.findByText(message)).toBeVisible();
    expect(connect()).toBeEnabled();
  });

  it('shows that it waits for the server page', async () => {
    const services = new FakeServices();
    services.answers.start = { kind: 'sign-in', authorizeUrl: 'https://nas/connect' };
    services.launchSignInWindow = () => new Promise(() => undefined);
    const { user } = render(services);

    await user.type(field(), 'nas{Enter}');

    expect(await screen.findByRole('button', { name: 'Sign in on your server’s page…' })).toBeDisabled();
  });

  it('starts one sign-in only, even when Enter is pressed again during the permission prompt', async () => {
    const services = new FakeServices();
    let grant: (granted: boolean) => void = () => undefined;
    services.requestHostPermission = (origins) => {
      services.calls.push(`requestHostPermission ${origins.join(' ')}`);
      return new Promise((resolve) => {
        grant = resolve;
      });
    };
    services.answers.start = { kind: 'too-old' };
    const { user } = render(services);

    await user.type(field(), 'nas{Enter}');
    await user.type(field(), '{Enter}');
    grant(true);

    expect(await screen.findByText(/too old/)).toBeVisible();
    expect(services.calls.filter((call) => call.startsWith('startConnect'))).toEqual(['startConnect nas']);
  });

  it('does not check the address when access is refused', async () => {
    const services = new FakeServices();
    services.permissionGranted = false;
    const { user } = render(services);

    await user.type(field(), 'nas.local{Enter}');

    expect(
      await screen.findByText('The extension can connect only if you allow access to this address.'),
    ).toBeVisible();
    expect(services.calls).toEqual(['requestHostPermission http://nas.local/* https://nas.local/*']);
  });

  it.each([
    ['', 'Enter the address of your server.'],
    ['nas/library', 'Enter an address like 192.168.1.20:8080 or magnest.example.'],
    ['ftp://nas', 'The address must start with http:// or https://, or with neither.'],
  ])('refuses "%s" without asking anything', async (input, message) => {
    const services = new FakeServices();
    const { user } = render(services);

    if (input) await user.type(field(), input);
    await user.click(connect());

    expect(screen.getByText(message)).toBeVisible();
    expect(services.calls).toEqual([]);
  });

  it('says when the background fails', async () => {
    const services = new FakeServices();
    services.answers.start = new Error('no receiver');
    const { user } = render(services);

    await user.type(field(), 'nas{Enter}');

    expect(await screen.findByText('Something went wrong. Try again.')).toBeVisible();
  });
});
