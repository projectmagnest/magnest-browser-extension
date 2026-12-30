import type { SaveView, SectionChoice } from '@magnest-ext/core';
import { act, screen, within } from '@testing-library/react';
import { FakeServices } from '../../test/fake-services';
import { renderPage } from '../../test/render';
import { SECTIONS_REST_MS } from './picker';
import { SaveFrame } from './SaveFrame';

const entries = [
  { kind: 'unsorted' },
  { kind: 'collection', id: 'c-2', name: 'Mountains' },
  { kind: 'collection', id: 'c-1', name: 'Autumn palette' },
  { kind: 'collection', id: 'c-3', name: 'Night skies' },
] as const;
const ready = (overrides: Partial<Extract<SaveView, { kind: 'ready' }>> = {}): SaveView => ({
  kind: 'ready',
  image: { width: 1600, height: 2160, bytes: 1_800_000, format: 'jpeg', preview: 'data:image/png;base64,AA' },
  collections: { entries, selected: entries[1], search: false },
  mode: 'compressed',
  modeSwitch: true,
  canGetOriginal: false,
  features: { saveOptions: true, sections: true, hidden: true },
  ...overrides,
});
const sectionsOf = (collectionId: string, ...names: string[]): SectionChoice[] =>
  names.map((name, i) => ({ id: `${collectionId}-s${String(i + 1)}`, name, collectionId }));

function open(services = new FakeServices(), view = ready()) {
  services.answers.save = view;
  return renderPage(<SaveFrame saveId="s-1" />, services);
}

