import type { SaveView } from '@magnest-ext/core';
import { act, screen, within } from '@testing-library/react';
import { FakeServices } from '../../test/fake-services';
import { renderPage } from '../../test/render';
import { SaveFrame } from './SaveFrame';
import { OFFER_MS, SAVED_MS } from './SaveToast';

const image = {
  width: 1600,
  height: 2160,
  bytes: 1_800_000,
  format: 'jpeg',
  preview: 'data:image/png;base64,AA',
} as const;
const entries = [
  { kind: 'unsorted' },
  { kind: 'collection', id: 'c-2', name: 'Mountains' },
  { kind: 'collection', id: 'c-1', name: 'Autumn palette' },
  { kind: 'collection', id: 'c-3', name: 'Night skies' },
] as const;
const ready = (overrides: Partial<Extract<SaveView, { kind: 'ready' }>> = {}): SaveView => ({
  kind: 'ready',
  image,
  collections: { entries, selected: entries[1], search: false },
  mode: 'compressed',
  modeSwitch: true,
  canGetOriginal: false,
  ...overrides,
});

function open(view: SaveView | null, services = new FakeServices()) {
  services.answers.save = view;
  return renderPage(<SaveFrame saveId="s-1" />, services);
}

describe('EXT-IMG-1: the popup on the page', () => {
  it('shows the preview and size, keeps the save open, and saves nothing until "Save"', async () => {
    const { services } = open(ready());

    expect(await screen.findByText('1600 × 2160 px · 1.8 MB')).toBeVisible();
    const dialog = screen.getByRole('dialog', { name: 'Save image to Magnest' });
    expect(dialog.querySelector('img')).toHaveAttribute('src', image.preview);
    expect(services.calls).toEqual(['connectSave s-1', 'getSave s-1']);
  });

  it('"Cancel" cancels the save and closes the frame', async () => {
    const { user, services } = open(ready());

    await user.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(services.calls.slice(-2)).toEqual(['cancelSave s-1', 'closePopup']);
  });

  it('says so when the save is no longer open', async () => {
    open(null);

    expect(await screen.findByText('This save is no longer open. Right-click the image again.')).toBeVisible();
  });

  it('EXT-IMG-1: says when the image cannot be saved from where it was clicked', async () => {
    const { services } = renderPage(<SaveFrame saveId={undefined} />);

    expect(await screen.findByText('This image cannot be saved from here.')).toBeVisible();
    expect(services.calls).toEqual([]);
  });
});

