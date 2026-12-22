import styles from './StatusLine.module.css';

interface StatusLineProps {
  tone: 'ok' | 'warning' | 'danger' | 'neutral';
  title: string;
  detail?: string | undefined;
}

/** A coloured dot with a bold line and an optional muted line, as in the toolbar popup mockups. */
export function StatusLine({ tone, title, detail }: StatusLineProps) {
  return (
    <div className={styles['status']} role="status">
      <span aria-hidden="true" className={[styles['dot'], styles[tone]].join(' ')} />
      <div>
        <p className={styles['title']}>{title}</p>
        {detail && <p className={styles['detail']}>{detail}</p>}
      </div>
    </div>
  );
}
