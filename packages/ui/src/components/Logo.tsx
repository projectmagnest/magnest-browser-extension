import styles from './Logo.module.css';

interface LogoProps {
  /** The product name next to the mark; comes from the app's texts. */
  name: string;
  /** `small` for the toolbar popup header (18px name). */
  size?: 'medium' | 'small';
}

/** Temporary logo from the UI kit: a simple mark and the name in Space Grotesk 600. */
export function Logo({ name, size = 'medium' }: LogoProps) {
  return (
    <div className={[styles['logo'], size === 'small' ? styles['small'] : undefined].filter(Boolean).join(' ')}>
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{ flex: 'none' }}>
        <rect x="1" y="1" width="26" height="26" rx="8" fill="var(--surface)" stroke="var(--primary)" strokeWidth="2" />
        <path
          d="M8 19V9l6 6 6-6v10"
          fill="none"
          stroke="var(--text)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={styles['name']}>{name}</span>
    </div>
  );
}
