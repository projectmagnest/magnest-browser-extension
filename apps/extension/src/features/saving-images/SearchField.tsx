import type { KeyboardEvent, Ref } from 'react';
import { arrowStep } from './picker';
import styles from './SavePopup.module.css';

/**
 * EXT-IMG-2, 3: the search field above a long list, shared by the collections and the sections. While typing, the
 * arrow keys move the choice through `keys` (the entries shown, in order) and wrap around; Enter and Escape go on
 * to the popup (save, cancel).
 */
export function SearchField({
  label,
  value,
  onValue,
  keys,
  selected,
  onSelect,
  ref,
}: {
  label: string;
  value: string;
  onValue: (value: string) => void;
  keys: readonly string[];
  selected: string | undefined;
  onSelect: (key: string) => void;
  ref?: Ref<HTMLInputElement>;
}) {
  const moveWithArrows = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const next = arrowStep(keys, selected, event.key === 'ArrowDown' ? 1 : -1);
    if (next !== undefined) onSelect(next);
  };
  return (
    <input
      ref={ref}
      className={styles['search']}
      type="search"
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(event) => {
        onValue(event.target.value);
      }}
      onKeyDown={moveWithArrows}
    />
  );
}