describe('EXT-IMG-2: choose a collection', () => {
  it('lists Unsorted first and the last chosen selected, and saves into the chosen one', async () => {
    const { user, services } = open(ready());

    const list = await screen.findByRole('radiogroup', { name: 'Collection' });
    expect(
      within(list)
        .getAllByRole('radio')
        .map((radio) => radio.closest('label')?.textContent),
    ).toEqual(['Unsorted', 'Mountains', 'Autumn palette', 'Night skies']);
    expect(within(list).getByRole('radio', { name: 'Mountains' })).toBeChecked();

    await user.click(within(list).getByRole('radio', { name: 'Night skies' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(services.calls).toContain('saveImage s-1 c-3 compressed');
  });

  it('shows a search field above more than ten collections; typing chooses the first match', async () => {
    const many = [
      { kind: 'unsorted' } as const,
      ...['Wallpapers', 'Autumn wall', 'Mountains', 'Wall art for the hallway'].map(
        (name, i) => ({ kind: 'collection', id: `c-${String(i)}`, name }) as const,
      ),
    ];
    const { user, services } = open(
      ready({ collections: { entries: many, selected: many[0] ?? entries[0], search: true } }),
    );

    const search = await screen.findByRole('searchbox', { name: 'Search collections' });
    expect(search).toHaveFocus();
    await user.type(search, 'wall');

    const list = screen.getByRole('radiogroup', { name: 'Collection' });
    expect(
      within(list)
        .getAllByRole('radio')
        .map((radio) => radio.closest('label')?.textContent),
    ).toEqual(['Wallpapers', 'Autumn wall', 'Wall art for the hallway']);
    expect(within(list).getByRole('radio', { name: 'Wallpapers' })).toBeChecked();

    await user.type(search, 'zzz');
    expect(screen.getByText('No collection matches')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(services.calls).not.toContain(expect.stringMatching(/^saveImage/));
  });

  it('creates a new collection by name, and says why a name cannot be used', async () => {
    const services = new FakeServices();
    services.answers.saveOutcomes = [
      { kind: 'name-problem', problem: 'taken' },
      { kind: 'saved', itemUrl: 'http://nas:8080/items/i', target: { kind: 'collection', id: 'n', name: 'Lakes' } },
    ];
    const { user } = open(ready(), services);

    await user.click(await screen.findByRole('button', { name: 'New collection' }));
    const name = screen.getByRole('textbox', { name: 'Name of the new collection' });
    expect(name).toHaveFocus();
    await user.type(name, 'Mountains{Enter}');

    expect(await screen.findByText('You already have a collection with this name.')).toBeVisible();
    expect(services.calls).toContain('saveImage s-1 new:Mountains compressed');

    await user.clear(screen.getByRole('textbox', { name: 'Name of the new collection' }));
    await user.type(screen.getByRole('textbox', { name: 'Name of the new collection' }), 'Lakes{Enter}');

    expect(await screen.findByText('Saved to Lakes')).toBeVisible();
  });
});

describe('EXT-IMG-2, CORE-HID-5: hidden collections', () => {
  const withMemes = [
    entries[0],
    entries[1],
    { kind: 'collection', id: 'c-9', name: 'Memes', hidden: true },
    entries[2],
  ] as const;

  it('keeps a hidden collection in its place with the crossed-out eye and "Hidden", and saves into it', async () => {
    const { user, services } = open(
      ready({ collections: { entries: withMemes, selected: entries[1], search: false } }),
    );

    const list = await screen.findByRole('radiogroup', { name: 'Collection' });
    expect(
      within(list)
        .getAllByRole('radio')
        .map((radio) => radio.closest('label')?.textContent),
    ).toEqual(['Unsorted', 'Mountains', 'Memes Hidden', 'Autumn palette']);
    const memes = within(list).getByRole('radio', { name: 'Memes Hidden' });
    expect(memes.closest('label')?.querySelector('svg')).not.toBeNull();
    expect(within(list).getAllByText('Hidden')).toHaveLength(1);

    await user.click(memes);
    await user.keyboard('{Enter}');
    expect(services.calls).toContain('saveImage s-1 c-9 compressed');
  });

  it('shows the label in the search results too', async () => {
    const many = [
      entries[0],
      ...Array.from(
        { length: 300 },
        (_, i) => ({ kind: 'collection', id: `c-${String(i)}`, name: `Board ${String(i)}` }) as const,
      ),
      { kind: 'collection', id: 'c-memes', name: 'Memes', hidden: true } as const,
    ];
    const { user } = open(ready({ collections: { entries: many, selected: entries[0], search: true } }));

    await user.type(await screen.findByRole('searchbox', { name: 'Search collections' }), 'mem');

    const list = screen.getByRole('radiogroup', { name: 'Collection' });
    expect(within(list).getByRole('radio', { name: 'Memes Hidden' })).toBeChecked();
    expect(within(list).getAllByRole('radio')).toHaveLength(1);
  });
});

describe('EXT-IMG-3: the keyboard', () => {
  it('Enter saves wherever the focus is; the arrow keys move through the list', async () => {
    const { user, services } = open(ready());

    const chosen = await screen.findByRole('radio', { name: 'Mountains' });
    expect(chosen).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'Autumn palette' })).toBeChecked();
    await user.keyboard('{Enter}');

    expect(services.calls).toContain('saveImage s-1 c-1 compressed');
  });

  it('the arrow keys move through the list while typing in the search field', async () => {
    const many = [{ kind: 'unsorted' } as const, ...entries.slice(1)];
    const { user, services } = open(
      ready({ collections: { entries: many, selected: many[0] ?? entries[0], search: true } }),
    );

    await screen.findByRole('searchbox');
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}{ArrowDown}{Enter}');

    expect(services.calls).toContain('saveImage s-1 c-1 compressed');
  });

  it('Escape cancels wherever the focus is; Enter on "Cancel" presses Cancel', async () => {
    const first = open(ready());
    await screen.findByRole('dialog');
    await first.user.keyboard('{Escape}');
    expect(first.services.calls.slice(-2)).toEqual(['cancelSave s-1', 'closePopup']);
    first.unmount();

    const second = open(ready());
    (await screen.findByRole('button', { name: 'Cancel' })).focus();
    await second.user.keyboard('{Enter}');
    expect(second.services.calls).not.toContain(expect.stringMatching(/^saveImage/));
    expect(second.services.calls.slice(-2)).toEqual(['cancelSave s-1', 'closePopup']);
  });
});