/** A promise the test resolves itself. */
function gate() {
  let open = () => {};
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

const sectionSelect = () => screen.findByRole('combobox', { name: 'Section in Mountains' });
const optionTexts = (select: HTMLElement) =>
  within(select)
    .getAllByRole('option')
    .map((o) => o.textContent);

describe('EXT-IMG-2, CORE-SEC-9: choose a section', () => {
  it('a collection with 3 sections: "Section in Mountains", "No section" first, newest first; saves into one', async () => {
    const services = new FakeServices();
    services.answers.sections['c-2'] = { kind: 'sections', sections: sectionsOf('c-2', 'Peaks', 'Lakes', 'Forests') };
    const { user } = open(services);

    const select = await sectionSelect();
    expect(optionTexts(select)).toEqual(['No section', 'Peaks', 'Lakes', 'Forests']);
    expect(select).toHaveDisplayValue('No section');
    expect(screen.queryByRole('searchbox', { name: 'Search sections' })).toBeNull();

    await user.selectOptions(select, 'Lakes');
    await user.keyboard('{Enter}');

    expect(services.calls).toContain('saveImage s-1 c-2 compressed section c-2-s2');
  });

  it('a collection without sections shows nothing and saves with Enter, no extra step', async () => {
    const services = new FakeServices();
    services.answers.sections['c-2'] = { kind: 'none' };
    const { user } = open(services);

    await screen.findByRole('radiogroup', { name: 'Collection' });
    await act(() => new Promise((resolve) => setTimeout(resolve, SECTIONS_REST_MS + 50)));
    expect(services.calls).toContain('getSections s-1 c-2');
    expect(screen.queryByRole('combobox')).toBeNull();

    await user.keyboard('{Enter}');
    expect(services.calls).toContain('saveImage s-1 c-2 compressed');
  });

  it('never waits for the sections: Enter right after opening saves into no section', async () => {
    const services = new FakeServices();
    const slow = gate();
    services.sectionsDelay.set('c-2', slow.promise);
    services.answers.sections['c-2'] = { kind: 'sections', sections: sectionsOf('c-2', 'Peaks') };
    const { user } = open(services);

    await screen.findByRole('radiogroup', { name: 'Collection' });
    await user.keyboard('{Enter}');

    expect(services.calls).toContain('saveImage s-1 c-2 compressed');
    slow.open();
  });

  it('starts with "No section" again after every change of the collection', async () => {
    const services = new FakeServices();
    services.answers.sections['c-2'] = { kind: 'sections', sections: sectionsOf('c-2', 'Peaks', 'Lakes') };
    services.answers.sections['c-1'] = { kind: 'sections', sections: sectionsOf('c-1', 'Leaves') };
    const { user } = open(services);

    await user.selectOptions(await sectionSelect(), 'Peaks');
    await user.click(screen.getByRole('radio', { name: 'Autumn palette' }));
    expect(await screen.findByRole('combobox', { name: 'Section in Autumn palette' })).toHaveDisplayValue('No section');
    await user.click(screen.getByRole('radio', { name: 'Mountains' }));
    expect(await sectionSelect()).toHaveDisplayValue('No section');

    await user.keyboard('{Enter}');
    expect(services.calls.at(-1)).toBe('saveImage s-1 c-2 compressed');
  });

  it('an answer for the previous collection that comes last never shows or is sent', async () => {
    const services = new FakeServices();
    const mountains = gate();
    services.sectionsDelay.set('c-2', mountains.promise);
    services.answers.sections['c-2'] = { kind: 'sections', sections: sectionsOf('c-2', 'Peaks') };
    services.answers.sections['c-1'] = { kind: 'sections', sections: sectionsOf('c-1', 'Leaves') };
    const { user } = open(services);

    await screen.findByRole('radiogroup', { name: 'Collection' });
    await act(() => new Promise((resolve) => setTimeout(resolve, SECTIONS_REST_MS + 50)));
    expect(services.calls).toContain('getSections s-1 c-2');
    await user.click(screen.getByRole('radio', { name: 'Autumn palette' }));
    const autumn = await screen.findByRole('combobox', { name: 'Section in Autumn palette' });
    await user.selectOptions(autumn, 'Leaves');
    await act(async () => {
      mountains.open();
      await mountains.promise;
    });

    expect(screen.queryByRole('combobox', { name: 'Section in Mountains' })).toBeNull();
    expect(optionTexts(autumn)).toEqual(['No section', 'Leaves']);
    await user.keyboard('{Enter}');
    expect(services.calls.at(-1)).toBe('saveImage s-1 c-1 compressed section c-1-s1');
  });

  it('asks for the sections only once the arrow keys rest on a collection', async () => {
    const services = new FakeServices();
    const { user } = open(services);

    await screen.findByRole('radiogroup', { name: 'Collection' });
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await act(() => new Promise((resolve) => setTimeout(resolve, SECTIONS_REST_MS + 50)));

    expect(services.calls.filter((call) => call.startsWith('getSections'))).toEqual(['getSections s-1 c-3']);
  });

  const rest = () => act(() => new Promise((resolve) => setTimeout(resolve, SECTIONS_REST_MS + 50)));
  const sectionCalls = (services: FakeServices) => services.calls.filter((call) => call.startsWith('getSections'));

  it('asks nothing for Unsorted or a new collection', async () => {
    const services = new FakeServices();
    const { user } = open(services, ready({ collections: { entries, selected: entries[0], search: false } }));

    await screen.findByRole('radiogroup', { name: 'Collection' });
    await rest();
    await user.click(screen.getByRole('button', { name: 'New collection' }));
    await rest();

    expect(sectionCalls(services)).toEqual([]);
  });

  it('asks nothing and shows nothing on a server older than API 1.5.0', async () => {
    const services = new FakeServices();
    services.answers.sections['c-2'] = { kind: 'sections', sections: sectionsOf('c-2', 'Peaks') };
    // A save prepared for an older server, or stored by an older version of the extension: no features.
    const { features: _none, ...older } = ready() as Extract<SaveView, { kind: 'ready' }>;
    open(services, older);

    await screen.findByRole('radiogroup', { name: 'Collection' });
    await rest();

    expect(sectionCalls(services)).toEqual([]);
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('says plainly when the sections could not be loaded; saving still works; "Try again" loads them', async () => {
    const services = new FakeServices();
    services.answers.sections['c-2'] = { kind: 'failed' };
    const { user } = open(services);

    expect(
      await screen.findByText('The sections of Mountains could not be loaded. The image goes into no section.'),
    ).toBeVisible();
    services.answers.sections['c-2'] = { kind: 'sections', sections: sectionsOf('c-2', 'Peaks') };
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(optionTexts(await sectionSelect())).toEqual(['No section', 'Peaks']);
  });

  it('a failed request (the background did not answer) counts as not loaded, and Enter saves', async () => {
    const services = new FakeServices();
    services.answers.sections['c-2'] = new Error('no answer');
    const { user } = open(services);

    await screen.findByText(/could not be loaded/);
    screen.getByRole('radio', { name: 'Mountains' }).focus();
    await user.keyboard('{Enter}');
    expect(services.calls.at(-1)).toBe('saveImage s-1 c-2 compressed');
  });

  it('shows section names as text, never as HTML', async () => {
    const services = new FakeServices();
    services.answers.sections['c-2'] = {
      kind: 'sections',
      sections: sectionsOf('c-2', '<img src=x onerror=alert(1)>'),
    };
    open(services);

    const select = await sectionSelect();
    expect(optionTexts(select)).toContain('<img src=x onerror=alert(1)>');
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });
});

describe('EXT-IMG-2, 3: 200 sections, search and keyboard', () => {
  const many = sectionsOf('c-2', ...Array.from({ length: 200 }, (_, i) => `Section ${String(i + 1)}`));

  it('lists all 200 with a search field; typing chooses the first match, arrows move, Enter saves', async () => {
    const services = new FakeServices();
    services.answers.sections['c-2'] = { kind: 'sections', sections: many };
    const { user } = open(services);

    const select = await sectionSelect();
    expect(within(select).getAllByRole('option')).toHaveLength(201);

    await user.type(screen.getByRole('searchbox', { name: 'Search sections' }), 'Section 19');
    expect(optionTexts(select)).toEqual([
      'No section',
      'Section 19',
      ...Array.from({ length: 10 }, (_, i) => `Section ${String(190 + i)}`),
    ]);
    expect(select).toHaveDisplayValue('Section 19');
    await user.keyboard('{ArrowDown}');
    expect(select).toHaveDisplayValue('Section 190');
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(select).toHaveDisplayValue('No section');
    await user.keyboard('{ArrowUp}{Enter}');

    expect(services.calls.at(-1)).toBe('saveImage s-1 c-2 compressed section c-2-s199');
  });

  it('says when no section matches; Escape closes', async () => {
    const services = new FakeServices();
    services.answers.sections['c-2'] = { kind: 'sections', sections: many };
    const { user } = open(services);

    await user.type(await screen.findByRole('searchbox', { name: 'Search sections' }), 'zzz');
    expect(screen.getByText('No section matches')).toBeVisible();
    expect(await sectionSelect()).toHaveDisplayValue('No section');

    await user.keyboard('{Escape}');
    expect(services.calls.slice(-2)).toEqual(['cancelSave s-1', 'closePopup']);
  });
});
