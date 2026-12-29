import { filterCollections, type CollectionList, type CollectionNameProblem } from '@magnest-ext/core';
import { ChoiceList, ChoiceListAction, Icon, TextField } from '@magnest-ext/ui';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { keyOf, type PickerValue } from './picker';
import styles from './SavePopup.module.css';
import { nameProblemText } from './texts';

/**
 * EXT-IMG-2, 3: the collections (Unsorted first, the last chosen next), a search field above more than ten, and
 * "New collection". The arrow keys move through the list, also while typing in the search field.
 */
export function CollectionPicker({
  collections,
  value,
  onChange,
  query,
  onQuery,
  newName,
  onNewName,
  nameProblem,
}: {
  collections: CollectionList;
  value: PickerValue | undefined;
  onChange: (value: PickerValue | undefined) => void;
  query: string;
  onQuery: (query: string) => void;
  /** `undefined` while the field for a new collection is hidden. */
  newName: string | undefined;
  onNewName: (name: string) => void;
  nameProblem: CollectionNameProblem | undefined;
}) {
  const { t } = useTranslation();
  const unsorted = t('saving.collections.unsorted');
  const visible = filterCollections(collections.entries, query, unsorted);
  const search = useRef<HTMLInputElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const selectedKey = value?.kind === 'entry' ? value.key : undefined;

  const opened = useRef(false);
  useEffect(() => {
    // EXT-IMG-3: the keyboard works at once, in the search field or on the chosen collection (once, on opening).
    if (opened.current) return;
    opened.current = true;
    if (collections.search) search.current?.focus();
    else list.current?.querySelector<HTMLInputElement>('input:checked')?.focus();
  }, [collections.search]);

  const naming = newName !== undefined;
  useEffect(() => {
    // Also when the server refused the name: the field gets the focus back, with the reason under it.
    if (naming) nameField.current?.focus();
  }, [naming, nameProblem]);

  const typeQuery = (next: string) => {
    onQuery(next);
    // The first match is chosen while searching (mockup "many collections").
    const first = filterCollections(collections.entries, next, unsorted)[0];
    onChange(first ? { kind: 'entry', key: keyOf(first) } : undefined);
  };

  const moveWithArrows = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (visible.length === 0) return;
    const index = visible.findIndex((entry) => keyOf(entry) === selectedKey);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const next = index < 0 ? 0 : (index + step + visible.length) % visible.length;
    const entry = visible[next];
    if (entry) onChange({ kind: 'entry', key: keyOf(entry) });
  };

  return (
    <div className={styles['picker']} ref={list}>
      {collections.search && (
        <input
          ref={search}
          className={styles['search']}
          type="search"
          aria-label={t('saving.collections.search')}
          placeholder={t('saving.collections.search')}
          value={query}
          onChange={(event) => {
            typeQuery(event.target.value);
          }}
          onKeyDown={moveWithArrows}
        />
      )}
      <ChoiceList
        label={t('saving.collections.label')}
        name="collection"
        choices={visible.map((entry) => ({
          id: keyOf(entry),
          label: entry.kind === 'unsorted' ? unsorted : entry.name,
          // CORE-HID-5: hidden collections keep their place, with the crossed-out eye and "Hidden".
          ...(entry.kind === 'collection' && entry.hidden
            ? { tag: { icon: 'eye-off' as const, text: t('saving.collections.hidden') } }
            : {}),
        }))}
        value={selectedKey}
        onChange={(key) => {
          onChange({ kind: 'entry', key });
        }}
        empty={t('saving.collections.noMatch')}
        footer={
          newName === undefined ? (
            <ChoiceListAction
              onClick={() => {
                onNewName(query.trim());
                onChange({ kind: 'new' });
              }}
            >
              <Icon name="plus" size={16} />
              {t('saving.collections.new')}
            </ChoiceListAction>
          ) : (
            <TextField
              ref={nameField}
              className={styles['newName']}
              label={t('saving.collections.newName')}
              value={newName}
              maxLength={200}
              error={nameProblem ? nameProblemText(t, nameProblem) : undefined}
              onFocus={() => {
                onChange({ kind: 'new' });
              }}
              onChange={(event) => {
                onNewName(event.target.value);
                onChange({ kind: 'new' });
              }}
            />
          )
        }
      />
    </div>
  );
}
