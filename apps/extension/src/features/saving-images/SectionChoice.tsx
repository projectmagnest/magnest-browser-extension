import { filterSections, SEARCH_ABOVE, type SectionChoice as Section, type SectionsAnswer } from '@magnest-ext/core';
import { Button } from '@magnest-ext/ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SECTIONS_REST_MS } from './picker';
import styles from './SavePopup.module.css';
import { SearchField } from './SearchField';

const sectionsKey = (collectionId: string) => ['sections', collectionId] as const;

/** The select's value for "No section"; section ids are UUIDs, so it never clashes with one. */
const NO_SECTION = '';

/**
 * EXT-IMG-2, CORE-SEC-9: "Section in Mountains" under the list (mockup save-popup-section.html), for a collection
 * with sections, starting with "No section" every time (the parent mounts one per collection). Nothing shows while
 * the sections load or when there are none, so saving never waits for them; if they cannot be loaded, it says so
 * and the image goes into no section. Above ten sections, a search field filters the select.
 */
export function SectionChoice({
  collection,
  value,
  onChange,
  load,
}: {
  collection: { readonly id: string; readonly name: string };
  value: Section | undefined;
  onChange: (section: Section | undefined) => void;
  load: (collectionId: string) => Promise<SectionsAnswer>;
}) {
  const { t } = useTranslation();
  const selectId = useId();
  const [rested, setRested] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setRested(true);
    }, SECTIONS_REST_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  const sections = useQuery({
    // One query per collection: an answer for another collection never shows here.
    queryKey: sectionsKey(collection.id),
    enabled: rested,
    staleTime: Infinity,
    queryFn: async (): Promise<SectionsAnswer> => {
      try {
        return await load(collection.id);
      } catch {
        return { kind: 'failed' };
      }
    },
  });
  const [query, setQuery] = useState('');

  const answer = sections.data;
  if (!answer || answer.kind === 'none') return null;
  if (answer.kind === 'failed') {
    return (
      <div className={styles['section']} role="status">
        <p className={styles['hint']}>{t('saving.sections.failed', { collection: collection.name })}</p>
        <div>
          <Button
            variant="quiet"
            size="small"
            onClick={() => {
              void sections.refetch();
            }}
          >
            {t('saving.sections.retry')}
          </Button>
        </div>
      </div>
    );
  }

  const all = answer.sections;
  const searching = all.length > SEARCH_ABOVE;
  const visible = searching ? filterSections(all, query) : all;
  const byId = (id: string) => all.find((section) => section.id === id);
  const selected = value?.id ?? NO_SECTION;
  const choose = (id: string) => {
    onChange(id === NO_SECTION ? undefined : byId(id));
  };

  return (
    <div className={styles['section']}>
      <label htmlFor={selectId} className={styles['sectionLabel']}>
        {t('saving.sections.label', { collection: collection.name })}
      </label>
      {searching && (
        <SearchField
          label={t('saving.sections.search')}
          value={query}
          onValue={(next) => {
            setQuery(next);
            // The first match is chosen while searching, as in the collections.
            const first = filterSections(all, next)[0];
            onChange(next.trim() === '' ? value : first);
          }}
          keys={[NO_SECTION, ...visible.map((section) => section.id)]}
          selected={selected}
          onSelect={choose}
        />
      )}
      <select
        id={selectId}
        className={styles['select']}
        value={selected}
        onChange={(event) => {
          choose(event.target.value);
        }}
      >
        <option value={NO_SECTION}>{t('saving.sections.none')}</option>
        {visible.map((section) => (
          <option key={section.id} value={section.id}>
            {section.name}
          </option>
        ))}
      </select>
      {searching && visible.length === 0 && <p className={styles['hint']}>{t('saving.sections.noMatch')}</p>}
    </div>
  );
}
