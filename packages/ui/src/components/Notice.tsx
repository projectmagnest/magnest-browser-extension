import type { ReactNode } from 'react';
import { Icon } from './Icon';
import styles from './Notice.module.css';

/** A soft-coloured hint box with an icon, a text and optional actions (mockup "Connected": the local-address hint). */
export function Notice({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className={styles['notice']} role="status">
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
