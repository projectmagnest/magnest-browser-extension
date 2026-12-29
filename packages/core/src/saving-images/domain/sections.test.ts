import { filterSections } from './sections';

const sections = ['Peaks', 'Lakes', 'Snowy peaks'].map((name, i) => ({
  id: `s-${String(i)}`,
  name,
  collectionId: 'c-2',
}));

describe('EXT-IMG-2: searching sections', () => {
  it('matches part of the name, ignoring case and spaces around the search', () => {
    expect(filterSections(sections, '  PEAK ').map((s) => s.name)).toEqual(['Peaks', 'Snowy peaks']);
  });

  it('keeps all in the server order for an empty search, and none when nothing matches', () => {
    expect(filterSections(sections, ' ')).toEqual(sections);
    expect(filterSections(sections, 'forest')).toEqual([]);
  });
});
