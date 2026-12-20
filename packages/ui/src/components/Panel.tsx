import type { ReactNode } from 'react';
import styles from './Panel.module.css';

/**
 * A full extension page with one centered card, as in the PRD mockups "Connect" and "Connected":
 * `bg` page, 520px `surface` card with a hairline border and a large radius.
 */
export function PanelPage({ children }: { children: ReactNode }) {
  return (
    <div className={styles['page']}>
      <main className={styles['panel']}>{children}</main>
    </div>
  );
}
