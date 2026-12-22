import type { ReactNode } from 'react';
import { Icon } from './Icon';
import styles from './Notice.module.css';

/**
 * A soft-coloured hint box with an icon, a text and optional actions: `warning` (mockup "Connected": the
 * local-address hint; the screenshot notice of the save popup) or `danger` (an image that cannot be saved).
 */
export function Notice({
  children,
  actions,
  tone = 'warning',
}: {
  children: ReactNode;
  actions?: ReactNode;
  tone?: 'warning' | 'danger';
}) {
  return (
    <div className={[styles['notice'], styles[tone]].join(' ')} role="status">
      <span className={styles['icon']}>
        <Icon name="info" />
      </span>
      <div className={styles['body']}>
        <span>{children}</span>
        {actions && <div className={styles['actions']}>{actions}</div>}
      </div>
    </div>
  );
}
