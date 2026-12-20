import { serverInfo } from '@magnest-ext/testing';
import { screen } from '@testing-library/react';
import { FakeServices } from '../../test/fake-services';
import { renderPage } from '../../test/render';
import { ConnectPage } from './ConnectPage';

const field = () => screen.getByRole('textbox', { name: 'Server address' });
const connect = () => screen.getByRole('button', { name: 'Connect' });

describe('EXT-CONN-1: connect page', () => {
  it('asks for the address', () => {
    renderPage(<ConnectPage />);

    expect(screen.getByRole('heading', { name: 'Connect to your server' })).toBeVisible();
    expect(field()).toHaveFocus();
    expect(screen.getByText(/Your browser will ask whether the extension may access this address/)).toBeVisible();
  });

  it('asks the browser for this host only, then checks the address', async () => {
    const services = new FakeServices();
    services.probeOutcome = { kind: 'found', origin: 'http://192.168.1.20:8080', info: serverInfo() };
    const { user } = renderPage(<ConnectPage />, services);

    await user.type(field(), '192.168.1.20:8080{Enter}');

    expect(await screen.findByText('Found Magnest 0.1.0 at http://192.168.1.20:8080.')).toBeVisible();
    expect(services.calls).toEqual(['requestHostPermission *://192.168.1.20/*', 'probeServer 192.168.1.20:8080']);
  });

  it('says that nothing answers and keeps the address', async () => {
    const { user } = renderPage(<ConnectPage />);

    await user.type(field(), '192.168.1.21:8080');
    await user.click(connect());

    expect(
      await screen.findByText('Nothing answers at this address. Check it, and that your server is running.'),
    ).toBeVisible();
    expect(field()).toHaveValue('192.168.1.21:8080');
    expect(field()).toHaveAttribute('aria-invalid', 'true');
  });

  it('says when something else answers', async () => {
    const services = new FakeServices();
    services.probeOutcome = { kind: 'not-magnest' };
    const { user } = renderPage(<ConnectPage />, services);

    await user.type(field(), 'router.local{Enter}');

    expect(await screen.findByText('Something answers at this address, but it is not a Magnest server.')).toBeVisible();
  });

  it('does not check the address when access is refused', async () => {
    const services = new FakeServices();
    services.permissionGranted = false;
    const { user } = renderPage(<ConnectPage />, services);

    await user.type(field(), 'nas.local{Enter}');

    expect(
      await screen.findByText('The extension can connect only if you allow access to this address.'),
    ).toBeVisible();
    expect(services.calls).toEqual(['requestHostPermission *://nas.local/*']);
  });

  it.each([
    ['', 'Enter the address of your server.'],
    ['nas/library', 'Enter an address like 192.168.1.20:8080 or magnest.example.'],
    ['ftp://nas', 'The address must start with http:// or https://, or with neither.'],
  ])('refuses "%s" without asking anything', async (input, message) => {
    const services = new FakeServices();
    const { user } = renderPage(<ConnectPage />, services);

    if (input) await user.type(field(), input);
    await user.click(connect());

    expect(screen.getByText(message)).toBeVisible();
    expect(services.calls).toEqual([]);
  });

  it('says when the background fails', async () => {
    const services = new FakeServices();
    services.probeOutcome = new Error('no receiver');
    const { user } = renderPage(<ConnectPage />, services);

    await user.type(field(), 'nas{Enter}');

    expect(await screen.findByText('Something went wrong. Try again.')).toBeVisible();
  });
});
