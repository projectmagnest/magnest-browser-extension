import type { ReactNode } from 'react';
import styles from './Panel.module.css';

/**
 * A full extension page with one centered card, as in the PRD mockups: `bg` page, `surface` card with a hairline
 * border and a large radius; 520px for "Connect" and "Connected", 720px (`wide`) for "Settings".
 */
export function PanelPage({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className={[styles['page'], wide ? styles['top'] : undefined].filter(Boolean).join(' ')}>
      <main className={[styles['panel'], wide ? styles['wide'] : undefined].filter(Boolean).join(' ')}>{children}</main>
    </div>
  );
}
