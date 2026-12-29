import { useEffect, useRef, type ReactNode } from 'react';
import styles from './ChoiceList.module.css';
import { Icon, type IconName } from './Icon';

export interface Choice {
  readonly id: string;
  readonly label: string;
  /** A small pill after the label, part of the entry's name for screen readers ("Memes Hidden"). */
  readonly tag?: { readonly text: string; readonly icon?: IconName };
}

/**
 * A boxed list of radio choices (mockup "Save popup": the collections). Arrow keys move the choice as in any radio
 * group; the chosen entry is scrolled into view. `footer` holds an action under the list ("New collection"). An entry
 * may carry a tag (mockup "a hidden collection": the crossed-out eye and "Hidden").
 */
export function ChoiceList({
  label,
  name,
  choices,
  value,
  onChange,
  empty,
  footer,
}: {
  label: string;
  name: string;
  choices: readonly Choice[];
  value: string | undefined;
  onChange: (id: string) => void;
  /** Shown when there are no choices (e.g. nothing matches a search). */
  empty?: string;
  footer?: ReactNode;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const checked = list.current?.querySelector<HTMLElement>('input:checked');
    checked?.closest('label')?.scrollIntoView({ block: 'nearest' });
  }, [value]);

  return (
    <div className={styles['box']}>
      <div ref={list} role="radiogroup" aria-label={label} className={styles['list']}>
        {choices.length === 0 && empty && <p className={styles['empty']}>{empty}</p>}
        {choices.map((choice) => (
          <label key={choice.id} className={styles['option']}>
            <input
              type="radio"
              name={name}
              value={choice.id}
              checked={choice.id === value}
              onChange={() => {
                onChange(choice.id);
              }}
            />
            <span className={styles['text']}>
              {choice.label}
              {/* A real space: screen readers say "Memes Hidden", not "MemesHidden". */}
              {choice.tag && ' '}
              {choice.tag && (
                <span className={styles['tag']}>
                  {choice.tag.icon && <Icon name={choice.tag.icon} size={13} />}
                  {choice.tag.text}
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
      {footer}
    </div>
  );
}

/** An action at the foot of a `ChoiceList`, styled like an entry ("+ New collection"). */
export function ChoiceListAction({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className={[styles['option'], styles['action']].join(' ')} onClick={onClick}>
      {children}
    </button>
  );
}
