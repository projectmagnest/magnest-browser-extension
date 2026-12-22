import { screen } from '@testing-library/react';
import { FakeServices } from '../../test/fake-services';
import { renderPage } from '../../test/render';
import { PermissionWindow } from './PermissionWindow';

describe('EXT-IMG-5: "Get the original" asks once for all websites', () => {
  it('asks the browser for every website, then the original replaces the screenshot and the window closes', async () => {
    const { user, services } = renderPage(<PermissionWindow saveId="s-1" />);

    expect(screen.getByRole('heading', { name: 'Get original images' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Allow' }));

    expect(services.calls).toEqual(['requestHostPermission http://*/* https://*/*', 'allowOriginal s-1', 'closePopup']);
  });

  it('keeps the screenshot when the browser did not give the access', async () => {
    const services = new FakeServices();
    services.permissionGranted = false;
    const { user } = renderPage(<PermissionWindow saveId="s-1" />, services);

    await user.click(screen.getByRole('button', { name: 'Allow' }));

    expect(await screen.findByText('Your browser did not give the access. The screenshot stays.')).toBeVisible();
    expect(services.calls).not.toContain('allowOriginal s-1');
  });

  it('says when the website still does not hand out the image', async () => {
    const services = new FakeServices();
    services.answers.original = 'still-blocked';
    const { user } = renderPage(<PermissionWindow saveId="s-1" />, services);

    await user.click(screen.getByRole('button', { name: 'Allow' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The website still does not hand out this image');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(services.calls.at(-1)).toBe('closePopup');
  });

  it('"Not now" closes without asking', async () => {
    const { user, services } = renderPage(<PermissionWindow saveId="s-1" />);

    await user.click(screen.getByRole('button', { name: 'Not now' }));

    expect(services.calls).toEqual(['closePopup']);
  });

  it('says the save is gone without an id', () => {
    renderPage(<PermissionWindow saveId={undefined} />);

    expect(screen.getByRole('alert')).toHaveTextContent('The save is no longer open.');
  });
});
