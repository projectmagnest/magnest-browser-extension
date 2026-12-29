import type { SaveOutcome } from '@magnest-ext/core';
import { screen } from '@testing-library/react';
import { FakeServices } from '../../test/fake-services';
import { renderPage } from '../../test/render';
import { SaveFrame } from './SaveFrame';

const ORIGIN = 'http://nas:8080';
const mountains = { kind: 'collection', id: 'c-2', name: 'Mountains' } as const;
const memes = { kind: 'collection', id: 'c-9', name: 'Memes', hidden: true } as const;

/** Opens the popup, presses "Save" and returns the services; the background answers `outcome`. */
async function savedWith(outcome: SaveOutcome) {
  const services = new FakeServices();
  services.answers.save = {
    kind: 'ready',
    image: { width: 10, height: 10, bytes: 100, format: 'png', preview: 'data:image/png;base64,AA' },
    collections: { entries: [{ kind: 'unsorted' }, mountains, memes], selected: mountains, search: false },
    mode: 'compressed',
    modeSwitch: true,
    canGetOriginal: false,
  };
  services.answers.saveOutcomes = [outcome];
  const { user } = renderPage(<SaveFrame saveId="s-1" />, services);
  await user.click(await screen.findByRole('button', { name: 'Save' }));
  return { services, user };
}

const saved = (fields: Partial<Extract<SaveOutcome, { kind: 'saved' }>>): SaveOutcome => ({
  kind: 'saved',
  itemUrl: `${ORIGIN}/items/i-1`,
  target: mountains,
  ...fields,
});

describe('EXT-IMG-6: the message says what the server did', () => {
  it.each([
    ['into a collection', saved({}), 'Saved to Mountains'],
    ['into Unsorted', saved({ target: { kind: 'unsorted' } }), 'Saved to Unsorted'],
    ['into a section (saved-section.html)', saved({ section: 'Peaks' }), 'Saved to Mountains › Peaks'],
    [
      'the section deleted meanwhile (saved-section-gone.html)',
      saved({ sectionGone: 'Peaks' }),
      'Saved to Mountains. The section “Peaks” was deleted in the meantime, so the image is in no section.',
    ],
    [
      'only into a hidden collection (saved-hidden.html)',
      saved({ target: memes, collectionUrl: `${ORIGIN}/collections/c-9` }),
      'Saved to Memes, hidden from the library',
    ],
    [
      'a hidden collection and a section',
      saved({ target: memes, collectionUrl: `${ORIGIN}/collections/c-9`, section: 'Cats' }),
      'Saved to Memes › Cats, hidden from the library',
    ],
    [
      'a hidden collection and the section gone',
      saved({ target: memes, collectionUrl: `${ORIGIN}/collections/c-9`, sectionGone: 'Cats' }),
      'Saved to Memes, hidden from the library. The section “Cats” was deleted in the meantime, so the image is in no section.',
    ],
    [
      'hidden and compressed by the server',
      saved({ target: memes, collectionUrl: `${ORIGIN}/collections/c-9`, compressedByServer: true }),
      'Saved to Memes, hidden from the library, compressed by the server',
    ],
    [
      'a section and compressed by the server',
      saved({ section: 'Peaks', compressedByServer: true }),
      'Saved to Mountains › Peaks, compressed by the server',
    ],
  ])('%s', async (_case, outcome, text) => {
    await savedWith(outcome);

    expect(await screen.findByText(text)).toBeVisible();
  });

  it('the section deleted meanwhile is a warning, the others a success (saved-section-gone.html)', async () => {
    await savedWith(saved({ sectionGone: 'Peaks' }));

    const status = await screen.findByRole('status');
    expect(status.querySelector('.warning svg')).not.toBeNull();
    expect(status.querySelector('.success')).toBeNull();
  });

  it('"Open" shows the image; in a section too', async () => {
    const { services, user } = await savedWith(saved({ section: 'Peaks' }));

    await user.click(await screen.findByRole('button', { name: 'Open' }));
    expect(services.calls.at(-1)).toBe(`openTab ${ORIGIN}/items/i-1`);
  });

  it('CORE-HID-5: "Open Memes" opens the hidden collection in the web app', async () => {
    const { services, user } = await savedWith(saved({ target: memes, collectionUrl: `${ORIGIN}/collections/c-9` }));

    expect(screen.queryByRole('button', { name: 'Open' })).toBeNull();
    await user.click(await screen.findByRole('button', { name: 'Open Memes' }));
    expect(services.calls.at(-1)).toBe(`openTab ${ORIGIN}/collections/c-9`);
  });

  it('names stay text: a collection or section called like HTML is shown as written', async () => {
    await savedWith(saved({ target: { kind: 'collection', id: 'c-x', name: '<b>Bold</b>' }, section: '<i>x</i>' }));

    expect(await screen.findByText('Saved to <b>Bold</b> › <i>x</i>')).toBeVisible();
    expect(document.querySelector('b, i')).toBeNull();
  });
});

describe('EXT-IMG-6, CORE-HID-5: duplicates', () => {
  it('already saved, in a hidden collection: "Open" shows it inside that collection; "Save anyway" too', async () => {
    const url = `${ORIGIN}/items/old-1?in=collection&collectionId=c-9`;
    const { services, user } = await savedWith({ kind: 'duplicate', itemUrl: url, hidden: true });

    expect(await screen.findByText('Already saved, in a hidden collection')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(services.calls.at(-1)).toBe(`openTab ${url}`);
    await user.click(screen.getByRole('button', { name: 'Save anyway' }));
    expect(services.calls.at(-1)).toBe('resendSave s-1 save');
  });

  it('a duplicate that is shown in the library keeps the usual text', async () => {
    await savedWith({ kind: 'duplicate', itemUrl: `${ORIGIN}/items/old-1` });

    expect(await screen.findByText('This image is already in your library.')).toBeVisible();
  });
});

describe('EXT-IMG-7, Q9: the server is being updated', () => {
  it('says so, with "Try again"', async () => {
    const { services, user } = await savedWith({ kind: 'not-saved', reason: 'updating', canRetry: true });

    expect(
      await screen.findByText('Not saved: the server is being updated. Try again in a few minutes.'),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(services.calls.at(-1)).toBe('resendSave s-1 hold');
  });
});