describe('EXT-IMG-4: original or compressed', () => {
  it('starts with the last choice and explains each', async () => {
    const { user, services } = open(ready({ mode: 'original' }));

    const quality = await screen.findByRole('radiogroup', { name: 'Image quality' });
    expect(within(quality).getByRole('radio', { name: 'Original' })).toBeChecked();
    expect(screen.getByText('The file exactly as it is.')).toBeVisible();

    await user.click(within(quality).getByRole('radio', { name: 'Compressed' }));
    expect(screen.getByText('Smaller file, high quality. The original is not kept.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(services.calls).toContain('saveImage s-1 c-2 compressed');
  });
});

describe('EXT-IMG-4: size, quality and originals from the server (API 1.2.0)', () => {
  it('names the size and quality the server will use', async () => {
    const { user } = open(ready({ compression: { maxSide: 1024, quality: 95 }, originalsAllowed: true }));

    expect(
      await screen.findByText('Up to 1024 px on the longest side, 95% quality. The original is not kept.'),
    ).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Original' }));
    expect(screen.getByText('The file exactly as it is.')).toBeVisible();
  });

  it('has no switch while the admin turned originals off, and says the server compresses', async () => {
    const { user, services } = open(
      ready({ compression: { maxSide: 1280, quality: 90 }, originalsAllowed: false, modeSwitch: false }),
    );

    expect(
      await screen.findByText(
        'This server compresses images: up to 1280 px on the longest side, 90% quality. The original is not kept.',
      ),
    ).toBeVisible();
    expect(screen.queryByRole('radiogroup', { name: 'Image quality' })).toBeNull();
    await user.keyboard('{Enter}');
    expect(services.calls).toContain('saveImage s-1 c-2 compressed');
  });

  it('says plainly when the compression settings could not be loaded, and still saves', async () => {
    const { user, services } = open(ready({ optionsMissing: true, originalsAllowed: true }));

    expect(
      await screen.findByText(
        "The server's compression settings could not be loaded. It applies them when the image arrives.",
      ),
    ).toBeVisible();
    expect(screen.getByText('Smaller file, high quality. The original is not kept.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(services.calls).toContain('saveImage s-1 c-2 compressed');
  });

  it('a screenshot has the switch too', async () => {
    const { user, services } = open(
      ready({ image: { ...image, screenshot: 'blocked' }, compression: { maxSide: 1024, quality: 95 } }),
    );

    const quality = await screen.findByRole('radiogroup', { name: 'Image quality' });
    await user.click(within(quality).getByRole('radio', { name: 'Original' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(services.calls).toContain('saveImage s-1 c-2 original');
  });
});

describe('EXT-IMG-5: a screenshot', () => {
  it('says the website does not hand out the image and offers the original', async () => {
    const { user, services } = open(
      ready({
        image: { ...image, screenshot: 'blocked', width: 760, height: 1026 },
        modeSwitch: false,
        mode: 'original',
        canGetOriginal: true,
      }),
    );

    expect(await screen.findByText('Screenshot · 760 × 1026 px')).toBeVisible();
    expect(screen.getByText('This website does not hand out the image, so a screenshot will be saved.')).toBeVisible();
    expect(screen.getByText('Your browser will ask once for access to all websites.')).toBeVisible();
    // A save stored by the previous version of the extension: a screenshot without the switch, and no text.
    expect(screen.queryByRole('radiogroup', { name: 'Image quality' })).toBeNull();
    expect(screen.queryByText(/This server compresses images/)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Get the original' }));
    expect(services.calls).toContain('getOriginal s-1');
  });

  it('an unsupported format: a screenshot without the offer', async () => {
    open(ready({ image: { ...image, screenshot: 'unsupported' }, modeSwitch: false, canGetOriginal: false }));

    expect(
      await screen.findByText("Magnest cannot read this image's format, so a screenshot will be saved."),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Get the original' })).toBeNull();
  });
});

describe('EXT-IMG-6: the message after saving', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('says "Saving…", then "Saved to …" with "Open", and closes after a few seconds', async () => {
    const services = new FakeServices();
    let answer = () => {};
    services.saveDelay = new Promise((resolve) => {
      answer = resolve;
    });
    services.answers.saveOutcomes = [
      {
        kind: 'saved',
        itemUrl: 'http://nas:8080/items/i-1',
        target: { kind: 'collection', id: 'c-2', name: 'Mountains' },
      },
    ];
    const { user } = open(ready(), services);

    await user.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saving…')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();

    answer();
    expect(await screen.findByText('Saved to Mountains')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(services.calls).toContain('openTab http://nas:8080/items/i-1');

    await user.unhover(screen.getByText('Saved to Mountains'));
    (document.activeElement as HTMLElement | null)?.blur();
    await act(() => vi.advanceTimersByTimeAsync(SAVED_MS + 100));
    expect(services.calls.at(-1)).toBe('closePopup');
  });

  it('says when the server compressed an image sent as the original', async () => {
    const services = new FakeServices();
    services.answers.saveOutcomes = [
      {
        kind: 'saved',
        itemUrl: 'http://nas:8080/items/i-1',
        target: { kind: 'collection', id: 'c-2', name: 'Mountains' },
        compressedByServer: true,
      },
    ];
    const { user } = open(ready({ mode: 'original' }), services);

    await user.click(await screen.findByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Saved to Mountains, compressed by the server')).toBeVisible();
  });

  it('says when the image is already in the library, with "Save anyway" and "Open"', async () => {
    const services = new FakeServices();
    services.answers.saveOutcomes = [
      { kind: 'duplicate', itemUrl: 'http://nas:8080/items/old' },
      { kind: 'saved', itemUrl: 'http://nas:8080/items/new', target: { kind: 'unsorted' } },
    ];
    const { user } = open(ready(), services);

    await user.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This image is already in your library.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Save anyway' }));

    expect(await screen.findByText('Saved to Unsorted')).toBeVisible();
    expect(services.calls).toContain('resendSave s-1 save');
  });

  it('Escape closes the message', async () => {
    const { user, services } = open(ready());
    await user.click(await screen.findByRole('button', { name: 'Save' }));
    await screen.findByText('Saved to Unsorted');

    await user.keyboard('{Escape}');

    expect(services.calls.at(-1)).toBe('closePopup');
  });

  it('stays while the pointer is on it', async () => {
    const services = new FakeServices();
    services.answers.saveOutcomes = [{ kind: 'duplicate', itemUrl: 'http://nas:8080/items/old' }];
    const { user } = open(ready(), services);
    await user.click(await screen.findByRole('button', { name: 'Save' }));
    await user.hover(await screen.findByText('This image is already in your library.'));

    await act(() => vi.advanceTimersByTimeAsync(OFFER_MS + 100));

    expect(services.calls).not.toContain('closePopup');
  });
});

describe('EXT-IMG-7: why an image cannot be saved', () => {
  it('refuses an image above the limits in the popup, with the reason', async () => {
    const { user, services } = open({
      kind: 'too-large',
      image: { ...image, width: 9000, height: 12150, bytes: 74_000_000 },
      problem: { kind: 'file-too-large', size: 74_000_000, max: 35_000_000 },
    });

    expect(await screen.findByText('This image cannot be saved')).toBeVisible();
    expect(screen.getByText('The file is 74 MB. This server accepts images up to 35 MB.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(services.calls.slice(-2)).toEqual(['cancelSave s-1', 'closePopup']);
  });

  it('names too many pixels', async () => {
    open({
      kind: 'too-large',
      image,
      problem: { kind: 'too-many-pixels', pixels: 120_000_000, max: 100_000_000 },
    });

    expect(
      await screen.findByText('The image has 120 megapixels. This server accepts images up to 100 megapixels.'),
    ).toBeVisible();
  });

  it.each([
    ['no-answer', true, 'Not saved: the server stopped answering. Try again.'],
    ['disk-full', true, "Not saved: the server's disk is full."],
    ['unreadable', false, 'Not saved: Magnest cannot read this image.'],
    ['collection-gone', false, 'Not saved: the collection no longer exists.'],
  ] as const)(
    'names a refusal of the server (%s) and offers to try again where it helps',
    async (reason, canRetry, text) => {
      const services = new FakeServices();
      services.answers.saveOutcomes = [{ kind: 'not-saved', reason, canRetry }];
      const { user } = open(ready(), services);

      await user.click(await screen.findByRole('button', { name: 'Save' }));

      expect(await screen.findByText(text)).toBeVisible();
      const retry = screen.queryByRole('button', { name: 'Try again' });
      if (!canRetry) {
        expect(retry).toBeNull();
        return;
      }
      await user.click(retry ?? document.body);
      expect(services.calls).toContain('resendSave s-1 hold');
    },
  );

  it('a failed message to the background counts as not saved', async () => {
    const services = new FakeServices();
    services.answers.saveOutcomes = [new Error('worker stopped')];
    const { user } = open(ready(), services);

    await user.click(await screen.findByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Not saved: something went wrong on the server. Try again.')).toBeVisible();
  });
});

describe('EXT-IMG-1, until the queue exists (EXT-QUEUE)', () => {
  it('says the server is unreachable', async () => {
    open({ kind: 'unreachable', image });

    expect(await screen.findByText('Server is unreachable. Try again when it answers.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('offers to sign in again when signed out, before and after "Save"', async () => {
    const first = open({ kind: 'signed-out', image });
    await first.user.click(await screen.findByRole('button', { name: 'Sign in again' }));
    expect(first.services.calls).toContain('openSettings');
    first.unmount();

    const services = new FakeServices();
    services.answers.saveOutcomes = [{ kind: 'signed-out' }];
    const second = open(ready(), services);
    await second.user.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Not saved: you are signed out. Sign in again to save.')).toBeVisible();
    await second.user.click(screen.getByRole('button', { name: 'Sign in again' }));
    expect(services.calls).toContain('openSettings');
  });
});
