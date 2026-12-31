import styles from './Logo.module.css';
import { MAGNEST_MARK_PATH, MAGNEST_MARK_VIEWBOX, MAGNEST_MARK_WHITE } from './magnest-mark';

interface LogoProps {
  /** The product name next to the mark; comes from the app's texts. */
  name: string;
  /** `medium`: 28px mark, 20px name (page headers). `small`: 24px mark, 18px name (toolbar popup header). */
  size?: 'medium' | 'small';
}

const MARK_SIZE = { medium: 28, small: 24 } as const;

/**
 * The Magnest logo from the UI kit: the white mark on its own (no tile or frame) and the name in Space Grotesk 600.
 * The mark is decorative: screen readers read only the name.
 */
export function Logo({ name, size = 'medium' }: LogoProps) {
  const markSize = MARK_SIZE[size];
  return (
    <div className={[styles['logo'], size === 'small' ? styles['small'] : undefined].filter(Boolean).join(' ')}>
      <svg
        className={styles['mark']}
        width={markSize}
        height={markSize}
        viewBox={MAGNEST_MARK_VIEWBOX}
        aria-hidden="true"
        focusable="false"
      >
        <path fill={MAGNEST_MARK_WHITE} d={MAGNEST_MARK_PATH} />
      </svg>
      <span className={styles['name']}>{name}</span>
    </div>
  );
}
