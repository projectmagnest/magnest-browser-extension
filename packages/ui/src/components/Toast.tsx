import type { ReactNode } from 'react';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import styles from './Toast.module.css';

const ICONS: Record<ToastTone, IconName> = {
  success: 'check-circle',
  info: 'info',
  warning: 'info',
  danger: 'info',
  busy: 'info',
};

/** `warning`: done, but not quite as asked (saved without the chosen section, mockup saved-section-gone.html). */
export type ToastTone = 'success' | 'info' | 'warning' | 'danger' | 'busy';

/**
 * The short message on the page after saving (mockups "Saved", "Already in the library"): an icon, the text, and its
 * actions: `inline` puts a single action on the text's line ("Saved … Open"), otherwise they go under the text.
 */
export function Toast({
  tone,
  children,
  actions,
  inline = false,
}: {
  tone: ToastTone;
  children: ReactNode;
  actions?: ReactNode;
  inline?: boolean;
}) {
  const buttons = actions && <div className={styles['actions']}>{actions}</div>;
  return (
    <Card role="status" compact>
      <div className={inline ? [styles['toast'], styles['inline']].join(' ') : styles['toast']}>
        <span className={[styles['icon'], styles[tone]].join(' ')}>
          <Icon name={ICONS[tone]} />
        </span>
        <p className={styles['text']}>{children}</p>
        {inline && buttons}
      </div>
      {!inline && buttons}
    </Card>
  );
}
