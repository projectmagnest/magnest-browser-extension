import type { ReactNode } from 'react';
import styles from './Card.module.css';

/**
 * A floating card over a web page (mockups "Save popup", "Saved"): surface, border, large radius and the overlay
 * shadow. `dialog` for the save popup (labelled by its title), `status` for the message after saving.
 */
export function Card({
  children,
  role,
  labelledBy,
  compact = false,
}: {
  children: ReactNode;
  role: 'dialog' | 'status';
  labelledBy?: string;
  /** Smaller padding, for the one-line message after saving. */
  compact?: boolean;
}) {
  return (
    <div
      className={[styles['card'], compact ? styles['compact'] : undefined].filter(Boolean).join(' ')}
      role={role}
      aria-labelledby={labelledBy}
      aria-live={role === 'status' ? 'polite' : undefined}
    >
      {children}
    </div>
  );
}
